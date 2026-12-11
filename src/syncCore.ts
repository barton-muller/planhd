import { Conflict, type Store } from 'git-as-backend/store';
import { fromFiles, isDataPath, mergeState, pruneTriage, toFiles, type State } from './model.ts';

const blobs = new Map<string, string>();
async function readBlob(store: Store, id: string) {
  let t = blobs.get(id);
  if (t === undefined) {
    t = await store.read(id);
    blobs.set(id, t);
  }
  return t;
}

// Merges every planhd file in the repo into `local`, writes back the files that differ in one commit, returns the merged state.
// `starters` are files the repo should have once (agent instructions and the editing helper); existing ones are never overwritten.
export async function syncState(store: Store, local: State, starters: Record<string, string> = {}, retryMs = 900): Promise<State> {
  let transient = 0;
  for (let attempt = 0; ; attempt++) {
    const snap = await store.fetch();
    const remote: Record<string, string> = {};
    for (const [path, id] of Object.entries(snap.files)) if (isDataPath(path)) remote[path] = await readBlob(store, id);
    const merged = pruneTriage(mergeState(local, fromFiles(remote)), Date.now());
    const out = toFiles(merged);
    const changed: Record<string, string> = {};
    for (const [p, text] of Object.entries(out)) if (remote[p] !== text) changed[p] = text;
    for (const [p, text] of Object.entries(starters)) if (!(p in snap.files)) changed[p] = text;
    if (!Object.keys(changed).length) return merged;
    try {
      await store.commit(snap.revision, changed, 'Update planhd');
      return merged;
    } catch (e) {
      // GitHub sometimes answers 5xx or drops the connection for a moment; try again before giving up.
      if (!(e instanceof Conflict) && transient < 2 && /\b5\d\d\b|network|failed to fetch|timeout/i.test(e instanceof Error ? e.message : String(e))) {
        transient++;
        await new Promise((r) => setTimeout(r, retryMs * transient));
        attempt--;
        continue;
      }
      if (!(e instanceof Conflict) || attempt >= 2) throw e;
      local = merged;
    }
  }
}
