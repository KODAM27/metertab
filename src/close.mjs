// Close the MeterTab session: sends an MPP action:'close' credential for the
// cumulative amount consumed; the server broadcasts the on-chain settlement.
import fs from 'node:fs';
import { Keypair } from '@stellar/stellar-sdk';
import { Mppx } from 'mppx/client';
import { stellar } from '@stellar/mpp/channel/client';
import { fileStore } from './store.mjs';

const cfg = JSON.parse(fs.readFileSync(new URL('../.metertab.json', import.meta.url), 'utf8'));
const SERVER = process.env.SERVER_URL || 'http://127.0.0.1:4021';
const AMOUNT = process.env.CLOSE_AMOUNT || '120000'; // stroops
const commitmentKey = Keypair.fromRawEd25519Seed(Buffer.from(cfg.commitmentSeedHex, 'hex'));

Mppx.create({
  methods: [
    stellar.channel({
      commitmentKey,
      allowedChannels: [cfg.channelContract],
      store: fileStore(new URL('../data/client.json', import.meta.url).pathname),
    }),
  ],
});

const r = await fetch(`${SERVER}/stream/chunk?n=0`, {
  context: { action: 'close', cumulativeAmount: AMOUNT },
});
console.log('close response', r.status, await r.text());
