// Data model, merge and pure helpers. No imports, so the node test script can load this file directly.

export type Id = string;
export type Color = 'red' | 'orange' | 'yellow' | 'green' | 'cyan' | 'blue' | 'purple' | 'magenta' | 'base';
export const COLORS: Color[] = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'magenta', 'base'];
export type Prio = 0 | 1 | 2 | 3;
export const PRIO_LABEL = ['None', 'Low', 'Medium', 'High'] as const;

export interface Rec { id: Id; updatedAt: number; deleted?: boolean }
export interface Project extends Rec { name: string; color: Color }
export interface Source { kind: 'mail' | 'github'; ref: string; url?: string }
export interface Task extends Rec {
  title: string; notes?: string; prio: Prio; due?: string; project?: Id; est?: number;
  today?: string; done?: number; parent?: Id; source?: Source;
}
export interface Box extends Rec { task: Id; start: number; end: number; gcal?: { cal: string; id: string } }
export interface Entry extends Rec { start: number; end: number; desc: string; task?: Id; project?: Id }
export interface Triage extends Rec { decision: 'todo' | 'read' | 'drop' | 'snooze'; until?: number; subject: string; from: string; task?: Id }
export interface EvMeta extends Rec { project?: Id }
export interface Running { start: number; desc: string; task?: Id; project?: Id }

export interface Colls { projects: Project; tasks: Task; boxes: Box; entries: Entry; triage: Triage; evmeta: EvMeta }
export type Coll = keyof Colls;
export interface State {
  v: 1;
  projects: Record<Id, Project>; tasks: Record<Id, Task>; boxes: Record<Id, Box>;
  entries: Record<Id, Entry>; triage: Record<Id, Triage>; evmeta: Record<Id, EvMeta>;
  running: { updatedAt: number; value: Running | null };
}

export const emptyState = (): State => ({
  v: 1, projects: {}, tasks: {}, boxes: {}, entries: {}, triage: {}, evmeta: {}, running: { updatedAt: 0, value: null },
});

export const now = () => Date.now();
export const uid = (p: string) => {
  const b = new Uint8Array(5);
  globalThis.crypto.getRandomValues(b);
  return p + Array.from(b, (x) => x.toString(36).padStart(2, '0')).join('').slice(0, 7);
};

// ---- dates (local time) ----
const p2 = (n: number) => String(n).padStart(2, '0');
export const dateKey = (ts: number | Date) => {
  const d = typeof ts === 'number' ? new Date(ts) : ts;
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
};
export const keyToDate = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
};
export const addDays = (k: string, n: number) => {
  const d = keyToDate(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
};
export const dayStart = (k: string) => keyToDate(k).getTime();
export const dayEnd = (k: string) => dayStart(addDays(k, 1));
export const daysBetween = (a: string, b: string) => {
  const out: string[] = [];
  for (let k = a; k <= b && out.length < 800; k = addDays(k, 1)) out.push(k);
  return out;
};
export const hm = (ts: number) => `${p2(new Date(ts).getHours())}:${p2(new Date(ts).getMinutes())}`;
export const withTime = (k: string, t: string) => {
  const [h, m] = t.split(':').map(Number);
  const d = keyToDate(k);
  d.setHours(h ?? 0, m ?? 0, 0, 0);
  return d.getTime();
};
export const dur = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 3600)}:${p2(Math.floor((s % 3600) / 60))}:${p2(s % 60)}`;
};
// Rounded to the nearest minute: 45m, 2h, 7h 15m.
export const durShort = (ms: number) => {
  const m = Math.round(ms / 60000);
  const h = Math.floor(m / 60), r = m % 60;
  return h === 0 ? `${m}m` : r === 0 ? `${h}h` : `${h}h ${r}m`;
};

// ---- merge: per record, newest updatedAt wins, deletes are tombstones ----
function mergeColl<T extends Rec>(a: Record<Id, T>, b: Record<Id, T>): Record<Id, T> {
  const out: Record<Id, T> = { ...a };
  for (const [id, r] of Object.entries(b)) {
    const l = out[id];
    if (!l || r.updatedAt > l.updatedAt) out[id] = r;
  }
  return out;
}
export function mergeState(a: State, b: State): State {
  return {
    v: 1,
    projects: mergeColl(a.projects, b.projects), tasks: mergeColl(a.tasks, b.tasks), boxes: mergeColl(a.boxes, b.boxes),
    entries: mergeColl(a.entries, b.entries), triage: mergeColl(a.triage, b.triage), evmeta: mergeColl(a.evmeta, b.evmeta),
    running: b.running.updatedAt > a.running.updatedAt ? b.running : a.running,
  };
}

// ---- files: one small file for everything but time entries, one file per month of entries ----
const sortKeys = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)).map(([k, x]) => [k, sortKeys(x)]));
  }
  return v;
};
export const canon = (v: unknown) => JSON.stringify(sortKeys(v), null, 1) + '\n';
const monthOf = (ts: number) => dateKey(ts).slice(0, 7);
export const isDataPath = (p: string) => p === 'data.json' || /^time\/\d{4}-\d{2}\.json$/.test(p);

export function toFiles(s: State): Record<string, string> {
  const files: Record<string, string> = {
    'data.json': canon({ v: 1, projects: s.projects, tasks: s.tasks, boxes: s.boxes, triage: s.triage, evmeta: s.evmeta, running: s.running }),
  };
  const byMonth: Record<string, Record<Id, Entry>> = {};
  for (const e of Object.values(s.entries)) (byMonth[monthOf(e.start)] ??= {})[e.id] = e;
  for (const [m, entries] of Object.entries(byMonth)) files[`time/${m}.json`] = canon({ v: 1, entries });
  return files;
}
export function fromFiles(files: Record<string, string>): State {
  let s = emptyState();
  for (const [path, text] of Object.entries(files)) {
    if (!isDataPath(path)) continue;
    const j = JSON.parse(text) as Partial<State>;
    s = mergeState(s, { ...emptyState(), ...j, v: 1 } as State);
  }
  return s;
}

// ---- tasks ----
export const isLive = <T extends Rec>(r: T) => !r.deleted;
export const liveList = <T extends Rec>(m: Record<Id, T>) => Object.values(m).filter(isLive);
export const cmpTask = (a: Task, b: Task) =>
  (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.title.localeCompare(b.title);

export interface Group { prio: Prio; tasks: Task[] }
export function groupTasks(tasks: Task[]): Group[] {
  return ([3, 2, 1, 0] as Prio[]).map((prio) => ({ prio, tasks: tasks.filter((t) => t.prio === prio).sort(cmpTask) })).filter((g) => g.tasks.length);
}
export const subtasks = (s: State, id: Id) => liveList(s.tasks).filter((t) => t.parent === id).sort((a, b) => a.updatedAt - b.updatedAt);

// ---- stats ----
export interface DayStats { days: string[]; byDay: Record<string, Record<string, number>>; total: number }
// Milliseconds per day and project, entries clipped at midnight. A running timer counts up to nowTs.
export function dailyStats(s: State, from: string, to: string, nowTs: number): DayStats {
  const days = daysBetween(from, to);
  const byDay: Record<string, Record<string, number>> = {};
  const list: { start: number; end: number; project?: Id }[] = liveList(s.entries);
  const r = s.running.value;
  if (r) list.push({ start: r.start, end: nowTs, project: r.project });
  let total = 0;
  for (const d of days) {
    const a = dayStart(d), b = dayEnd(d);
    for (const e of list) {
      const ms = Math.min(e.end, b) - Math.max(e.start, a);
      if (ms <= 0) continue;
      const k = e.project && s.projects[e.project] && !s.projects[e.project]!.deleted ? e.project : '';
      ((byDay[d] ??= {})[k] = (byDay[d]![k] ?? 0) + ms);
      total += ms;
    }
  }
  return { days, byDay, total };
}

// ---- timer ----
export function stopRunning(s: State, at: number): State {
  const r = s.running.value;
  if (!r) return s;
  const out: State = { ...s, running: { updatedAt: at, value: null } };
  if (at - r.start >= 5000) {
    const id = uid('e_');
    out.entries = { ...s.entries, [id]: { id, updatedAt: at, start: r.start, end: at, desc: r.desc, task: r.task, project: r.project } };
  }
  return out;
}
export const startRunning = (s: State, r: Running, at: number): State => ({ ...stopRunning(s, at), running: { updatedAt: at + 1, value: r } });
