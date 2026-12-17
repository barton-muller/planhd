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
  order?: number;     // manual position among its siblings; tasks without one follow, in date order
  created?: number;   // epoch ms; the tie-break after the due date
  repeat?: Repeat;    // finishing it makes the next one
}
export type RepeatUnit = 'day' | 'week' | 'month' | 'year';
export const REPEAT_UNITS: RepeatUnit[] = ['day', 'week', 'month', 'year'];
export interface Repeat { every: number; unit: RepeatUnit }
export const describeRepeat = (r: Repeat) => (r.every === 1 ? `Every ${r.unit}` : `Every ${r.every} ${r.unit}s`);
// Settings that follow you to your other devices (the rest, such as sign-ins, stay on the device).
export interface Prefs { team?: 'mouse' | 'fox'; dayStart?: number; dayEnd?: number; mirror?: boolean; cals?: string[]; mirrorCal?: string }
export interface Box extends Rec { task: Id; start: number; end: number; gcal?: { cal: string; id: string }; local?: true }   // local: never copied to Google Calendar (made from an existing event)
export interface Entry extends Rec { start: number; end: number; desc: string; task?: Id; project?: Id }
// A decision about an inbox item, kept so it does not come back. Carries no message content (older records had a sender and subject; they are stripped on read).
export interface Triage extends Rec { decision: 'todo' | 'read' | 'drop' | 'snooze'; until?: number; task?: Id }
export interface EvMeta extends Rec { project?: Id }
export interface Running { start: number; desc: string; task?: Id; project?: Id }

export interface Colls { projects: Project; tasks: Task; boxes: Box; entries: Entry; triage: Triage; evmeta: EvMeta }
export type Coll = keyof Colls;
export interface State {
  v: 1;
  projects: Record<Id, Project>; tasks: Record<Id, Task>; boxes: Record<Id, Box>;
  entries: Record<Id, Entry>; triage: Record<Id, Triage>; evmeta: Record<Id, EvMeta>;
  running: { updatedAt: number; value: Running | null };
  prefs: { updatedAt: number; value: Prefs | null };
}

export const emptyState = (): State => ({
  v: 1, projects: {}, tasks: {}, boxes: {}, entries: {}, triage: {}, evmeta: {}, running: { updatedAt: 0, value: null }, prefs: { updatedAt: 0, value: null },
});

export const now = () => Date.now();
export const uid = (p: string) => {
  const b = new Uint8Array(6);
  globalThis.crypto.getRandomValues(b);
  return p + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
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
// The date of the next occurrence of a repeating task, after `from`.
export function nextDue(from: string, r: Repeat): string {
  if (r.unit === 'day') return addDays(from, r.every);
  if (r.unit === 'week') return addDays(from, 7 * r.every);
  const d = keyToDate(from);
  const n = new Date(d.getFullYear(), d.getMonth() + r.every * (r.unit === 'month' ? 1 : 12), 1);
  n.setDate(Math.min(d.getDate(), new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate()));   // 31 Jan + 1 month is the end of February
  return dateKey(n);
}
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
    // Equal timestamps (two devices in the same millisecond) are decided by content, so every device picks the same record.
    if (!l || r.updatedAt > l.updatedAt || (r.updatedAt === l.updatedAt && JSON.stringify(sortKeys(r)) > JSON.stringify(sortKeys(l)))) out[id] = r;
  }
  return out;
}
export function mergeState(a: State, b: State): State {
  return {
    v: 1,
    projects: mergeColl(a.projects, b.projects), tasks: mergeColl(a.tasks, b.tasks), boxes: mergeColl(a.boxes, b.boxes),
    entries: mergeColl(a.entries, b.entries), triage: mergeColl(a.triage, b.triage), evmeta: mergeColl(a.evmeta, b.evmeta),
    running: b.running.updatedAt > a.running.updatedAt ? b.running : a.running,
    prefs: b.prefs.updatedAt > a.prefs.updatedAt ? b.prefs : a.prefs,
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
export const isDataPath = (p: string) => p === 'data.json' || /^time\/\d{4}-\d{2}\.json$/.test(p) || /^done\/\d{4}\.json$/.test(p);
// What the data folder holds, for people and AI agents. The full editing rules are written into the repo from data-template/.
export const DATA_README = `# PlanHD data folder

- \`data.json\`: projects, tasks, planned boxes, inbox decisions, event projects, the running timer and synced settings
- \`time/YYYY-MM.json\`: tracked time, one file per month
- \`done/YYYY.json\`: tasks finished more than 180 days ago

Every record has \`id\` and \`updatedAt\` (epoch milliseconds). The newest \`updatedAt\` wins. Delete with \`"deleted": true\`, never by removing.
See AGENTS.md in this folder for the safe editing script.
`;
// Tasks finished more than this long ago move to done/YYYY.json, so data.json stays small.
export const ARCHIVE_DAYS = 180;

export function toFiles(s: State, nowTs: number = Date.now()): Record<string, string> {
  const cut = nowTs - ARCHIVE_DAYS * 86400000;
  const live: Record<Id, Task> = {}, old: Record<string, Record<Id, Task>> = {};
  for (const t of Object.values(s.tasks)) {
    if (t.done && t.done < cut) (old[String(new Date(t.done).getFullYear())] ??= {})[t.id] = t;
    else live[t.id] = t;
  }
  const files: Record<string, string> = {
    'data.json': canon({ v: 1, projects: s.projects, tasks: live, boxes: s.boxes, triage: s.triage, evmeta: s.evmeta, running: s.running, prefs: s.prefs }),
  };
  for (const [y, tasks] of Object.entries(old)) files[`done/${y}.json`] = canon({ v: 1, tasks });
  const byMonth: Record<string, Record<Id, Entry>> = {};
  for (const e of Object.values(s.entries)) (byMonth[monthOf(e.start)] ??= {})[e.id] = e;
  for (const [m, entries] of Object.entries(byMonth)) files[`time/${m}.json`] = canon({ v: 1, entries });
  return files;
}
// Data from the repo or an import file is untrusted and may come from an agent or a hand edit. Records are repaired rather than dropped
// (dropping one would delete it from the repo on the next sync); unknown fields are kept; only entries that are not objects at all are skipped.
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const optNum = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const optStr = (v: unknown) => (typeof v === 'string' ? v : undefined);
const optDate = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
// Older data stored the repeat as a word.
const cleanRepeat = (v: unknown): Repeat | undefined => {
  if (typeof v === 'string') return ({ day: { every: 1, unit: 'day' }, weekday: { every: 1, unit: 'day' }, week: { every: 1, unit: 'week' }, month: { every: 1, unit: 'month' }, year: { every: 1, unit: 'year' } } as Record<string, Repeat>)[v];
  if (isObj(v) && REPEAT_UNITS.includes(v.unit as RepeatUnit) && typeof v.every === 'number' && Number.isInteger(v.every) && v.every >= 1 && v.every <= 999) return { every: v.every, unit: v.unit as RepeatUnit };
  return undefined;
};
const FIX: { [K in Coll]: (r: Record<string, unknown>) => Omit<Colls[K], keyof Rec> } = {
  projects: (r) => ({ name: str(r.name, 'Project'), color: COLORS.includes(r.color as Color) ? (r.color as Color) : 'base' }),
  tasks: (r) => ({
    title: str(r.title, '(untitled)'), notes: optStr(r.notes), prio: ([0, 1, 2, 3].includes(r.prio as number) ? r.prio : 0) as Prio, due: optDate(r.due), project: optStr(r.project),
    est: optNum(r.est), today: optDate(r.today), done: optNum(r.done), parent: optStr(r.parent), order: optNum(r.order), created: optNum(r.created), repeat: cleanRepeat(r.repeat),
    source: isObj(r.source) && (r.source.kind === 'mail' || r.source.kind === 'github') ? { kind: r.source.kind, ref: str(r.source.ref), url: optStr(r.source.url) } : undefined,
  }),
  boxes: (r) => ({ task: str(r.task), start: num(r.start), end: num(r.end), gcal: isObj(r.gcal) ? { cal: str(r.gcal.cal), id: str(r.gcal.id) } : undefined, local: r.local === true ? true : undefined }),
  entries: (r) => ({ start: num(r.start), end: num(r.end), desc: str(r.desc), task: optStr(r.task), project: optStr(r.project) }),
  triage: (r) => ({ decision: (['todo', 'read', 'drop', 'snooze'].includes(r.decision as string) ? r.decision : 'read') as Triage['decision'], until: optNum(r.until), task: optStr(r.task), subject: undefined, from: undefined } as never),
  evmeta: (r) => ({ project: optStr(r.project) }),
};
const cleanPrefs = (v: Record<string, unknown>): Prefs => {
  const o: Prefs = {};
  if (v.team === 'mouse' || v.team === 'fox') o.team = v.team;
  if (typeof v.dayStart === 'number' && v.dayStart >= 0 && v.dayStart <= 23) o.dayStart = Math.floor(v.dayStart);
  if (typeof v.dayEnd === 'number' && v.dayEnd >= 1 && v.dayEnd <= 24) o.dayEnd = Math.floor(v.dayEnd);
  if (typeof v.mirror === 'boolean') o.mirror = v.mirror;
  if (typeof v.mirrorCal === 'string') o.mirrorCal = v.mirrorCal.slice(0, 200);
  if (Array.isArray(v.cals)) o.cals = v.cals.filter((x): x is string => typeof x === 'string').slice(0, 50);
  return o;
};
export function sanitizeState(j: unknown): State {
  const out = emptyState();
  if (!isObj(j)) return out;
  for (const c of Object.keys(FIX) as Coll[]) {
    const src = j[c];
    if (!isObj(src)) continue;
    const dst = out[c] as Record<Id, Rec>;
    for (const [id, r] of Object.entries(src)) {
      if (!isObj(r)) continue;
      dst[id] = Object.fromEntries(Object.entries({ ...r, ...(FIX[c](r) as object), id, updatedAt: num(r.updatedAt), deleted: r.deleted === true ? true : undefined }).filter(([, x]) => x !== undefined)) as unknown as Rec;
    }
  }
  const pf = isObj(j.prefs) ? j.prefs : null;
  const pv = pf && isObj(pf.value) ? pf.value : null;
  out.prefs = { updatedAt: num(pf?.updatedAt), value: pv ? cleanPrefs(pv) : null };
  const run = isObj(j.running) ? j.running : null;
  const v = run && isObj(run.value) ? run.value : null;
  out.running = { updatedAt: num(run?.updatedAt), value: v ? { start: num(v.start, Date.now()), desc: str(v.desc), task: optStr(v.task), project: optStr(v.project) } : null };
  return out;
}
export function fromFiles(files: Record<string, string>): State {
  let s = emptyState();
  for (const [path, text] of Object.entries(files)) {
    if (!isDataPath(path)) continue;
    let j: unknown;
    try { j = JSON.parse(text); } catch { throw new Error(`planhd/${path} in the repo is not valid JSON. Fix or restore it (git history has the last good copy); nothing was changed.`); }
    s = mergeState(s, sanitizeState(j));
  }
  return s;
}

// One file as the merge of both sides (the shape the starter's tools expect). PlanHD's own sync merges whole states, see syncCore.ts.
export function mergeFile(path: string, _base: string | undefined, local: string | undefined, remote: string | undefined): string | null {
  if (local === undefined || !isDataPath(path)) return remote ?? local ?? null;
  if (remote === undefined) return local;
  return toFiles(mergeState(fromFiles({ [path]: local }), fromFiles({ [path]: remote })))[path] ?? local;
}

// Triage decisions only matter while the item could still show up. Read and dropped mail is already out of the Gmail inbox, so those records
// (ids starting `m:`) go at once; other read or dropped items after 90 days, so the file stays small.
export function pruneTriage(s: State, nowTs: number, days = 90): State {
  const cut = nowTs - days * 86400000;
  const keep = Object.fromEntries(Object.entries(s.triage).filter(([, r]) => !((r.decision === 'read' || r.decision === 'drop') && (r.updatedAt < cut || r.id.startsWith('m:')))));
  return Object.keys(keep).length === Object.keys(s.triage).length ? s : { ...s, triage: keep };
}

// Only https links are opened from data that came from a repo or an API.
export const safeUrl = (u: string | undefined): string | undefined => (u && /^https:\/\//i.test(u) ? u : undefined);

// ---- tasks ----
export const isLive = <T extends Rec>(r: T) => !r.deleted;
export const liveList = <T extends Rec>(m: Record<Id, T>) => Object.values(m).filter(isLive);
// Manual order first (set by dragging); after that by due date, then by when it was made (oldest first), then by title.
export const cmpTask = (a: Task, b: Task) => {
  if (a.order !== undefined || b.order !== undefined) {
    if (a.order === undefined) return 1;
    if (b.order === undefined) return -1;
    if (a.order !== b.order) return a.order - b.order;
  }
  return (a.due ?? '9999').localeCompare(b.due ?? '9999') || (a.created ?? a.updatedAt) - (b.created ?? b.updatedAt) || a.title.localeCompare(b.title);
};

export interface Group { prio: Prio; tasks: Task[] }
export function groupTasks(tasks: Task[]): Group[] {
  return ([3, 2, 1, 0] as Prio[]).map((prio) => ({ prio, tasks: tasks.filter((t) => t.prio === prio).sort(cmpTask) })).filter((g) => g.tasks.length);
}
export const subtasks = (s: State, id: Id) => liveList(s.tasks).filter((t) => t.parent === id).sort(cmpTask);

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
