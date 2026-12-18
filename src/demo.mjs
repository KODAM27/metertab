// One-command demo: start server, consume chunks, close & settle.
import { spawn } from 'node:child_process';

const run = (args, env = {}) =>
  new Promise((resolve, reject) => {
    const p = spawn('node', args, { stdio: 'inherit', env: { ...process.env, ...env } });
    p.on('exit', (c) => (c === 0 ? resolve() : reject(new Error(args.join(' ') + ' exit ' + c))));
  });

const server = spawn('node', ['src/server.mjs'], { stdio: 'inherit' });
await new Promise((r) => setTimeout(r, 2500));
try {
  await run(['src/client.mjs'], { SERVER_URL: 'http://127.0.0.1:4021' });
  await run(['src/close.mjs'], { CLOSE_AMOUNT: '130000' });
  console.log('Demo complete: chunks paid off-chain, tab settled on-chain.');
} finally {
  server.kill();
}
