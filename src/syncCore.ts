import { Conflict, type Store } from 'pages-storage/store';
import { fromFiles, isDataPath, mergeState, toFiles, type State } from './model.ts';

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
export async function syncState(store: Store, local: State): Promise<State> {
  for (let attempt = 0; ; attempt++) {
    const snap = await store.fetch();
    const remote: Record<string, string> = {};
    for (const [path, id] of Object.entries(snap.files)) if (isDataPath(path)) remote[path] = await readBlob(store, id);
    const merged = mergeState(local, fromFiles(remote));
    const out = toFiles(merged);
    const changed: Record<string, string> = {};
    for (const [p, text] of Object.entries(out)) if (remote[p] !== text) changed[p] = text;
    if (!Object.keys(changed).length) return merged;
    try {
      await store.commit(snap.revision, changed, 'Update planhd');
      return merged;
    } catch (e) {
      if (!(e instanceof Conflict) || attempt >= 2) throw e;
      local = merged;
    }
  }
}
