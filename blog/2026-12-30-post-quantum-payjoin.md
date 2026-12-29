---
title: Preventing Harvest-Now-Decrypt-Later Attacks with a Post-Quantum Payjoin Upgrade
description: Opt-in post-quantum encryption for Async Payjoin in Payjoin Dev Kit 1.4
date: 2026-12-30
authors: dangould
tags: [Announcement, PDK]
---

Async Payjoin payloads have until today been encrypted with classical cryptography based on elliptic-curve Diffie-Hellman key establishment (ECDH). A post-quantum attacker, if one existed, could subject Payjoin users to "harvest-now-decrypt-later" (HNDL) attacks, recording those payloads today for a later day when a quantum computer or other weakening to classical cryptography enables them to decrypt them. This would be dire for Payjoin participants, because revealed intermediate steps enable third parties to link inputs to the participants that owned them.

<!-- truncate -->

In early December 2026, [American technology giants](https://www.anthropic.com/news/joint-statement-post-quantum-cryptography) and [government agencies](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/) urged a transition to post-quantum cryptosystems, suggesting an accelerated timeline and specific vulnerability of classical crypto to HNDL. Because of the sensitive nature of Payjoin payloads, we became motivated to act immediately. We are therefore releasing opt-in quantum-resistant encryption in Payjoin Dev Kit along with an open specification for comments.

Getting technical for a moment, the specific vulnerability to HNDL for Payjoin is that the difference between the Original and Proposal PSBTs reveals which inputs belonged to the sender and receiver respectively, where Payjoin's design otherwise reserves that confidential information for the participants to choose when to reveal themselves.

Our proposed design layers post-quantum encryption using ML-KEM-768 ([FIPS 203](https://csrc.nist.gov/pubs/fips/203/final)) nested inside BIP 77's existing secp256k1 HPKE. Messages layered this way remain confidential as long as either secp256k1 or ML-KEM-768 holds, so a future weakness in ML-KEM-768 would leave users no worse off by switching. Receiver Payjoin URIs get one additional `PQ` parameter, in order to signal their support. The receiver key commits to the receiver's ML-KEM-768 key using a tweak like taproot's, so that the key may be fetched from the directory to save space in the URI without a directory being able to substitute their own. Each session gets a fresh ML-KEM key. Every message, classic or PQ, is now 7,680 bytes, up from 7,168, to make room for the ML-KEM ciphertext, all within the same 8,192-byte request, so neither relays nor the directory can tell them apart by size once everyone upgrades.

Many components in the new draft remain the same as before. Authentication remains reliant on exclusively classical cryptography, because a quantum computer breaking authentication *during* the session is out of scope. Transactions on-chain stay the same, older senders ignore `PQ` in the URI for the time being and continue to use classic [BIP 77](https://github.com/bitcoin/bips/blob/0920e60638546bbb982dd5f2b7ad21a9f4617ea6/bip-0077.md), and a PQ receiver may still accept senders relying on exclusively classical cryptography, barring BIP 78 (v1) plaintext senders.

Some threats have been deliberately left out of scope. A quantum computer running at either the relay or directory during a session is not something we are defending against with regards to authentication. A global passive adversary can watch client traffic into and out of relays and directories to learn which client spoke to which directories. Defending against such an adversary is out of scope of [OHTTP](https://www.rfc-editor.org/rfc/rfc9458.html#name-traffic-analysis), which we depend on in BIP 77. Finally, because this proposal does not include a post-quantum OHTTP layer, the metadata remains vulnerable to the harvest-now-decrypt-later attack, specifically for relays who collect logs, or if post-quantum TLS is not used.

This release is intended to begin the discussion rather than set a specific design in stone in order to address the threat as evaluated. Because payjoin sits in the application layer, history suggests the implementation may change (as the wire format did several times between February 2024 and October 2025) to accommodate market demand. The new functionality is opt-in. See the [implementors section](#implementors) to take action.

You can take the following steps to improve protection from the in-scope threats immediately:

## What Can Be Done Today

### Implementors

Wallets and services should update to [`payjoin 1.4`](https://crates.io/crates/payjoin/1.4.0) and turn on the layer with two changes: calling `with_post_quantum` on the receiver builder, and on the sender, fetching the receiver's keys with `PqKeyFetch` and passing them to `with_pq_keys`. They should also update their TLS stacks to support and prefer post-quantum TLS. Details are outlined in this [migration page](/docs/post-quantum).

### Mailroom Operators

Mailroom operators should update to [`payjoin-mailroom 0.2.0`](https://crates.io/crates/payjoin-mailroom/0.2.0), whose built-in TLS prefers the hybrid post-quantum key exchange X25519MLKEM768.

### Developers

Please review the new [BIP edit](https://github.com/bitcoin/bips/pull/2437).

### Users

Keep your software up to date, as we're sure you have been experiencing an environment of increasing software advancement velocity.

## Acknowledgments

The design we are releasing was based on prior art in [post-quantum HPKE](https://datatracker.ietf.org/doc/draft-ietf-hpke-pq/), [post-quantum bitcoin p2p](https://groups.google.com/g/bitcoindev/c/n_5WuKVYqwI), and [Payjoin-specific designs](https://github.com/orgs/payjoin/discussions/680).

We would like to thank OpenSats, Spiral, and Maelstrom for supporting the work of the designers of this protocol.
