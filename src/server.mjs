// MeterTab metering server.
//
// Sells a document-summary stream one chunk at a time. Every chunk costs
// PRICE_XLM and is paid with an off-chain MPP Session channel commitment:
//   GET /stream/chunk?n=0   -> 402 challenge (no/invalid credential)
//                           -> client signs cumulative commitment, retries
//                           -> 200 with the chunk, no on-chain tx
// The highest commitment is kept in a persistent store; closing the session
// settles all chunks in a single on-chain transaction.
import express from 'express';
import fs from 'node:fs';
import { StrKey } from '@stellar/stellar-sdk';
import { Mppx } from 'mppx/server';
import { stellar } from '@stellar/mpp/channel/server';
import { fileStore } from './store.mjs';
import { dashboardHtml } from './dashboard.mjs';

const cfg = JSON.parse(fs.readFileSync(new URL('../.metertab.json', import.meta.url), 'utf8'));
const PORT = process.env.PORT || 4021;
export const PRICE_XLM = '0.001'; // per chunk

// The metered product: a long document served as summary chunks.
const DOCUMENT = [
  'MeterTab bills API streaming per chunk instead of per request.',
  'A client opens a one-way payment channel on Stellar with a single deposit.',
  'Each chunk is paid by signing a cumulative off-chain commitment.',
  'Commitments are monotonic: chunk N commits to N times the chunk price.',
  'The server verifies the signature and serves the chunk with no on-chain tx.',
  'A hundred chunks therefore cost zero transactions while streaming.',
  'When the session ends, one close transaction settles the whole tab.',
  'The unspent remainder of the deposit is refunded to the client.',
  'This makes sub-cent pricing economical for LLM and data APIs.',
  'Agents can consume streams with a hard budget cap: the deposit.',
  'The server persists the highest commitment so restarts lose nothing.',
  'MeterTab: pay per slice, settle once.',
];

const store = fileStore(new URL('../data/commitments.json', import.meta.url).pathname);
const stats = { chunksServed: 0, startedAt: new Date().toISOString() };

const mppx = Mppx.create({
  secretKey: cfg.mppSecret,
  methods: [
    stellar.channel({
      channel: cfg.channelContract,
      commitmentKey: StrKey.encodeEd25519PublicKey(Buffer.from(cfg.commitmentPubHex, 'hex')),
      store,
      network: 'stellar:testnet',
      feePayer: { envelopeSigner: cfg.recipientSecret },
    }),
  ],
});

const app = express();
app.use(express.json());

app.get('/health', (_req, res) =>
  res.json({ ok: true, channel: cfg.channelContract, pricePerChunkXlm: PRICE_XLM, chunks: DOCUMENT.length }),
);
app.get('/stats', (_req, res) =>
  res.json({
    ...stats,
    channel: cfg.channelContract,
    pricePerChunkXlm: Number(PRICE_XLM),
    tabXlm: stats.chunksServed * Number(PRICE_XLM),
    onChainTxsWhileStreaming: 0,
  }),
);
app.get('/', (_req, res) =>
  res.type('html').send(dashboardHtml({ channel: cfg.channelContract, pricePerChunkXlm: PRICE_XLM })),
);

app.get('/stream/chunk', async (req, res) => {
  const n = Number(req.query.n ?? 0);
  const webReq = new Request(`http://${req.headers.host}${req.url}`, {
    method: req.method,
    headers: new Headers(req.headers),
  });
  const result = await mppx.channel({
    amount: PRICE_XLM,
    description: `MeterTab chunk ${n}`,
  })(webReq);
  if (result.status === 402) {
    res.status(result.challenge.status);
    result.challenge.headers.forEach((v, k) => res.setHeader(k, v));
    res.send(await result.challenge.text());
    return;
  }
  stats.chunksServed += 1;
  const receipt = result.withReceipt(
    Response.json({
      chunk: n,
      totalChunks: DOCUMENT.length,
      text: DOCUMENT[n % DOCUMENT.length],
      priceXlm: PRICE_XLM,
      chunksServed: stats.chunksServed,
    }),
  );
  res.status(receipt.status);
  receipt.headers.forEach((v, k) => res.setHeader(k, v));
  res.send(await receipt.text());
});

const server = app.listen(PORT, () => {
  console.log(`MeterTab server on :${PORT} channel=${cfg.channelContract} price=${PRICE_XLM} XLM/chunk`);
  // Keep the process alive on the listening socket: the standalone server
  // was observed exiting right after startup (empty event loop).
  server.ref();
});
setInterval(() => {}, 1 << 30);
