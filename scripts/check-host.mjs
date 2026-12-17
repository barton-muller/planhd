// Two-device sync against a REAL git server (the ../env Gitea by default; run `gitea-up` there first).
//   npm run test:host                                                   local Gitea
//   HOST_URL=https://gitlab.com/me/data.git HOST_TOKEN=... npm run test:host      any host, on a throwaway branch
import { createStore, storeFromUrl } from 'git-as-backend/store';
import { readFileSync } from 'node:fs';
import { emptyState } from '../src/model.ts';
import { syncState } from '../src/syncCore.ts';

const local = !process.env.HOST_URL;
const url = new URL(process.env.HOST_URL ?? 'http://localhost:3000/tester/app-data.git');
const token = process.env.HOST_TOKEN ?? readFileSync(`${process.env.HOME}/dev/appdev/env/.state/gitea/token`, 'utf8').trim();
const branch = `planhd-test-${Date.now()}`;
const open = async () => {
  const s = local
    ? createStore('forgejo', { repo: url.pathname.replace(/^\/|\.git$/g, ''), origin: url.origin, token, branch, folder: 'planhd' })
    : await storeFromUrl(url.href, { token, branch, folder: 'planhd' });
  await s.ensureBranch();
  return s;
};
let failed = 0;
const check = (name, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`); if (!ok) failed++; };
const task = (id, title, updatedAt) => ({ id, title, prio: 0, updatedAt });

const A = emptyState(); A.tasks.t_a = task('t_a', 'from A', 10);
const B = emptyState(); B.tasks.t_b = task('t_b', 'from B', 11);
const a1 = await syncState(await open(), A);
const b1 = await syncState(await open(), B);
const a2 = await syncState(await open(), a1);
check('two devices converge', !!b1.tasks.t_a && !!a2.tasks.t_b);
b1.tasks.t_a = { ...b1.tasks.t_a, deleted: true, updatedAt: 99 };
const b2 = await syncState(await open(), b1);
const a3 = await syncState(await open(), a2);
check('a delete reaches the other device as a tombstone', a3.tasks.t_a?.deleted === true && b2.tasks.t_a?.deleted === true);
const store = await open(), before = (await store.fetch()).revision;
await syncState(store, a3);
check('syncing again writes nothing', (await store.fetch()).revision === before);
console.log(`(throwaway branch ${branch})`);
process.exit(failed ? 1 : 0);
