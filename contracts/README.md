# Channel contract WASM

MeterTab deploys the official
[`stellar-experimental/one-way-channel`](https://github.com/stellar-experimental/one-way-channel)
contract. The compiled WASM binary is not committed to this repository;
build it from the official source and place it at `contracts/channel.wasm`
before running `npm run setup`:

```sh
git clone https://github.com/stellar-experimental/one-way-channel
cd one-way-channel
stellar contract build
cp target/wasm32v1-none/release/*.wasm /path/to/metertab/contracts/channel.wasm
```

The exact binary used for the verified testnet runs in the top-level
README has SHA-256:

```
9d625649bd1f647a189451641915c6ce76da42ac3a3a4db81b7dfa87e7ddcfaa  channel.wasm
```

(12,385 bytes.) A rebuild from a different toolchain may hash differently;
what matters is that it is the unmodified one-way-channel contract.
