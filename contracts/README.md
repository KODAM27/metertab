# Channel contract WASM

MeterTab deploys the official
[`stellar-experimental/one-way-channel`](https://github.com/stellar-experimental/one-way-channel)
contract (Apache-2.0). The compiled WASM binary used for the verified
testnet runs in the top-level README is committed here as
`channel.wasm` (12,385 bytes), so judges can run `npm run setup`
without a Rust/Stellar CLI toolchain. Its SHA-256:

```
9d625649bd1f647a189451641915c6ce76da42ac3a3a4db81b7dfa87e7ddcfaa  channel.wasm
```

To rebuild it from the official source instead:

```sh
git clone https://github.com/stellar-experimental/one-way-channel
cd one-way-channel
stellar contract build
cp target/wasm32v1-none/release/*.wasm /path/to/metertab/contracts/channel.wasm
```

A rebuild from a different toolchain may hash differently; what matters
is that it is the unmodified one-way-channel contract.
