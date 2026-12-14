use std::error::Error;
use std::str::FromStr;

use bitcoin::hashes::{sha256, Hash, HashEngine};
use bitcoin::psbt::Psbt;
use bitcoin::script::PushBytesBuf;
use bitcoin::secp256k1::{Message, PublicKey, Secp256k1, SecretKey};
use bitcoin::sighash::SighashCache;
use bitcoin::transaction::{predict_weight, InputWeightPrediction};
use bitcoin::{
    absolute, transaction, Address, Amount, CompressedPublicKey, EcdsaSighashType, FeeRate,
    Network, NetworkKind, OutPoint, PrivateKey, ScriptBuf, Sequence, Transaction, TxIn, TxOut,
    Witness,
};
use serde::{Deserialize, Serialize};

pub const SEQUENCE: Sequence = Sequence::ENABLE_RBF_NO_LOCKTIME;
pub type Result<T> = std::result::Result<T, Box<dyn Error + Send + Sync>>;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Wallets {
    pub receiver: WalletFixture,
    pub sender: WalletFixture,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WalletFixture {
    pub label: String,
    pub address_type: String,
    pub balance_sat: u64,
    pub receive: KeyFixture,
    pub change: KeyFixture,
    pub utxos: Vec<UtxoFixture>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KeyFixture {
    pub path: String,
    pub wif: String,
    pub pubkey: String,
    pub address: String,
    pub script_pubkey: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UtxoFixture {
    pub txid: String,
    pub vout: u32,
    pub value_sat: u64,
    pub path: String,
    pub wif: String,
    pub pubkey: String,
    pub address: String,
    pub script_pubkey: String,
}

#[derive(Debug, Clone)]
pub struct DerivedKey {
    path: String,
    secret: SecretKey,
    public: PublicKey,
    address: Address,
    script_pubkey: ScriptBuf,
}

impl DerivedKey {
    fn fixture(&self, network: Network) -> KeyFixture {
        KeyFixture {
            path: self.path.clone(),
            wif: PrivateKey {
                compressed: true,
                network: NetworkKind::from(network),
                inner: self.secret,
            }
            .to_wif(),
            pubkey: self.public.to_string(),
            address: self.address.to_string(),
            script_pubkey: self.script_pubkey.to_hex_string(),
        }
    }
}

#[derive(Debug, Clone)]
pub struct Key {
    pub secret: SecretKey,
    pub public: PublicKey,
    pub address: Address,
    pub script_pubkey: ScriptBuf,
}

impl Key {
    /// Rebuilds a key from its WIF and refuses a record whose public key, address or script
    /// is not the one that WIF derives.
    fn load(wif: &str, pubkey: &str, expected_address: &str, script: &str) -> Result<Self> {
        let private = PrivateKey::from_wif(wif)?;
        let secp = Secp256k1::signing_only();
        let public = private.public_key(&secp);
        let compressed = CompressedPublicKey::try_from(public)?;
        let address = Address::p2wpkh(&compressed, Network::Regtest);
        if address.to_string() != expected_address {
            return Err("WIF does not derive its recorded address".into());
        }
        let script_pubkey = address.script_pubkey();
        if public.inner.to_string() != pubkey {
            return Err("WIF does not derive its recorded public key".into());
        }
        if script_pubkey.to_hex_string() != script {
            return Err("WIF does not derive its recorded script".into());
        }
        Ok(Self { secret: private.inner, public: public.inner, address, script_pubkey })
    }
}

#[derive(Debug, Clone)]
pub struct Coin {
    pub outpoint: OutPoint,
    pub txout: TxOut,
    pub key: Key,
}

#[derive(Debug, Clone)]
pub struct SpendableCoin {
    pub outpoint: OutPoint,
    pub txout: TxOut,
}

#[derive(Debug, Clone)]
pub struct Wallet {
    pub receive: Key,
    pub change: Key,
    pub coins: Vec<Coin>,
}

impl Wallet {
    pub fn load(fixture: &WalletFixture) -> Result<Self> {
        let receive = Key::load(&fixture.receive.wif, &fixture.receive.pubkey, &fixture.receive.address, &fixture.receive.script_pubkey)?;
        let change = Key::load(&fixture.change.wif, &fixture.change.pubkey, &fixture.change.address, &fixture.change.script_pubkey)?;
        let coins = fixture
            .utxos
            .iter()
            .map(|utxo| {
                let key = Key::load(&utxo.wif, &utxo.pubkey, &utxo.address, &utxo.script_pubkey)?;
                Ok(Coin {
                    outpoint: OutPoint { txid: utxo.txid.parse()?, vout: utxo.vout },
                    txout: TxOut {
                        value: Amount::from_sat(utxo.value_sat),
                        script_pubkey: key.script_pubkey.clone(),
                    },
                    key,
                })
            })
            .collect::<Result<Vec<_>>>()?;
        Ok(Self { receive, change, coins })
    }

    pub fn address(&self) -> &Address { &self.receive.address }

    pub fn owns_script(&self, script: &bitcoin::Script) -> bool {
        self.key_for_script(script).is_some()
    }

    fn key_for_script(&self, script: &bitcoin::Script) -> Option<&Key> {
        if self.receive.script_pubkey == *script {
            return Some(&self.receive);
        }
        if self.change.script_pubkey == *script {
            return Some(&self.change);
        }
        self.coins.iter().find(|coin| coin.txout.script_pubkey == *script).map(|coin| &coin.key)
    }

    pub fn list_unspent(&self) -> Vec<SpendableCoin> {
        self.coins
            .iter()
            .map(|coin| SpendableCoin { outpoint: coin.outpoint, txout: coin.txout.clone() })
            .collect()
    }

    pub fn owns_script_by_outpoint(&self, outpoint: &OutPoint) -> bool {
        self.coins.iter().any(|coin| coin.outpoint == *outpoint)
    }

    pub fn fixture_txout(&self, outpoint: &OutPoint) -> Option<TxOut> {
        self.coins
            .iter()
            .find(|coin| coin.outpoint == *outpoint)
            .map(|coin| coin.txout.clone())
    }

    pub fn build_original(&self, to: &Address, amount: Amount, fee_rate: FeeRate) -> Result<Psbt> {
        let transfer_script = to.script_pubkey();
        let change_script = self.change.script_pubkey.clone();
        let mut selected = Vec::new();
        let mut total = Amount::ZERO;
        for coin in &self.coins {
            selected.push(coin);
            total += coin.txout.value;
            let weight = predict_weight(
                std::iter::repeat_n(InputWeightPrediction::P2WPKH_MAX, selected.len()),
                [transfer_script.len(), change_script.len()],
            );
            let fee = fee_rate.fee_wu(weight).ok_or("fee overflow")?;
            let Some(change) = total
                .checked_sub(amount)
                .and_then(|remaining| remaining.checked_sub(fee))
            else {
                continue;
            };
            if change < Amount::from_sat(10_000) {
                continue;
            }
            return Ok(self.assemble(&selected, to, amount, change));
        }
        Err("the published coins cannot fund this transfer with change".into())
    }

    fn assemble(&self, selected: &[&Coin], to: &Address, amount: Amount, change: Amount) -> Psbt {
        let unsigned_tx = Transaction {
            version: transaction::Version::TWO,
            lock_time: absolute::LockTime::ZERO,
            input: selected
                .iter()
                .map(|coin| TxIn {
                    previous_output: coin.outpoint,
                    script_sig: ScriptBuf::new(),
                    sequence: SEQUENCE,
                    witness: Witness::new(),
                })
                .collect(),
            output: vec![
                TxOut { value: amount, script_pubkey: to.script_pubkey() },
                TxOut { value: change, script_pubkey: self.change.script_pubkey.clone() },
            ],
        };
        let mut psbt = Psbt::from_unsigned_tx(unsigned_tx).expect("new transaction is unsigned");
        for (input, coin) in psbt.inputs.iter_mut().zip(selected) {
            input.witness_utxo = Some(coin.txout.clone());
        }
        psbt
    }

    pub fn sign_and_finalize(&self, psbt: &mut Psbt) -> Result<usize> {
        let secp = Secp256k1::signing_only();
        let unsigned_tx = psbt.unsigned_tx.clone();
        let mut cache = SighashCache::new(&unsigned_tx);
        let mut signed = 0;
        for index in 0..psbt.inputs.len() {
            let Some(txout) = psbt.inputs[index].witness_utxo.clone() else { continue };
            let Some(key) = self.key_for_script(&txout.script_pubkey) else { continue };
            let sighash = cache.p2wpkh_signature_hash(
                index,
                &txout.script_pubkey,
                txout.value,
                EcdsaSighashType::All,
            )?;
            let signature = bitcoin::ecdsa::Signature {
                signature: secp.sign_ecdsa(&Message::from(sighash), &key.secret),
                sighash_type: EcdsaSighashType::All,
            };
            let input = &mut psbt.inputs[index];
            input.final_script_witness = Some(Witness::p2wpkh(&signature, &key.public));
            input.final_script_sig = None;
            input.partial_sigs.clear();
            input.bip32_derivation.clear();
            input.sighash_type = None;
            signed += 1;
        }
        if signed == 0 {
            return Err("wallet owns none of the PSBT inputs".into());
        }
        Ok(signed)
    }
}

pub fn derive_key(seed: &str, path: &str) -> DerivedKey {
    let secp = Secp256k1::signing_only();
    let mut counter = 0u32;
    loop {
        let mut engine = sha256::Hash::engine();
        engine.input(seed.as_bytes());
        engine.input(b"/");
        engine.input(path.as_bytes());
        engine.input(&counter.to_be_bytes());
        let digest = sha256::Hash::from_engine(engine);
        if let Ok(secret) = SecretKey::from_slice(digest.as_byte_array()) {
            let public = PublicKey::from_secret_key(&secp, &secret);
            let address = Address::p2wpkh(&CompressedPublicKey(public), Network::Regtest);
            let script_pubkey = address.script_pubkey();
            return DerivedKey {
                path: path.to_string(),
                secret,
                public,
                address,
                script_pubkey,
            };
        }
        counter += 1;
    }
}

pub fn synthesize_funding_tx(label: &str, outputs: &[(ScriptBuf, Amount)]) -> Transaction {
    let mut tag = PushBytesBuf::new();
    tag.extend_from_slice(format!("payjoin.org demo funding: {label}").as_bytes())
        .expect("short funding tag");
    Transaction {
        version: transaction::Version::TWO,
        lock_time: absolute::LockTime::ZERO,
        input: vec![TxIn {
            previous_output: OutPoint::null(),
            script_sig: bitcoin::script::Builder::new().push_slice(tag).into_script(),
            sequence: Sequence::MAX,
            witness: Witness::new(),
        }],
        output: outputs
            .iter()
            .map(|(script_pubkey, value)| TxOut { value: *value, script_pubkey: script_pubkey.clone() })
            .collect(),
    }
}

pub fn build_wallet_fixture(seed: &str, label: &str, coins_sat: &[u64]) -> WalletFixture {
    let receive = derive_key(seed, &format!("{label}/receive"));
    let change = derive_key(seed, &format!("{label}/change"));
    let keys = (0..coins_sat.len())
        .map(|index| derive_key(seed, &format!("{label}/coin/{index}")))
        .collect::<Vec<_>>();
    let outputs = keys
        .iter()
        .zip(coins_sat)
        .map(|(key, value)| (key.script_pubkey.clone(), Amount::from_sat(*value)))
        .collect::<Vec<_>>();
    let txid = synthesize_funding_tx(label, &outputs).compute_txid().to_string();
    let utxos = keys
        .iter()
        .zip(coins_sat)
        .enumerate()
        .map(|(vout, (key, value_sat))| {
            let fixture = key.fixture(Network::Regtest);
            UtxoFixture {
                txid: txid.clone(),
                vout: vout as u32,
                value_sat: *value_sat,
                path: fixture.path,
                wif: fixture.wif,
                pubkey: fixture.pubkey,
                address: fixture.address,
                script_pubkey: fixture.script_pubkey,
            }
        })
        .collect();
    WalletFixture {
        label: label.to_string(),
        address_type: "p2wpkh".to_string(),
        balance_sat: coins_sat.iter().sum(),
        receive: receive.fixture(Network::Regtest),
        change: change.fixture(Network::Regtest),
        utxos,
    }
}

pub fn parse_psbt(base64: &str) -> Result<Psbt> { Ok(Psbt::from_str(base64)?) }
