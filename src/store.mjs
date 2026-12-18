// Persistent commitment store for MeterTab.
//
// Implements the mppx AtomicStore interface (get/put/delete/update) backed by
// a JSON file with write-through + fsync on every mutation, so the highest
// signed channel commitment survives a server restart. Losing it would make
// on-chain settlement impossible, so durability beats speed here.
import fs from 'node:fs';
import path from 'node:path';

const bigintReplacer = (_k, v) => (typeof v === 'bigint' ? { __bigint: v.toString() } : v);
const bigintReviver = (_k, v) =>
  v && typeof v === 'object' && '__bigint' in v ? BigInt(v.__bigint) : v;

export function fileStore(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let data = {};
  if (fs.existsSync(file)) {
    data = JSON.parse(fs.readFileSync(file, 'utf8'), bigintReviver);
  }
  let queue = Promise.resolve();
  const persist = () => {
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data, bigintReplacer, 2));
    const fd = fs.openSync(tmp, 'r');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fs.renameSync(tmp, file);
  };
  const serialized = (fn) => {
    const run = queue.then(fn);
    queue = run.catch(() => {});
    return run;
  };
  return {
    get: (key) => serialized(() => (key in data ? structuredClone(data[key]) : null)),
    put: (key, value) =>
      serialized(() => {
        data[key] = value;
        persist();
      }),
    delete: (key) =>
      serialized(() => {
        delete data[key];
        persist();
      }),
    update: (key, fn) =>
      serialized(() => {
        const current = key in data ? structuredClone(data[key]) : null;
        const change = fn(current);
        if (change.op === 'set') {
          data[key] = change.value;
          persist();
        } else if (change.op === 'delete') {
          delete data[key];
          persist();
        }
        return change.result;
      }),
    _dump: () => structuredClone(data),
  };
}
