// MeterTab demo client: consumes N chunks, paying each with an off-chain
// cumulative commitment (automatic 402 handling), then closes the session
// so the whole tab settles in one on-chain transaction.
import fs from 'node:fs';
import { Keypair } from '@stellar/stellar-sdk';
import { Mppx } from 'mppx/client';
import { stellar } from '@stellar/mpp/channel/client';
import { fileStore } from './store.mjs';

const cfg = JSON.parse(fs.readFileSync(new URL('../.metertab.json', import.meta.url), 'utf8'));
const SERVER = process.env.SERVER_URL || 'http://localhost:4021';
const CHUNKS = Number(process.env.CHUNKS || 12);
// Hard budget cap for the agent: never sign a commitment past this many XLM,
// even if more chunks were requested. The channel deposit is the outer cap;
// this is the agent's own spending policy inside it.
const PRICE_XLM = 0.001;
const BUDGET_XLM = Number(process.env.BUDGET_XLM || CHUNKS * PRICE_XLM);
const AFFORDABLE = Math.floor(BUDGET_XLM / PRICE_XLM + 1e-9);
const TO_CONSUME = Math.min(CHUNKS, AFFORDABLE);
const commitmentKey = Keypair.fromRawEd25519Seed(Buffer.from(cfg.commitmentSeedHex, 'hex'));

let payments = 0;
Mppx.create({
  methods: [
    stellar.channel({
      commitmentKey,
      allowedChannels: [cfg.channelContract],
      store: fileStore(new URL('../data/client.json', import.meta.url).pathname),
      onProgress(event) {
        if (event.type === 'signed') {
          payments += 1;
          console.log(`  payment #${payments} signed off-chain, cumulative ${event.cumulativeAmount} stroops`);
        }
      },
    }),
  ],
});

console.log(
  `Consuming ${TO_CONSUME} of ${CHUNKS} requested chunks from ${SERVER} ` +
    `(budget cap ${BUDGET_XLM} XLM at ${PRICE_XLM} XLM/chunk) via channel ${cfg.channelContract}`,
);
if (TO_CONSUME < CHUNKS) {
  console.log(`Budget cap stops the agent after ${TO_CONSUME} chunks; the rest are never paid for.`);
}
for (let n = 0; n < TO_CONSUME; n++) {
  const r = await fetch(`${SERVER}/stream/chunk?n=${n}`);
  const body = await r.json();
  console.log(`chunk ${n} [${r.status}] ${body.text}`);
  if (r.status !== 200) throw new Error(`chunk ${n} failed: ${JSON.stringify(body)}`);
}
console.log(
  `Done: ${TO_CONSUME} chunks, ${payments} off-chain payments, ` +
    `${(TO_CONSUME * PRICE_XLM).toFixed(3)} XLM on the tab, 0 on-chain txs while streaming.`,
);
