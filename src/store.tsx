import { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { dateKey, dayEnd, dayStart, emptyState, nextDue, type Prefs, type Prio, hm, mergeState, now, sanitizeState, startRunning, stopRunning, uid, type Coll, type Colls, type Id, type Rec, type Running, type State } from './model';
import { configured, syncState, type SyncConfig } from './sync';
import { get, lsGet, lsSet, set } from './storage';
import { loadAuth, type AuthState, type RepoChoice } from './auth';
import { hasWidget, publish, pull, setCalendarMs, type WidgetAction } from './android';
import * as G from './google';

export interface Settings { team: 'mouse' | 'fox'; sync: SyncConfig | null; cals: string[]; mirror: boolean; mirrorCal: string; dayStart: number; dayEnd: number }
const DEFAULTS: Settings = { team: 'mouse', sync: null, cals: [], mirror: false, mirrorCal: '', dayStart: 6, dayEnd: 22 };
const loadSettings = (): Settings => {
  try { return { ...DEFAULTS, ...JSON.parse(lsGet('settings') ?? '{}') }; } catch { return DEFAULTS; }
};
const PREFIX: Record<Coll, string> = { projects: 'p_', tasks: 't_', boxes: 'b_', entries: 'e_', triage: 'x_', evmeta: 'v_' };

// The settings that follow you between devices (kept in the synced data as `prefs`).
const SYNCED = ['team', 'dayStart', 'dayEnd', 'mirror', 'mirrorCal', 'cals'] as const;

export interface Api {
  s: State; demo: boolean; ready: boolean;
  complete(id: Id, at?: number): void;
  undo(): void; redo(): void; canUndo: boolean; canRedo: boolean; batch(fn: () => void): void;
  settings: Settings; setSettings(p: Partial<Settings>): void;
  put<K extends Coll>(coll: K, rec: Partial<Colls[K]> & { id?: Id }): Id;
  remove(coll: Coll, id: Id): void;
  start(r: Partial<Running>): void; stop(): void;
  sync(): Promise<void>; sync_: { busy: boolean; msg: string };
  replace(s: State): void;
  // Read by the starter's sync steps (views/connect/).
  cfg: SyncConfig | null; setCfg(c: SyncConfig | Pick<RepoChoice, 'branch' | 'provider'> & { repo: string } | null): void;
  auth: AuthState | null; refreshAuth(): Promise<void>;
  status: 'off' | 'idle' | 'syncing' | 'error'; message: string; lastSynced: number | null;
}
// The starter's repo step does not pass the host's address; GitLab and Codeberg sign-ins are only for their public hosts.
const SERVERS: Partial<Record<string, string>> = { gitlab: 'https://gitlab.com', codeberg: 'https://codeberg.org' };
const Ctx = createContext<Api>(null as never);
export const useStore = () => useContext(Ctx);

const isDemo = () => /[?&#/]demo\b/.test(location.search + location.hash);

export function StoreProvider({ children }: { children: ReactNode }) {
  const demo = useRef(isDemo()).current;
  const sRef = useRef<State>(emptyState());
  const [, force] = useReducer((x: number) => x + 1, 0);
  const [ver, setVer] = useState(0);
  const [calTick, setCalTick] = useState(0);
  const [ready, setReady] = useState(false);
  const [settings, setSettingsState] = useState(loadSettings);
  const [sync_, setSync] = useState({ busy: false, msg: '' });
  const busy = useRef(false);
  const [lastSynced, setLastSynced] = useState<number | null>(null);
  const [auth, setAuth] = useState<AuthState | null>(null);
  const again = useRef(false);
  const syncRef = useRef<() => Promise<void>>(async () => {});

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
        if (saved) commit(sanitizeState(saved), false);
      }
      setReady(true);
    })();
  }, [demo, commit]);

  // Team mouse is blue, team fox is Flexoki orange: one attribute drives the accent colour everywhere.
  useEffect(() => {
    document.documentElement.dataset.team = settings.team;
  }, [settings.team]);

  const setSettings = useCallback((p: Partial<Settings>) => {
    setSettingsState((s) => {
      const n = { ...s, ...p };
      lsSet('settings', JSON.stringify(n));
      return n;
    });
    const synced = SYNCED.filter((k) => k in p);
    if (synced.length && !demo) {
      const cur = sRef.current;
      const value: Prefs = { ...(cur.prefs.value ?? {}) };
      for (const k of synced) (value as Record<string, unknown>)[k] = p[k];
      const at = Math.max(now(), cur.prefs.updatedAt + 1);
      lsSet('prefsAt', String(at));
      commit({ ...cur, prefs: { updatedAt: at, value } });
    }
  }, [commit, demo]);

  // Settings that arrived from another device replace the local ones, once.
  useEffect(() => {
    const p = sRef.current.prefs;
    if (!p.value || p.updatedAt <= Number(lsGet('prefsAt') ?? 0)) return;
    lsSet('prefsAt', String(p.updatedAt));
    setSettingsState((cur) => { const n = { ...cur, ...p.value }; lsSet('settings', JSON.stringify(n)); return n; });
  });

  // Undo and redo: a list of patches, each the previous version of a record the user changed. Applying one writes that version back with a fresh
  // updatedAt, so it syncs like any edit and never touches records the user did not change (such as ones that arrived from another device).
  interface Patch { coll: Coll; id: Id; prev: Rec | undefined }
  interface HEntry { at: number; patches: Patch[] }
  const hist = useRef<{ undo: HEntry[]; redo: HEntry[]; group: HEntry | null; silent: boolean }>({ undo: [], redo: [], group: null, silent: false });
  const [histVer, setHistVer] = useState(0);
  const record = useCallback((coll: Coll, id: Id, prev: Rec | undefined) => {
    const h = hist.current;
    if (h.silent || coll === 'triage' || coll === 'evmeta') return;
    if (h.group) { h.group.patches.push({ coll, id, prev }); return; }
    const last = h.undo[h.undo.length - 1];
    if (last && last.patches.length === 1 && last.patches[0]!.coll === coll && last.patches[0]!.id === id && now() - last.at < 1500) last.at = now();   // typing in one field is one step
    else { h.undo.push({ at: now(), patches: [{ coll, id, prev }] }); if (h.undo.length > 60) h.undo.shift(); }
    h.redo = [];
    setHistVer((v) => v + 1);
  }, []);
  const batch = useCallback((fn: () => void) => {
    const h = hist.current;
    if (h.group || h.silent) { fn(); return; }
    h.group = { at: now(), patches: [] };
    try { fn(); } finally {
      const g = h.group; h.group = null;
      if (g && g.patches.length) { h.undo.push(g); if (h.undo.length > 60) h.undo.shift(); h.redo = []; setHistVer((v) => v + 1); }
    }
  }, []);
  const silent = useCallback((fn: () => void) => { const h = hist.current; const was = h.silent; h.silent = true; try { fn(); } finally { h.silent = was; } }, []);
  const step = useCallback((from: HEntry[], to: HEntry[]) => {
    const e = from.pop();
    if (!e) return;
    const inverse: HEntry = { at: now(), patches: [] };
    for (const p of [...e.patches].reverse()) {
      const cur = sRef.current;
      const rec = (cur[p.coll] as Record<Id, Rec>)[p.id];
      inverse.patches.push({ coll: p.coll, id: p.id, prev: rec });
      const at = Math.max(now(), (rec?.updatedAt ?? 0) + 1);
      const next = p.prev ? { ...p.prev, updatedAt: at } : rec ? { ...rec, deleted: true, updatedAt: at } : undefined;
      if (next) commit({ ...cur, [p.coll]: { ...(cur[p.coll] as Record<Id, Rec>), [p.id]: next } });
    }
    to.push(inverse);
    setHistVer((v) => v + 1);
  }, [commit]);
  const undo = useCallback(() => step(hist.current.undo, hist.current.redo), [step]);
  const redo = useCallback(() => step(hist.current.redo, hist.current.undo), [step]);

  const put = useCallback(<K extends Coll>(coll: K, rec: Partial<Colls[K]> & { id?: Id }): Id => {
    const cur = sRef.current;
    const map = cur[coll] as Record<Id, Rec>;
    const id = rec.id ?? uid(PREFIX[coll]);
    const prev = map[id];
    record(coll, id, prev);
    const next = { ...prev, ...rec, id, updatedAt: Math.max(now(), (prev?.updatedAt ?? 0) + 1) } as Rec & { created?: number };
    // A task remembers when it was made, so editing it does not move it in the list.
    if (coll === 'tasks') next.created = (prev as { created?: number } | undefined)?.created ?? (rec as { created?: number }).created ?? (prev ? prev.updatedAt : now());
    commit({ ...cur, [coll]: { ...map, [id]: next } });
    return id;
  }, [commit, record]);

  const remove = useCallback((coll: Coll, id: Id) => {
    const map = sRef.current[coll] as Record<Id, Rec>;
    if (map[id]) put(coll, { id, deleted: true } as never);
  }, [put]);

  const start = useCallback((r: Partial<Running>) => {
    const t = r.start ?? now();
    commit(startRunning(sRef.current, { start: t, desc: '', ...r }, t));
  }, [commit]);
  const stop = useCallback(() => commit(stopRunning(sRef.current, now())), [commit]);

  // What was done on the Android widget while the app was closed, replayed with the time it happened.
  // Finishing a task. A repeating one also makes the next occurrence; undo takes back both together.
  const complete = useCallback((id: Id, at: number = now()) => {
    const t = sRef.current.tasks[id];
    if (!t || t.deleted || t.done) return;
    batch(() => {
      put('tasks', { id, done: at });
      if (t.repeat) {
        const today = dateKey(at);
        let due = nextDue(t.due ?? today, t.repeat);
        for (let i = 0; i < 400 && due <= today; i++) due = nextDue(due, t.repeat);
        put('tasks', { title: t.title, prio: t.prio, project: t.project, est: t.est, notes: t.notes, repeat: t.repeat, due });
      }
    });
  }, [put, batch]);

  const applyWidget = useCallback((acts: WidgetAction[]) => silent(() => {
    for (const a of acts) {
      const cur = sRef.current;
      if (a.t === 'stop') commit(stopRunning(cur, a.ts));
      else if (a.t === 'done') complete(a.id, a.ts);
      else if (a.t === 'start') { const t = cur.tasks[a.id]; if (t && !t.deleted) start({ task: t.id, project: t.project, desc: t.title, start: a.ts }); }
      else if (a.t === 'track') start({ desc: a.title, start: a.ts, project: a.project && cur.projects[a.project] ? a.project : undefined });
      else if (a.t === 'add') {
        const project = a.project && cur.projects[a.project] ? a.project : undefined;
        const prio = ([0, 1, 2, 3].includes(a.prio as number) ? a.prio : 0) as Prio;
        const due = typeof a.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.due) ? a.due : undefined;
        put('tasks', { title: a.title, prio, project, due, est: typeof a.est === 'number' ? a.est : undefined, today: a.today ? dateKey(a.ts) : undefined });
      } else if (a.t === 'route' && ['plan', 'tasks', 'triage', 'stats'].includes(a.route)) location.hash = `#/${a.route}`;
    }
  }), [commit, put, start, complete, silent]);

  const save = useCallback(() => {
    if (!demo) set('state', sRef.current).catch(() => setSync({ busy: false, msg: 'Could not save on this device (storage full or blocked). Sync to keep your data safe.' }));
  }, [demo]);

  const sync = useCallback(async () => {
    const c = settings.sync;
    if (demo || !configured(c)) return;
    if (busy.current) { again.current = true; return; }
    busy.current = true;
    setSync({ busy: true, msg: '' });
    try {
      const merged = await syncState(c, sRef.current);
      commit(mergeState(sRef.current, merged), false);
      save();
      setSync({ busy: false, msg: `Synced ${hm(now())}` });
      setLastSynced(now());
    } catch (e) {
      setSync({ busy: false, msg: e instanceof Error ? e.message : String(e) });
    } finally {
      busy.current = false;
      // Something changed while this sync was running: it was not in the commit, so go again.
      if (again.current) { again.current = false; setTimeout(() => void syncRef.current(), 0); }
    }
  }, [settings.sync, demo, commit, save]);
  syncRef.current = sync;

  useEffect(() => {
    if (!ready || demo) return;
    const t = setTimeout(save, 300);
    return () => clearTimeout(t);
  }, [ver, ready, demo, save]);

  // A change made just before the tab or app is closed must not be lost to the short save delay.
  useEffect(() => {
    if (!ready) return;
    const flush = () => { if (document.visibilityState === 'hidden') save(); };
    document.addEventListener('visibilitychange', flush);
    addEventListener('pagehide', save);
    return () => { document.removeEventListener('visibilitychange', flush); removeEventListener('pagehide', save); };
  }, [ready, save]);

  useEffect(() => {
    if (!ready || !ver) return;
    const t = setTimeout(() => void sync(), 1500);
    return () => clearTimeout(t);
  }, [ver, ready, sync]);

  // Android widget: collect its actions on start and whenever the app comes to the front, and keep its snapshot current.
  useEffect(() => {
    if (!ready || demo || !hasWidget()) return;
    const go = () => {
      pull(applyWidget);
      if (!G.wasConnected() || !G.clientId()) return;
      const cals = settings.cals.length ? settings.cals : ['primary'];
      const t = dateKey(now());
      Promise.all(cals.map((c) => G.listEvents(c, dayStart(t), dayEnd(t)))).then((l) => {
        setCalendarMs(l.flat().filter((e) => !e.allDay).reduce((n, e) => n + (e.end - e.start), 0));
        setCalTick((v) => v + 1);
      }).catch(() => {});
    };
    go();
    const onVis = () => document.visibilityState === 'visible' && go();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [ready, demo, applyWidget, settings.cals]);
  const snap = sRef.current;
  useEffect(() => {
    if (!ready || demo || !hasWidget()) return;
    const t = setTimeout(() => publish(snap, now()), 600);
    return () => clearTimeout(t);
  }, [snap, calTick, ready, demo]);

  useEffect(() => {
    if (!ready) return;
    void sync();
    // keep in step without a button: on return, focus, reconnect, on leaving (flush) and every 30 s while open (also retries after an error)
    const go = () => void sync();
    const tick = setInterval(() => document.visibilityState === 'visible' && go(), 30_000);
    document.addEventListener('visibilitychange', go);
    addEventListener('focus', go);
    addEventListener('online', go);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', go);
      removeEventListener('focus', go);
      removeEventListener('online', go);
    };
  }, [ready, sync]);

  const setCfg = useCallback<Api['setCfg']>((c) => {
    if (!c) { setSync({ busy: false, msg: '' }); setLastSynced(null); setSettings({ sync: null }); return; }
    const full: SyncConfig = { token: '', ...c };
    if (full.provider && SERVERS[full.provider]) full.server ??= SERVERS[full.provider];
    setSettings({ sync: full });   // the changed connection starts a sync, see the effect below `sync`
  }, [setSettings]);
  const refreshAuth = useCallback(async () => { setAuth(await loadAuth().catch(() => null)); }, []);
  useEffect(() => { void refreshAuth(); }, [refreshAuth]);
  const status: Api['status'] = !configured(settings.sync) ? 'off' : sync_.busy ? 'syncing' : sync_.msg && !sync_.msg.startsWith('Synced') ? 'error' : 'idle';

  const api: Api = { cfg: settings.sync, setCfg, auth, refreshAuth, status, message: sync_.msg, lastSynced,  s: sRef.current, demo, ready, complete, undo, redo, canUndo: hist.current.undo.length > 0 && histVer >= 0, canRedo: hist.current.redo.length > 0, batch, settings, setSettings, put, remove, start, stop, sync, sync_, replace: (s) => commit(s) };
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

