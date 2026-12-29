// The prompt /integrate shows and its button copies, character for character.
export const PROMPT = `I want to add Payjoin to the software in this repository. Payjoin (BIP 77) lets the sender and receiver of a bitcoin transaction cooperate on it, so the receiver can add its own inputs and outputs. One transaction can then do the work of two: an exchange can fund pending withdrawals from an incoming deposit, a wallet can consolidate its coins while it receives, and outside observers can no longer assume every input belongs to the sender.

Help me design this before anyone writes integration code. Work in the four stages below and stop where each one says to stop. Until I approve the design in stage 3, only read code and docs and write the spec and mockups: don't install packages, download tools, run builds or change existing code. If you spot something worth fixing, note it in the spec.

## 1. Learn the system, then interview me

Read the code first: language and frameworks, how keys are held and who signs (hot wallet, hardware or air-gapped signer, signing service or HSM, multisig), how transactions are built, broadcast and tracked, how state is stored, which networks it runs on. Then tell me in a few lines what kind of system this is (mobile or desktop wallet, exchange or custodian, merchant processor, backend service, something else) and what in it matters for Payjoin.

Then interview me, three to five questions at a time, most important first. Don't ask what the code already answers. Make engineering calls yourself and tell me what you chose, especially where you depart from the facts at the end; ask me about product, policy, risk and what "done" means. Over the interview, cover:

- Which roles we need (receiving, sending or both) and where in the product each one happens.
- Where Payjoin saves us something. Look for it in the code: withdrawals or payouts waiting in a queue that an incoming deposit could carry, many small coins to consolidate, regular sweeps or batches. When the code shows a saving, propose it; any Payjoin where the receiver adds an input already gives the privacy gain, so there's no need to trade the saving away for it.
- Who signs the inputs the receiver adds, and how long that takes. A Payjoin sender signs twice: the Original, then the final transaction.
- How many sessions run at once, and what happens across restarts and multiple instances.
- What must never happen (a deposit credited twice, a transfer lost), and what we may log.

For backend systems also cover: the hot wallet and its signer, deposits (we receive) versus withdrawals (we send), keeping PSBTs and input ownership out of application logs, and how operators see stuck or failed sessions.

Stop after each batch of questions and wait for my answers.

## 2. Write the spec

Before writing it, look up the current release of the Payjoin library for our language, pin it, and read its receiver and sender API in that version's source or docs, along with BIP 77.

Write \`PAYJOIN_SPEC.md\`: what we're building and why; each role and its flows step by step, including expiry, cancellation, errors and fallback; the session lifecycle and how it is stored; which inputs and outputs we add, how coins are chosen and how they are reserved while a session is open; fees; signing; the receiver's checks; logging and privacy; configuration (directory, OHTTP relays, network); how we'll test against a real counterparty; open questions. End with the sources you relied on: the pinned version and the BIP sections and library files behind each protocol claim.

## 3. Build mockups, then iterate with me

Build clickable HTML mockups of the core flows: self-contained files with no build step that I can open in a browser, in the product's existing look, where buttons move between states. For an app: receive (Payjoin URI as QR and text, waiting, done) and send (scan or paste, review, waiting for the receiver, fallback), plus error states. For a backend: the API sequence and an operator view of sessions, including stuck and failed ones. Tell me which files to open.

Then ask me what feels wrong, revise the spec and mockups, and ask again. Repeat until I say it feels right. Don't move on without my explicit go-ahead.

## 4. Plan and test (only after I approve)

Write an implementation plan in small steps, each with its test. Test against a real counterparty: \`payjoin-cli\` (its own crate, versioned separately from the library) on regtest, or https://signet.payjoin.org if we can't run regtest. Every claim that something works needs evidence: the command, its output, the txid. Stop after the plan so I can review it before you write code. It's best to implement in a fresh session that starts from the spec and the plan.

## Facts to get right

Don't trust your memory of Payjoin libraries; their APIs have changed a lot. Read BIP 77 (https://github.com/bitcoin/bips/blob/master/bip-0077.md) and the source or docs of the version you pin.

- Use BIP 77, async Payjoin, for both sending and receiving. The receiver runs no server: both sides talk through a Payjoin directory, reached through an OHTTP relay, and they needn't be online at the same time. BIP 78 needed the receiver to host an HTTPS endpoint; don't build that. A URI a sender scans may still be a BIP 78 one: the library has a separate sender for those, so check which kind the URI is before building the sender. Directory and relay operators are listed at https://payjoin.org/mailroom.
- Use the Payjoin Dev Kit: the Rust crate \`payjoin\` (https://github.com/payjoin/rust-payjoin), or its language bindings from the same repository (\`payjoin-ffi\`): JavaScript/TypeScript on npm \`payjoin\`, C# on NuGet \`Payjoin\`, Dart on pub.dev \`payjoin\`, Python as wheels on the repository's \`payjoin-ffi-*\` GitHub releases (the \`payjoin\` package on PyPI belongs to someone else). Kotlin has no published package and is built from \`payjoin-ffi\`; there is no Swift package yet.
- The library is a typestate API: each step consumes one state and returns the next, and every transition is saved through a persister you implement. Store it durably and resume open sessions on startup.
- One Payjoin URI is one session, with its own keys and a fresh address. Never reuse a URI or session for a second transfer.
- The sender's Original is a valid signed transaction. If the Payjoin doesn't complete (no answer before expiry, an error, a failed check), the Original is broadcast instead, so the transfer still happens. The sender broadcasts it after a timeout, and the receiver holds a copy it can broadcast too. Design both sides of that path, and make sure the Original and the Payjoin can't both be counted.
- The receiver checks the Original before adding anything: that its inputs aren't the receiver's own, that it hasn't seen them before, and that the Original can be broadcast. A receiver that hands out URIs without a person creating each one (invoices, deposit addresses, an API) must run all three, or anyone can ask for URIs and probe which coins it holds. A wallet whose user creates each URI by hand may skip the broadcast check (BIP 78 calls this an interactive receiver), which matters if it has no node to test with. The library walks you through these checks.
- The receiver can do more than add one input. It can contribute several inputs to consolidate, and it can add outputs, such as pending withdrawals, keeping one output of its own that absorbs the change. The library's privacy-preserving coin selection picks a single input; use it when consolidating isn't the goal. If the sender disabled output substitution (\`pjos=0\`), the receiver can't lower or change the output the sender pays, but it can still add inputs and new outputs.
- The receiver adds only inputs it can sign while the sender waits. Reserve them so two sessions, or a session and a normal send, can't use the same coin.
- The sender's Original says how much extra fee the sender will pay from its change (\`maxadditionalfeecontribution\`) and the lowest fee rate it accepts. The library takes the fee for the receiver's added inputs from that allowance first and the rest from the receiver's output, within the maximum fee rate the receiver sets. The sender offered that allowance, so using it is normal; don't reject or skip Payjoins that use it. Credit what the Original pays the receiver, not the final output, which also carries the receiver's own coins. The sender checks the final transaction against its Original, and the library enforces these rules on both sides.
- Don't claim Payjoin hides everything. It makes the assumption that all inputs belong to the sender unreliable.`;
