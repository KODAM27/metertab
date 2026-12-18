# MeterTab demo video — shot plan

Target: ~2 minutes, screen recording + voiceover (English). One fresh
testnet channel, recorded in one take if possible; cut dead air between
shots. Every command below is the exact verified flow from 18 Dec 2026.

## Pre-flight (off camera)

- [ ] `contracts/channel.wasm` present (see `contracts/README.md`)
- [ ] Clear stale state from the previous channel:
      `rm -f data/commitments.json data/client.json`
- [ ] Terminal font large, two terminals ready (server / client),
      browser tab ready for `http://localhost:4021`
- [ ] Nothing secret on screen: never `cat .metertab.json`

## Shots

### 1. Hook (0:00–0:15) — README / title card
> "Streaming APIs bill per request, but agents consume per slice.
> MeterTab bills every chunk off-chain and settles once on Stellar."

Show: README tagline + architecture diagram.

### 2. Open the channel (0:15–0:40) — terminal
```sh
npm run setup
```
Show: funder/recipient created, WASM upload tx, channel address +
deploy tx printed.
> "One deposit opens a one-way payment channel on Stellar testnet.
> That deposit is the agent's hard spending cap."

### 3. Server + dashboard (0:40–0:55) — terminal, then browser
```sh
npm run server
```
Show: server banner (channel, 0.001 XLM/chunk), then dashboard at
`http://localhost:4021` with counters at zero. Optionally show an unpaid
request returning `402`:
```sh
curl -i 'http://127.0.0.1:4021/stream/chunk?n=0'   # → 402 challenge
```
> "Every chunk costs 0.001 XLM. No payment credential, no chunk — HTTP 402."

### 4. Agent streams, budget cap stops it (0:55–1:30) — split screen
Client terminal beside the dashboard:
```sh
BUDGET_XLM=0.005 CHUNKS=12 npm run client
```
Show: dashboard tab climbing 0.001 → 0.005 as payments sign off-chain;
client stops after 5 of 12 chunks.
> "Each chunk is paid by signing a cumulative off-chain commitment —
> zero on-chain transactions while streaming. The agent asked for twelve
> chunks; its budget cap stopped it at five. It cannot overspend."

### 5. Settle once (1:30–1:55) — terminal
```sh
CLOSE_AMOUNT=60000 node src/close.mjs
```
(close amount = consumed 50,000 + one chunk price, in stroops)
Show: close response 200. Then the proof — channel state on-chain
(`withdrawn = 60000`, `balance = 0`) via stellar.expert testnet page for
the channel address, or the README's verified-runs section.
> "One close transaction settles the whole tab. The unspent deposit is
> refunded automatically. Pay per slice, settle once."

### 6. Close card (1:55–2:00)
Repo URL + "MeterTab — Stellar Hacks: Full Orbit".

## Fallbacks

- Friendbot/RPC slow during setup: keep recording, cut the wait; the
  deploy tx hash is the proof, not the wait.
- If a take fails mid-stream, do not reuse the channel: clear `data/`,
  run `npm run setup` for a fresh channel, restart from shot 2. A closed
  or partially consumed channel cannot be topped back up in this demo.
- Keep the final numbers honest: say the exact chunk count, tab, and
  close amount the take actually produced.
