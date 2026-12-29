---
sidebar_position: 5
title: Turn on post-quantum encryption
description: What to change to use BIP 77's post-quantum layer with Payjoin Dev Kit 1.4
---

# Turn on post-quantum encryption

Payjoin Dev Kit 1.4 adds BIP 77's optional post-quantum layer: ML-KEM-768 nested inside the existing secp256k1 HPKE, so
recorded Payjoin messages stay confidential if either holds. It is opt-in on both sides. A receiver that turns it on
adds a `PQ` parameter to its Payjoin URI. A sender that sees it fetches the receiver's ML-KEM key from the directory
before it builds the transaction. Senders that don't know the layer ignore the parameter and use classic BIP 77.

This page lists only the changes. The full list is in the
[payjoin 1.4.0 release notes](https://github.com/payjoin/rust-payjoin/releases/tag/payjoin-1.4.0) and the
[specification](https://github.com/bitcoin/bips/pull/2437).

## Upgrade first

- Rust: [`payjoin` 1.4.0](https://crates.io/crates/payjoin/1.4.0).
- Language bindings: payjoin-ffi
  [0.27.0](https://github.com/payjoin/rust-payjoin/releases/tag/payjoin-ffi-0.27.0) or later.
- Command line: [`payjoin-cli` 1.1.0](https://crates.io/crates/payjoin-cli/1.1.0) turns the layer on for both sides by
  itself.

Two changes in 1.4.0 can need code changes even if you don't turn the layer on:

- The `io` feature no longer enables reqwest's `ring` provider
  ([#2107](https://github.com/payjoin/rust-payjoin/pull/2107)). If your own reqwest or rustls clients relied on it,
  install a provider at startup, for example
  `rustls::crypto::aws_lc_rs::default_provider().install_default()`.
- The URI parser follows BIP 321 and rejects some URIs that 1.3.0 accepted.

## Receive

Set the amount, expiration and maximum fee rate first, then call `with_post_quantum`. The receiver posts its key message
to the directory before it shares the URI, so the session starts only once that request succeeds.

```rust
let builder = ReceiverBuilder::new(address, directory, ohttp_keys)?
    .with_amount(amount)
    .with_max_fee_rate(max_fee_rate)
    .with_post_quantum();

let (request, ctx) = builder.create_key_request(ohttp_relay)?;
let response = post(request).await?; // your HTTP client
match builder.process_key_response(&response, ctx)? {
    PqKeyPostStep::Stored(transition) => {
        let receiver = transition.save(&persister)?;
        // Share receiver.pj_uri() as usual.
    }
    PqKeyPostStep::Retry(builder, _error) => { /* try again, or another relay */ }
}
```

- The key message doesn't commit to amount, expiration or fee rate, so set them before `with_post_quantum`.
- Each call draws fresh keys, so sessions from clones of one builder can't be linked by their receiver keys.
- A post-quantum session refuses a plaintext BIP 78 Original PSBT. To offer a classic session instead, start from a new
  `ReceiverBuilder`.

## Send

When the URI offers the layer, fetch the receiver's keys before you fund the Original PSBT, so a fetch that fails leaves
no coins reserved.

```rust
// `pj_param` is the URI's v2 Payjoin parameter (`PjParam::V2`).
let keys = match PqKeyFetch::new(pj_param) {
    Some(fetch) => {
        let (request, ctx) = fetch.create_request(ohttp_relay)?;
        let response = post(request).await?; // your HTTP client
        match fetch.process_response(&response, ctx)? {
            PqKeyFetchStep::Ready(keys) => Some(keys),
            PqKeyFetchStep::Retry(_error) => { /* ask again with the same fetch */ }
            // The receiver chose a suite this crate lacks; classic BIP 77 is allowed.
            PqKeyFetchStep::UnsupportedSuite => None,
        }
    }
    None => None, // the URI doesn't offer the layer
};

let psbt = create_original_psbt()?; // fund the Original only now
let mut builder = SenderBuilder::from_parts(psbt, pj_param, &address, Some(amount));
if let Some(keys) = keys {
    builder = builder.with_pq_keys(keys)?;
}
```

- An empty key mailbox is an error, never a reason to fall back to classic BIP 77: a receiver shares its URI only after
  the directory stores its keys, so an empty mailbox means the directory withheld them.
- Nothing about the fetch is persisted. An interrupted fetch starts again.

## Language bindings

payjoin-ffi 0.27.0 has the same steps, in each language's naming:

- Receive: `ReceiverBuilder.with_post_quantum()`, then `create_key_request` and `process_key_response` on the
  `PqReceiverBuilder` it returns.
- Send: `PjUri.pq_key_fetch()` returns a `PqKeyFetch` when the URI offers the layer; pass the keys from its `Ready`
  step to `SenderBuilder.with_pq_keys`.

## Use post-quantum TLS

The layer above protects message contents. The hops between your app, the relay and the directory are protected by TLS,
so prefer a hybrid post-quantum key exchange (X25519MLKEM768) there too. Every stack below falls back to classical
TLS against a server that doesn't support it.

- Flutter and Dart: Flutter 3.47.8 (Dart 3.13.7) or later uses it by default.
- Rust: reqwest 0.13, or rustls with the `aws-lc-rs` provider. The `ring` provider has no ML-KEM.
- Android: bundle `conscrypt-android` 2.7.0 or later under OkHttp. The platform TLS has it behind a flag.
- iOS and macOS: URLSession and Network.framework use it by default from the 26 releases.
- Node.js 22.20.0, 24.5.0 and later, Python with OpenSSL 3.5 or later, and Go 1.24 or later use it by default.

## Mailroom operators

Update to [`payjoin-mailroom` 0.2.0](https://crates.io/crates/payjoin-mailroom/0.2.0). Its built-in TLS prefers
X25519MLKEM768 on both the client side and the relay-to-directory side. If nginx or another proxy terminates TLS in
front of it, it needs OpenSSL 3.5 or later.
