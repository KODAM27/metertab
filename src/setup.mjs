// MeterTab setup: create testnet accounts, deploy the one-way-channel
// contract (official stellar-experimental/one-way-channel WASM, bundled in
// contracts/), fund it with a 1 XLM deposit, and write .metertab.json.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {
  rpc, Keypair, TransactionBuilder, Operation, Asset, Address,
  nativeToScVal, xdr, hash, Contract, scValToNative,
} from '@stellar/stellar-sdk';

const RPC = 'https://soroban-testnet.stellar.org';
const PASS = 'Test SDF Network ; September 2015';
const server = new rpc.Server(RPC);

async function friendbot(pub) {
  const r = await fetch('https://friendbot.stellar.org/?addr=' + pub);
  if (!r.ok && r.status !== 400) throw new Error('friendbot ' + r.status);
}
async function submit(tx, signers) {
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error('sim: ' + sim.error);
  const prepared = rpc.assembleTransaction(tx, sim).build();
  prepared.sign(...signers);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === 'ERROR') throw new Error('send: ' + JSON.stringify(sent.errorResult));
  for (let i = 0; i < 30; i++) {
    const res = await server.getTransaction(sent.hash);
    if (res.status === 'SUCCESS') return { hash: sent.hash, sim };
    if (res.status !== 'NOT_FOUND') throw new Error('tx ' + sent.hash + ' ' + res.status);
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error('tx timeout ' + sent.hash);
}

const funder = Keypair.random();
const recipient = Keypair.random();
const commitSeed = crypto.randomBytes(32);
const commitKp = Keypair.fromRawEd25519Seed(commitSeed);
console.log('funder', funder.publicKey());
console.log('recipient', recipient.publicKey());
await friendbot(funder.publicKey());
await friendbot(recipient.publicKey());

const wasmPath = new URL('../contracts/channel.wasm', import.meta.url);
if (!fs.existsSync(wasmPath)) {
  console.error('contracts/channel.wasm missing — build it from the official');
  console.error('stellar-experimental/one-way-channel repo; see contracts/README.md');
  process.exit(1);
}
const wasm = fs.readFileSync(wasmPath);
const wasmHash = hash(wasm);
{
  const acct = await server.getAccount(funder.publicKey());
  const tx = new TransactionBuilder(acct, { fee: '1000000', networkPassphrase: PASS })
    .addOperation(Operation.uploadContractWasm({ wasm }))
    .setTimeout(120).build();
  console.log('upload wasm tx', (await submit(tx, [funder])).hash);
}

const nativeSac = Asset.native().contractId(PASS);
let channelContract, deployTx;
{
  const acct = await server.getAccount(funder.publicKey());
  const op = Operation.createCustomContract({
    address: new Address(funder.publicKey()),
    wasmHash,
    constructorArgs: [
      new Address(nativeSac).toScVal(),
      new Address(funder.publicKey()).toScVal(),
      xdr.ScVal.scvBytes(commitKp.rawPublicKey()),
      new Address(recipient.publicKey()).toScVal(),
      nativeToScVal(10000000n, { type: 'i128' }), // 1 XLM deposit
      nativeToScVal(100, { type: 'u32' }),
    ],
  });
  const tx = new TransactionBuilder(acct, { fee: '1000000', networkPassphrase: PASS })
    .addOperation(op).setTimeout(120).build();
  const out = await submit(tx, [funder]);
  deployTx = out.hash;
  channelContract = Address.fromScVal(out.sim.result.retval).toString();
}
console.log('channel', channelContract, 'deploy tx', deployTx);

const cfg = {
  network: 'stellar:testnet',
  channelContract,
  deployTx,
  funder: funder.publicKey(),
  recipient: recipient.publicKey(),
  recipientSecret: recipient.secret(),
  commitmentSeedHex: commitSeed.toString('hex'),
  commitmentPubHex: Buffer.from(commitKp.rawPublicKey()).toString('hex'),
  mppSecret: crypto.randomBytes(32).toString('hex'),
  depositStroops: '10000000',
};
fs.writeFileSync(new URL('../.metertab.json', import.meta.url), JSON.stringify(cfg, null, 2), { mode: 0o600 });
console.log('wrote .metertab.json (chmod 600, contains testnet secrets — never commit)');
