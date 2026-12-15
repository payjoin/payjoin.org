mod wallet;

use std::collections::{HashMap, HashSet};
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::str::FromStr;

use bitcoin::consensus::encode::serialize_hex;
use bitcoin::psbt::{Input as PsbtInput, Psbt};
use bitcoin::secp256k1::{Message, PublicKey, Secp256k1};
use bitcoin::sighash::SighashCache;
use bitcoin::{Address, Amount, FeeRate, Network, Sequence, Transaction, TxIn, TxOut};
use payjoin::receive::v1::{build_v1_pj_uri, Headers, UncheckedOriginalPayload};
use payjoin::receive::InputPair;
use payjoin::send::v1::SenderBuilder;
use payjoin::{ImplementationError, OutputSubstitution, Request, Uri, Url};
use serde::Serialize;
use wallet::{
    build_wallet_fixture, parse_psbt, synthesize_funding_tx, KeyFixture, Result, Wallet,
    WalletFixture,
    Wallets,
};

const RUST_PAYJOIN_COMMIT: &str = "ad90f02568346ea9a2bb36e74225650e69f56f58";
const SEED: &str = "payjoin.org homepage click-through fixture v1";
const PAYEE_AMOUNT_SAT: u64 = 240_000;
const COMMENT: &str = "REGTEST DEMO KEYS - PUBLISHED DELIBERATELY AND WORTHLESS. NEVER SEND REAL BITCOIN TO THESE ADDRESSES.";
const COMMAND: &str = "cargo run --manifest-path scripts/site-demo-fixture/Cargo.toml --locked -- --write src/components/SiteDemo/fixture.json --states src/components/SiteDemo/states.json";
const AMOUNT_SAT: u64 = 100_000;
const FEE_RATE: u64 = 2;
const ENDPOINT: &str = "https://example.invalid/payjoin";
const MAX_ATTEMPTS: usize = 128;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
enum Party {
    Receiver,
    Sender,
    /// Someone the receiver pays in the same transaction.
    Payee,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Fixture {
    schema_version: u8,
    #[serde(rename = "$comment")]
    comment: String,
    network: String,
    seed: String,
    amount_sat: u64,
    payee_amount_sat: u64,
    generator: Generator,
    uri: CheckoutUri,
    wallets: Wallets,
    payee: KeyFixture,
    original: OriginalArtifact,
    payjoin: PayjoinArtifact,
    forwarding: PayjoinArtifact,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Generator {
    rust_payjoin_commit: String,
    command: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CheckoutUri {
    address: String,
    amount_sat: u64,
    endpoint: String,
    payjoin_uri: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct OriginalArtifact {
    psbt: String,
    raw_hex: String,
    transaction: DecodedTx,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PayjoinArtifact {
    proposal_psbt: String,
    final_psbt: String,
    raw_hex: String,
    transaction: DecodedTx,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DecodedTx {
    txid: String,
    fee_sat: u64,
    fee_rate_sat_per_vb: f64,
    vsize: usize,
    weight: u64,
    inputs: Vec<DecodedInput>,
    outputs: Vec<DecodedOutput>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DecodedInput {
    txid: String,
    vout: u32,
    outpoint: String,
    value_sat: u64,
    address: String,
    party: Party,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DecodedOutput {
    vout: usize,
    value_sat: u64,
    address: String,
    party: Party,
    is_change: bool,
}

/// What the page draws: one entry per state, amounts and owners only.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct States {
    #[serde(rename = "$comment")]
    comment: String,
    amount_sat: u64,
    payee_amount_sat: u64,
    states: Vec<DrawnTx>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DrawnTx {
    txid: String,
    fee_sat: u64,
    inputs: Vec<DrawnCoin>,
    outputs: Vec<DrawnCoin>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DrawnCoin {
    value_sat: u64,
    party: Party,
}

struct Round {
    original_psbt: String,
    original: DecodedTx,
    original_tx: Transaction,
    proposal_psbt: String,
    final_psbt: String,
    payjoin: DecodedTx,
    payjoin_tx: Transaction,
    uri: String,
}

struct Parties<'a> {
    sender: &'a Wallet,
    receiver: &'a Wallet,
    payee: &'a Wallet,
}

fn main() -> Result<()> {
    let args = env::args().skip(1).collect::<Vec<_>>();
    let (mode, fixture_path, states_path) = parse_args(&args)?;
    let (fixture, states) = generate()?;
    let fixture = serde_json::to_string_pretty(&fixture)? + "\n";
    let states = serde_json::to_string_pretty(&states)? + "\n";

    match mode {
        Mode::Write => {
            write_file(&fixture_path, fixture.as_bytes())?;
            write_file(&states_path, states.as_bytes())?;
            println!("wrote {} and {}", fixture_path.display(), states_path.display());
        }
        Mode::Check => {
            check_file(&fixture_path, fixture.as_bytes())?;
            check_file(&states_path, states.as_bytes())?;
            println!("fixture and states match the committed generator");
        }
    }
    Ok(())
}

enum Mode {
    Write,
    Check,
}

const USAGE: &str = "usage: --write FIXTURE --states STATES | --check FIXTURE --states STATES";

fn parse_args(args: &[String]) -> Result<(Mode, PathBuf, PathBuf)> {
    let mut mode = None;
    let mut fixture = None;
    let mut states = None;
    let mut index = 0;
    while index < args.len() {
        match args[index].as_str() {
            "--write" | "--check" => {
                if mode.is_some() {
                    return Err("choose exactly one of --write and --check".into());
                }
                mode = Some(if args[index] == "--write" { Mode::Write } else { Mode::Check });
                let path = args.get(index + 1).ok_or("missing fixture path")?;
                fixture = Some(PathBuf::from(path));
                index += 1;
            }
            "--states" => {
                let path = args.get(index + 1).ok_or("missing states path")?;
                states = Some(PathBuf::from(path));
                index += 1;
            }
            other => return Err(format!("unknown argument: {other}").into()),
        }
        index += 1;
    }
    match (mode, fixture, states) {
        (Some(mode), Some(fixture), Some(states)) => Ok((mode, fixture, states)),
        _ => Err(USAGE.into()),
    }
}

fn generate() -> Result<(Fixture, States)> {
    let sender_fixture = build_wallet_fixture(SEED, "sender", &[80_000, 200_000, 220_000]);
    let receiver_fixture = build_wallet_fixture(SEED, "receiver", &[350_000]);
    // The payee only receives, so its wallet has an address and no coins.
    let payee_fixture = build_wallet_fixture(SEED, "payee", &[]);
    check_funding(&sender_fixture)?;
    check_funding(&receiver_fixture)?;
    let sender = Wallet::load(&sender_fixture)?;
    let receiver = Wallet::load(&receiver_fixture)?;
    let payee = Wallet::load(&payee_fixture)?;
    check_scripts(&[&sender_fixture, &receiver_fixture, &payee_fixture], &[&sender, &receiver, &payee])?;
    let parties = Parties { sender: &sender, receiver: &receiver, payee: &payee };

    // PDK places the receiver's input and any added output at random positions. Both rounds
    // keep the sender's inputs first and the receiver's output first, so the page can draw
    // the three states as one transaction that grows.
    let payjoin = canonical_round(&parties, None, &[Party::Receiver, Party::Sender])?;
    let forwarding = canonical_round(
        &parties,
        Some(Amount::from_sat(PAYEE_AMOUNT_SAT)),
        &[Party::Receiver, Party::Sender, Party::Payee],
    )?;
    for round in [&payjoin, &forwarding] {
        verify_signatures(&round.original_tx, &round.original.inputs, &parties)?;
        verify_signatures(&round.payjoin_tx, &round.payjoin.inputs, &parties)?;
        check_round(round)?;
    }
    check_states(&payjoin, &forwarding)?;

    let states = States {
        comment: format!("Generated from fixture.json's signed transactions. Do not edit. {COMMAND}"),
        amount_sat: AMOUNT_SAT,
        payee_amount_sat: PAYEE_AMOUNT_SAT,
        states: [&payjoin.original, &payjoin.payjoin, &forwarding.payjoin].map(drawn).into(),
    };
    let fixture = Fixture {
        schema_version: 2,
        comment: COMMENT.to_string(),
        network: "regtest".to_string(),
        seed: SEED.to_string(),
        amount_sat: AMOUNT_SAT,
        payee_amount_sat: PAYEE_AMOUNT_SAT,
        generator: Generator {
            rust_payjoin_commit: RUST_PAYJOIN_COMMIT.to_string(),
            command: COMMAND.to_string(),
        },
        uri: CheckoutUri {
            address: receiver.address().to_string(),
            amount_sat: AMOUNT_SAT,
            endpoint: ENDPOINT.to_string(),
            payjoin_uri: payjoin.uri,
        },
        wallets: Wallets { receiver: receiver_fixture, sender: sender_fixture },
        payee: payee_fixture.receive,
        original: OriginalArtifact {
            raw_hex: serialize_hex(&payjoin.original_tx),
            psbt: payjoin.original_psbt,
            transaction: payjoin.original,
        },
        payjoin: PayjoinArtifact {
            proposal_psbt: payjoin.proposal_psbt,
            raw_hex: serialize_hex(&payjoin.payjoin_tx),
            final_psbt: payjoin.final_psbt,
            transaction: payjoin.payjoin,
        },
        forwarding: PayjoinArtifact {
            proposal_psbt: forwarding.proposal_psbt,
            raw_hex: serialize_hex(&forwarding.payjoin_tx),
            final_psbt: forwarding.final_psbt,
            transaction: forwarding.payjoin,
        },
    };
    Ok((fixture, states))
}

fn drawn(tx: &DecodedTx) -> DrawnTx {
    DrawnTx {
        txid: tx.txid.clone(),
        fee_sat: tx.fee_sat,
        inputs: tx
            .inputs
            .iter()
            .map(|input| DrawnCoin { value_sat: input.value_sat, party: input.party })
            .collect(),
        outputs: tx
            .outputs
            .iter()
            .map(|output| DrawnCoin { value_sat: output.value_sat, party: output.party })
            .collect(),
    }
}

/// Repeats the round trip until PDK's random placement gives the declared output order with
/// the receiver's input last.
///
/// A sender with output substitution disabled matches proposed outputs to its original ones
/// in order, so it rejects a proposal whose added output landed ahead of the receiver's own.
/// Those attempts are skipped like any other arrangement the page does not draw.
fn canonical_round(
    parties: &Parties,
    pay: Option<Amount>,
    output_order: &[Party],
) -> Result<Round> {
    let mut rejected = None;
    for _ in 0..MAX_ATTEMPTS {
        let round = match round_trip(parties, pay)? {
            Ok(round) => round,
            Err(rejection) => {
                rejected = Some(rejection);
                continue;
            }
        };
        let sender_inputs_survive = round.original.inputs.iter().zip(&round.payjoin.inputs).all(
            |(original, proposed)| {
                original.outpoint == proposed.outpoint && original.party == Party::Sender
            },
        );
        let canonical = sender_inputs_survive
            && round.payjoin.inputs.len() == round.original.inputs.len() + 1
            && round.payjoin.inputs.last().is_some_and(|input| input.party == Party::Receiver)
            && round.payjoin.outputs.iter().map(|output| output.party).eq(output_order.iter().copied());
        if canonical {
            return Ok(round);
        }
    }
    Err(format!(
        "no canonical PDK arrangement in {MAX_ATTEMPTS} attempts; last sender rejection: {}",
        rejected.unwrap_or_else(|| "none".to_string())
    )
    .into())
}

/// One sender and receiver exchange. The inner error is the sender declining the proposal.
fn round_trip(
    parties: &Parties,
    pay: Option<Amount>,
) -> Result<std::result::Result<Round, String>> {
    let Parties { sender, receiver, .. } = *parties;
    let receiver_address = Address::from_str(&receiver.address().to_string())?
        .require_network(Network::Regtest)?;
    let mut checkout = build_v1_pj_uri(&receiver_address, ENDPOINT, OutputSubstitution::Disabled)?;
    checkout.set_amount(Amount::from_sat(AMOUNT_SAT));
    let uri = checkout.to_string();

    let mut original = sender.build_original(
        receiver.address(),
        Amount::from_sat(AMOUNT_SAT),
        FeeRate::from_sat_per_vb(FEE_RATE).ok_or("fee rate overflow")?,
    )?;
    sender.sign_and_finalize(&mut original)?;
    let original_psbt = original.to_string();
    let original_tx = original.clone().extract_tx_unchecked_fee_rate();
    let original_decoded = decode(&original, parties)?;

    let checked_uri = Uri::from_str(&uri)?
        .assume_checked()
        .check_pj_supported()
        .map_err(|_| "checkout URI does not support Payjoin")?;
    let (request, context) = SenderBuilder::new(original, checked_uri)
        .build_recommended(FeeRate::from_sat_per_vb_u32(1))?
        .create_v1_post_request();
    let proposal_psbt = receive(&request, parties, pay)?;
    let checked = match context.process_response(proposal_psbt.as_bytes()) {
        Ok(checked) => checked,
        Err(rejection) => return Ok(Err(format!("{rejection:?}"))),
    };
    let mut final_psbt = parse_psbt(&checked.to_string())?;
    sender.sign_and_finalize(&mut final_psbt)?;
    let payjoin_tx = final_psbt.clone().extract_tx_unchecked_fee_rate();
    let payjoin = decode(&final_psbt, parties)?;

    Ok(Ok(Round {
        original_psbt,
        original: original_decoded,
        original_tx,
        proposal_psbt,
        final_psbt: final_psbt.to_string(),
        payjoin,
        payjoin_tx,
        uri,
    }))
}

fn receive(request: &Request, parties: &Parties, pay: Option<Amount>) -> Result<String> {
    let receiver = parties.receiver;
    let query = Url::from_str(&request.url)?.query().unwrap_or("").to_string();
    let proposal = UncheckedOriginalPayload::from_request(
        &request.body,
        &query,
        HeaderMock::new(request),
    )?;
    let proposal = proposal.check_broadcast_suitability(None, |_tx| Ok(true))?;
    let proposal = proposal.check_inputs_not_owned(&mut |outpoint| {
        Ok(receiver.list_unspent().iter().any(|coin| coin.outpoint == *outpoint))
    })?;
    let proposal = proposal
        .check_no_inputs_seen_before(&mut |_outpoint| Ok(false))?
        .identify_receiver_outputs(&mut |script| Ok(receiver.owns_script(script)))?;
    // To pay someone in the same transaction the receiver keeps its own output and adds
    // one for the payee. Its coin, contributed next, funds the new output.
    let proposal = match pay {
        Some(amount) => {
            let own = receiver.address().script_pubkey();
            proposal.replace_receiver_outputs(
                [
                    TxOut { value: Amount::from_sat(AMOUNT_SAT), script_pubkey: own.clone() },
                    TxOut { value: amount, script_pubkey: parties.payee.address().script_pubkey() },
                ],
                &own,
            )?
        }
        None => proposal,
    }
    .commit_outputs();
    let candidates = receiver.list_unspent().into_iter().map(candidate).collect::<Result<Vec<_>>>()?;
    let selected = proposal.try_preserving_privacy(candidates)?;
    let proposal = proposal.contribute_inputs(vec![selected])?.commit_inputs();
    let proposal = proposal.apply_fee_range(
        Some(FeeRate::BROADCAST_MIN),
        Some(FeeRate::from_sat_per_vb_u32(4)),
    )?;
    let proposal = proposal.finalize_proposal(|to_sign| {
        let mut psbt = parse_psbt(&to_sign.to_string())
            .map_err(|error| ImplementationError::new(std::io::Error::other(error.to_string())))?;
        receiver
            .sign_and_finalize(&mut psbt)
            .map_err(|error| ImplementationError::new(std::io::Error::other(error.to_string())))?;
        Ok(psbt)
    })?;
    Ok(proposal.psbt().to_string())
}

fn candidate(coin: wallet::SpendableCoin) -> Result<InputPair> {
    Ok(InputPair::new(
        TxIn { previous_output: coin.outpoint, sequence: Sequence::default(), ..Default::default() },
        PsbtInput { witness_utxo: Some(coin.txout), ..Default::default() },
        None,
    )?)
}

fn decode(psbt: &Psbt, parties: &Parties) -> Result<DecodedTx> {
    let tx = psbt.clone().extract_tx_unchecked_fee_rate();
    let fee = psbt.fee()?.to_sat();
    let inputs = psbt
        .unsigned_tx
        .input
        .iter()
        .zip(&psbt.inputs)
        .map(|(input, psbt_input)| {
            let previous = psbt_input.witness_utxo.as_ref().ok_or("missing witness UTXO")?;
            let outpoint = input.previous_output;
            Ok(DecodedInput {
                txid: outpoint.txid.to_string(),
                vout: outpoint.vout,
                outpoint: outpoint.to_string(),
                value_sat: previous.value.to_sat(),
                address: Address::from_script(&previous.script_pubkey, Network::Regtest)?.to_string(),
                party: attribute(&previous.script_pubkey, parties)?,
            })
        })
        .collect::<Result<Vec<_>>>()?;
    let outputs = tx
        .output
        .iter()
        .enumerate()
        .map(|(vout, output)| {
            let party = attribute(&output.script_pubkey, parties)?;
            let owner = match party {
                Party::Sender => parties.sender,
                Party::Receiver => parties.receiver,
                Party::Payee => parties.payee,
            };
            Ok(DecodedOutput {
                vout,
                value_sat: output.value.to_sat(),
                address: Address::from_script(&output.script_pubkey, Network::Regtest)?.to_string(),
                party,
                is_change: owner.change.script_pubkey == output.script_pubkey,
            })
        })
        .collect::<Result<Vec<_>>>()?;
    let weight = tx.weight().to_wu();
    let vsize = tx.vsize();
    Ok(DecodedTx {
        txid: tx.compute_txid().to_string(),
        fee_sat: fee,
        fee_rate_sat_per_vb: fee as f64 / vsize as f64,
        vsize,
        weight,
        inputs,
        outputs,
    })
}

fn attribute(script: &bitcoin::Script, parties: &Parties) -> Result<Party> {
    if parties.sender.owns_script(script) {
        Ok(Party::Sender)
    } else if parties.receiver.owns_script(script) {
        Ok(Party::Receiver)
    } else if parties.payee.owns_script(script) {
        Ok(Party::Payee)
    } else {
        Err("transaction script belongs to no fixture wallet".into())
    }
}

fn verify_signatures(
    tx: &Transaction,
    inputs: &[DecodedInput],
    parties: &Parties,
) -> Result<()> {
    let Parties { sender, receiver, .. } = *parties;
    let secp = Secp256k1::verification_only();
    let mut cache = SighashCache::new(tx);
    for (index, input) in tx.input.iter().enumerate() {
        if input.witness.len() != 2 {
            return Err(format!("input {index} does not have a final P2WPKH witness").into());
        }
        let previous = if sender.owns_script_by_outpoint(&input.previous_output) {
            sender.fixture_txout(&input.previous_output)
        } else {
            receiver.fixture_txout(&input.previous_output)
        }
        .ok_or("missing signature prevout")?;
        let sighash = cache.p2wpkh_signature_hash(
            index,
            &previous.script_pubkey,
            previous.value,
            bitcoin::EcdsaSighashType::All,
        )?;
        let signature = bitcoin::ecdsa::Signature::from_slice(&input.witness[0])?;
        let public_key = PublicKey::from_slice(&input.witness[1])?;
        let expected_script = Address::p2wpkh(
            &bitcoin::CompressedPublicKey(public_key),
            Network::Regtest,
        )
        .script_pubkey();
        if expected_script != previous.script_pubkey {
            return Err("witness public key does not match its P2WPKH prevout".into());
        }
        secp.verify_ecdsa(&Message::from(sighash), &signature.signature, &public_key)?;
        if inputs[index].value_sat != previous.value.to_sat() {
            return Err("decoded input amount disagrees with its prevout".into());
        }
    }
    Ok(())
}

fn check_round(round: &Round) -> Result<()> {
    for (tx, decoded) in [
        (&round.original_tx, &round.original),
        (&round.payjoin_tx, &round.payjoin),
    ] {
        if tx.compute_txid().to_string() != decoded.txid {
            return Err("decoded txid does not recompute from the raw transaction".into());
        }
        let input_sum = decoded.inputs.iter().map(|input| input.value_sat).sum::<u64>();
        let output_sum = decoded.outputs.iter().map(|output| output.value_sat).sum::<u64>();
        if input_sum - output_sum != decoded.fee_sat {
            return Err("decoded fee is inconsistent with input and output values".into());
        }
        if decoded.vsize != decoded.weight.div_ceil(4) as usize {
            return Err("decoded vsize is inconsistent with weight".into());
        }
    }
    if round.original.inputs.iter().any(|input| input.party != Party::Sender)
        || !round.original.outputs.iter().any(|output| output.is_change)
    {
        return Err("original must have only sender inputs and a change output".into());
    }
    let receiver_inputs = round
        .payjoin
        .inputs
        .iter()
        .filter(|input| input.party == Party::Receiver)
        .count();
    if receiver_inputs != 1 {
        return Err("Payjoin must contain exactly one receiver input".into());
    }
    if round.payjoin.outputs.iter().any(|output| output.value_sat == AMOUNT_SAT) {
        return Err("Payjoin must not preserve the transferred amount as an output".into());
    }
    Ok(())
}

/// The arithmetic the page's labels state in words.
fn check_states(payjoin: &Round, forwarding: &Round) -> Result<()> {
    if payjoin.original.txid != forwarding.original.txid {
        return Err("both rounds must start from the same original transaction".into());
    }
    let value = |tx: &DecodedTx, party: Party| {
        tx.outputs.iter().filter(|output| output.party == party).map(|output| output.value_sat).sum::<u64>()
    };
    let receiver_coin = payjoin
        .payjoin
        .inputs
        .iter()
        .find(|input| input.party == Party::Receiver)
        .ok_or("missing receiver input")?
        .value_sat;
    // "To you: 100,000 + your 350,000": the sender pays the whole fee for the receiver's input.
    if value(&payjoin.payjoin, Party::Receiver) != AMOUNT_SAT + receiver_coin {
        return Err("receiver output must be the transferred amount plus the receiver's coin".into());
    }
    // The sender signs the same change whether or not the receiver pays someone, so the
    // receiver alone pays for the output it adds.
    if value(&payjoin.payjoin, Party::Sender) != value(&forwarding.payjoin, Party::Sender) {
        return Err("the payee output must not cost the sender anything".into());
    }
    if value(&forwarding.payjoin, Party::Payee) != PAYEE_AMOUNT_SAT {
        return Err("payee output has the wrong amount".into());
    }
    let added_fee = forwarding
        .payjoin
        .fee_sat
        .checked_sub(payjoin.payjoin.fee_sat)
        .ok_or("the payee output must not lower the fee")?;
    if value(&forwarding.payjoin, Party::Receiver) + PAYEE_AMOUNT_SAT + added_fee
        != value(&payjoin.payjoin, Party::Receiver)
    {
        return Err("receiver must fund the payee output and its fee from its own output".into());
    }
    Ok(())
}

fn check_funding(fixture: &WalletFixture) -> Result<()> {
    let outputs = fixture
        .utxos
        .iter()
        .map(|utxo| {
            Ok((
                bitcoin::ScriptBuf::from_hex(&utxo.script_pubkey)?,
                Amount::from_sat(utxo.value_sat),
            ))
        })
        .collect::<Result<Vec<_>>>()?;
    let txid = synthesize_funding_tx(&fixture.label, &outputs).compute_txid().to_string();
    for (index, utxo) in fixture.utxos.iter().enumerate() {
        if utxo.txid != txid || utxo.vout != index as u32 {
            return Err("funding outpoint does not recompute from its synthetic transaction".into());
        }
    }
    Ok(())
}

fn check_scripts(fixtures: &[&WalletFixture], wallets: &[&Wallet]) -> Result<()> {
    let mut seen = HashSet::new();
    for fixture in fixtures {
        for script in scripts(fixture) {
            let parsed = bitcoin::ScriptBuf::from_hex(&script)?;
            if !wallets.iter().any(|wallet| wallet.owns_script(&parsed)) {
                return Err("a recorded script is not controlled by its recorded key".into());
            }
            if !seen.insert(script) {
                return Err("fixture wallets share a script".into());
            }
        }
    }
    Ok(())
}

fn scripts(fixture: &WalletFixture) -> HashSet<String> {
    [fixture.receive.script_pubkey.clone(), fixture.change.script_pubkey.clone()]
        .into_iter()
        .chain(fixture.utxos.iter().map(|utxo| utxo.script_pubkey.clone()))
        .collect()
}

fn write_file(path: &Path, expected: &[u8]) -> Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    fs::write(path, expected)?;
    Ok(())
}

fn check_file(path: &Path, expected: &[u8]) -> Result<()> {
    let actual = fs::read(path)?;
    if actual != expected {
        return Err(format!("{} is stale; rerun the documented --write command", path.display()).into());
    }
    Ok(())
}

struct HeaderMock(HashMap<String, String>);

impl Headers for HeaderMock {
    fn get_header(&self, key: &str) -> Option<&str> { self.0.get(key).map(String::as_str) }
}

impl HeaderMock {
    fn new(request: &Request) -> Self {
        Self(HashMap::from([
            ("content-type".to_string(), request.content_type.to_string()),
            ("content-length".to_string(), request.body.len().to_string()),
        ]))
    }
}
