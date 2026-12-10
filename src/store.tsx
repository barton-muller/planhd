import { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { emptyState, hm, mergeState, now, startRunning, stopRunning, uid, type Coll, type Colls, type Id, type Rec, type Running, type State } from './model';
import { configured, syncState, type SyncConfig } from './sync';
import { get, lsGet, lsSet, set } from './storage';
import { listRepos, loadAuth } from './auth';
import { BRAND } from './brand';

export interface Settings { sync: SyncConfig | null; cals: string[]; mirror: boolean; dayStart: number; dayEnd: number; noAuto: boolean }
const DEFAULTS: Settings = { sync: null, cals: [], mirror: false, dayStart: 6, dayEnd: 22, noAuto: false };
const loadSettings = (): Settings => {
  try { return { ...DEFAULTS, ...JSON.parse(lsGet('settings') ?? '{}') }; } catch { return DEFAULTS; }
};
const PREFIX: Record<Coll, string> = { projects: 'p_', tasks: 't_', boxes: 'b_', entries: 'e_', triage: 'x_', evmeta: 'v_' };

export interface Api {
  s: State; demo: boolean; ready: boolean;
  settings: Settings; setSettings(p: Partial<Settings>): void;
  put<K extends Coll>(coll: K, rec: Partial<Colls[K]> & { id?: Id }): Id;
  remove(coll: Coll, id: Id): void;
  start(r: Partial<Running>): void; stop(): void;
  sync(): Promise<void>; sync_: { busy: boolean; msg: string };
  replace(s: State): void;
}
const Ctx = createContext<Api>(null as never);
export const useStore = () => useContext(Ctx);

const isDemo = () => /[?&#/]demo\b/.test(location.search + location.hash);

export function StoreProvider({ children }: { children: ReactNode }) {
  const demo = useRef(isDemo()).current;
  const sRef = useRef<State>(emptyState());
  const [, force] = useReducer((x: number) => x + 1, 0);
  const [ver, setVer] = useState(0);
  const [ready, setReady] = useState(false);
  const [settings, setSettingsState] = useState(loadSettings);
  const [sync_, setSync] = useState({ busy: false, msg: '' });
  const busy = useRef(false);

  const commit = useCallback((n: State, changed = true) => {
    sRef.current = n;
    force();
    if (changed) setVer((v) => v + 1);
  }, []);

  useEffect(() => {
    (async () => {
      if (demo) commit((await import('./demo')).demoState(now()), false);
      else {
        const saved = await get<State>('state');
        if (saved) commit({ ...emptyState(), ...saved }, false);
      }
      setReady(true);
    })();
  }, [demo, commit]);

  const setSettings = useCallback((p: Partial<Settings>) => {
    setSettingsState((s) => {
      const n = { ...s, ...p };
      lsSet('settings', JSON.stringify(n));
      return n;
    });
  }, []);

  // Signed in with GitHub but no repo chosen yet: use the default data repo when the sign-in can reach it.
  useEffect(() => {
    if (!ready || demo || settings.noAuto || configured(settings.sync)) return;
    (async () => {
      if (!(await loadAuth())) return;
      const hit = (await listRepos()).find((r) => r.full === BRAND.defaultRepo);
      if (hit) setSettings({ sync: { repo: hit.full, branch: hit.branch, token: '', viaGitHub: true } });
    })().catch(() => {});
  }, [ready, demo, settings.sync, settings.noAuto, setSettings]);

  const put = useCallback(<K extends Coll>(coll: K, rec: Partial<Colls[K]> & { id?: Id }): Id => {
    const cur = sRef.current;
    const map = cur[coll] as Record<Id, Rec>;
    const id = rec.id ?? uid(PREFIX[coll]);
    const prev = map[id];
    const next = { ...prev, ...rec, id, updatedAt: Math.max(now(), (prev?.updatedAt ?? 0) + 1) };
    commit({ ...cur, [coll]: { ...map, [id]: next } });
    return id;
  }, [commit]);

  const remove = useCallback((coll: Coll, id: Id) => {
    const map = sRef.current[coll] as Record<Id, Rec>;
    if (map[id]) put(coll, { id, deleted: true } as never);
  }, [put]);

  const start = useCallback((r: Partial<Running>) => {
    const t = now();
    commit(startRunning(sRef.current, { start: t, desc: '', ...r }, t));
  }, [commit]);
  const stop = useCallback(() => commit(stopRunning(sRef.current, now())), [commit]);

  const sync = useCallback(async () => {
    const c = settings.sync;
    if (demo || busy.current || !configured(c)) return;
    busy.current = true;
    setSync({ busy: true, msg: '' });
    try {
      const merged = await syncState(c, sRef.current);
      commit(mergeState(sRef.current, merged), false);
      setSync({ busy: false, msg: `Synced ${hm(now())}` });
    } catch (e) {
      setSync({ busy: false, msg: e instanceof Error ? e.message : String(e) });
    } finally {
      busy.current = false;
    }
  }, [settings.sync, demo, commit]);

  useEffect(() => {
    if (!ready || demo) return;
    const t = setTimeout(() => void set('state', sRef.current), 300);
    return () => clearTimeout(t);
  }, [ver, ready, demo]);

  useEffect(() => {
    if (!ready || !ver) return;
    const t = setTimeout(() => void sync(), 4000);
    return () => clearTimeout(t);
  }, [ver, ready, sync]);

  useEffect(() => {
    if (!ready) return;
    void sync();
    const onVis = () => document.visibilityState === 'visible' && void sync();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [ready, sync]);

  const api: Api = { s: sRef.current, demo, ready, settings, setSettings, put, remove, start, stop, sync, sync_, replace: (s) => commit(s) };
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

