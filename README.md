# MeterTab

**Pay per slice, settle once.** MeterTab bills API streaming per chunk using
Stellar MPP Session payment channels: a client deposits once into a
one-way-channel contract, pays every chunk with an off-chain signed
commitment (HTTP 402 → sign → 200, no on-chain transaction), and settles the
whole tab in a single close transaction. The unspent deposit is refunded.

Built for **Stellar Hacks: Full Orbit** (DoraHacks). Testnet, native XLM.

- Demo video: https://youtu.be/UrA5CFLZJ3o
- DoraHacks BUIDL: https://dorahacks.io/build/55342

## Why

Per-request billing is too coarse for streaming APIs (LLM tokens, data
feeds), and an on-chain transaction per chunk is too slow and too
expensive. A payment channel splits the difference: one deposit up front,
unlimited signed off-chain commitments while streaming, one settlement at
the end. The agent also gets a hard budget cap it cannot overspend — the
deposit is the outer cap, and the client enforces its own spending policy
inside it.

## Architecture

```
┌──────────────┐   1. deposit 1 XLM    ┌────────────────────────────┐
│ demo agent   │ ────────────────────▶ │ one-way-channel contract   │
│ (client.mjs) │                       │ (Stellar testnet)          │
│              │   2. GET chunk        └────────────────────────────┘
│  budget cap  │ ───────────────┐                 ▲
│  BUDGET_XLM  │                ▼                 │ 4. close: one tx
│              │        ┌──────────────┐          │    settles the tab,
│              │ ◀───── │ metering     │ ─────────┘    remainder refunded
└──────────────┘  402 → │ server       │
   sign cumulative      │ (server.mjs) │  GET /        live dashboard
   commitment → 200     │ price 0.001  │  GET /stats   tab counter (JSON)
        (repeat)        │ XLM / chunk  │  GET /health
                        └──────────────┘
                        highest commitment persisted to
                        data/commitments.json (write-through + fsync),
                        so a restart never loses settlement state
```

- **Commitments are cumulative and monotonic:** chunk N signs a commitment
  for N × price, so the server only ever needs the highest one.
- **Zero on-chain transactions while streaming** — verified below.
- **Close must exceed the last cumulative commitment**, so the demo closes
  at consumed + one chunk price.

## Quickstart (testnet)

Requires Node ≥ 22. The channel WASM is committed at
`contracts/channel.wasm` (unmodified build of the official
`stellar-experimental/one-way-channel` contract, Apache-2.0; SHA-256 in
[`contracts/README.md`](contracts/README.md)), so no Rust/Stellar CLI
toolchain is needed to run the demo.

```sh
npm install
npm run setup     # testnet accounts + channel deploy + 1 XLM deposit
npm run server    # metering server + dashboard on http://localhost:4021
```

In a second terminal:

```sh
# Agent with a hard budget: asks for 12 chunks, cap allows only 5
BUDGET_XLM=0.005 CHUNKS=12 npm run client

# Settle: close amount = consumed + one chunk price, in stroops
CLOSE_AMOUNT=60000 node src/close.mjs
```

Open http://localhost:4021 while the client runs to watch the tab grow
chunk by chunk. `npm run demo` runs server + 12-chunk client + close in
one command (after `setup`).

## Verified on testnet

**17 Dec 2026 — full 12-chunk run**

- Channel `CDZ7MIEZVNRMT3RNKG2Y62GPXENM345563GFKJULHLDGZQAO2D6Q7BYL`,
  deploy tx `e4d599cd00930d81abbb73b764b31c1ca04b8c20d1f8676d45e150d83f222ce4`
- Unpaid request → `402`; 12 chunks → 12 off-chain payments, cumulative
  120,000 stroops, 0 on-chain transactions while streaming
- Close at 130,000 stroops → on-chain `withdrawn = 130000`, `balance = 0`
  (remainder auto-refunded to the funder)

**18 Dec 2026 — fresh channel + budget cap + dashboard**

- Channel `CBHRYWMDORH54IVM5BCDXF6MGT46742AP2AZA2VX4ZTCKKSMGH7YYWGN`,
  deploy tx `33884c0dbc8013311180cdfb8fb0888a9feca001493e63eb54bbb0141b9b1cf1`,
  WASM upload tx `d45ef764a5992609e54ee7d497c77ac78ad8a1323083cef45a38dc28fc84bb9f`
- Dashboard `GET /` → 200, `GET /stats` → 200, unpaid chunk → `402`
- Client asked for 12 chunks with `BUDGET_XLM=0.005`: budget cap stopped
  the agent after exactly 5 chunks (5 off-chain payments, cumulative
  50,000 stroops, tab 0.005 XLM, 0 on-chain txs while streaming)
- Close at 60,000 stroops → server 200, on-chain `withdrawn = 60000`,
  `balance = 0`

## Notes

- `@stellar/mpp` is pinned to the official GitHub repo
  (`github:stellar/stellar-mpp-sdk`): the npm 0.7.1 dist is incompatible
  with `@stellar/stellar-sdk` 17.5.0 (`returnValue.bytes`).
- `.metertab.json` and `data/` contain testnet secrets/state — gitignored,
  never commit them.
- Pricing is native XLM. USDC pricing is on the roadmap, not yet tested.

## Roadmap

- [x] MPP Session channel spike (testnet, end to end)
- [x] Metering server, persistent commitment store, close settlement
- [x] Live dashboard + agent budget cap
- [x] Public repo
- [x] Demo video (https://youtu.be/UrA5CFLZJ3o)
- [x] DoraHacks submission (BUIDL 55342, submitted 18 Dec 2026)
- [ ] USDC pricing

## License

MIT — see [`LICENSE`](LICENSE).
