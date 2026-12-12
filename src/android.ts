import { addDays, dateKey, dayEnd, dayStart, keyToDate, liveList, type Id, type State } from './model';

// Link to the Android home-screen widget (see src-tauri/android-extra). Only exists inside the Android app; everywhere else
// `window.PlanHDBridge` is undefined and nothing here does anything.
interface Bridge { postMessage(m: string): void; onmessage: ((e: { data: string }) => void) | null }
const bridge = () => (window as unknown as { PlanHDBridge?: Bridge }).PlanHDBridge;
export const hasWidget = () => !!bridge();

export interface NotifStatus { granted: boolean; enabled: boolean; sdk: number }
export type WidgetAction =
  | { t: 'start'; id: Id; ts: number } | { t: 'stop'; ts: number } | { t: 'done'; id: Id; ts: number }
  | { t: 'add'; title: string; ts: number; prio?: number; project?: Id; due?: string; est?: number; today?: boolean }
  | { t: 'track'; title: string; ts: number; project?: Id } | { t: 'route'; route: string; ts: number };

const dueLabel = (k: string, today: string) =>
  k === today ? 'Today' : k === addDays(today, 1) ? 'Tomorrow' : k === addDays(today, -1) ? 'Yesterday'
    : keyToDate(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

// Today's calendar events in milliseconds, set by whoever has fetched them (null until known).
let calMs: number | null = null;
export const setCalendarMs = (ms: number | null) => { calMs = ms; };

const overlap = (a: number, b: number, from: number, to: number) => Math.max(0, Math.min(b, to) - Math.max(a, from));

// Open tasks, highest priority first and by date within a priority (the widget draws the priority headings), the hours for today
// (calendar, planned, tracked) and the running timer.
export function snapshot(s: State, nowTs: number) {
  const today = dateKey(nowTs);
  const from = dayStart(today), to = dayEnd(today);
  const projects = s.projects;
  const proj = (id?: Id) => (id && projects[id] && !projects[id]!.deleted ? projects[id]! : undefined);
  const tasks = liveList(s.tasks)
    .filter((t) => !t.done && !t.parent)
    .sort((a, b) => b.prio - a.prio || (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.title.localeCompare(b.title))
    .slice(0, 60)
    .map((t) => ({
      id: t.id, title: t.title, prio: t.prio, pc: proj(t.project)?.color ?? 'base', over: !!t.due && t.due < today,
      meta: [proj(t.project)?.name, t.due ? dueLabel(t.due, today) : ''].filter(Boolean).join(' · '),
    }));
  const r = s.running.value;
  const plan = liveList(s.boxes).reduce((n, b) => n + overlap(b.start, b.end, from, to), 0);
  const trk = liveList(s.entries).reduce((n, e) => n + overlap(e.start, e.end, from, to), 0) + (r ? overlap(r.start, nowTs, from, to) : 0);
  return {
    v: 1, tasks, tot: { cal: calMs ?? -1, plan, trk },
    projects: liveList(projects).sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ id: p.id, name: p.name, color: p.color })),
    running: r ? { desc: r.desc || (r.task ? s.tasks[r.task]?.title : '') || '', start: r.start, color: proj(r.project)?.color ?? 'blue', task: r.task ?? '' } : null,
  };
}

export function publish(s: State, nowTs: number) {
  bridge()?.postMessage(JSON.stringify({ t: 'snapshot', data: snapshot(s, nowTs) }));
}

// One handler for everything the app sends back: the widget actions (a list) and Google answers (an object).
let onActions: ((a: WidgetAction[]) => void) | null = null;
let pendingNotif: ((s: NotifStatus) => void) | null = null;
let pendingInfo: ((s: string) => void) | null = null;
let pendingGoogle: { ok(t: string): void; fail(e: Error): void } | null = null;
function listen() {
  const b = bridge();
  if (!b || b.onmessage) return;
  b.onmessage = (e) => {
    try {
      const m = JSON.parse(e.data) as unknown;
      if (Array.isArray(m)) {
        const list = (m as WidgetAction[]).filter((a) => a && typeof a.ts === 'number').sort((x, y) => x.ts - y.ts);
        if (list.length) onActions?.(list);
      } else if (m && typeof m === 'object' && (m as { t?: string }).t === 'notif') {
        const n = m as { granted?: boolean; enabled?: boolean; sdk?: number };
        pendingNotif?.({ granted: !!n.granted, enabled: !!n.enabled, sdk: n.sdk ?? 0 });
        pendingNotif = null;
      } else if (m && typeof m === 'object' && (m as { t?: string }).t === 'info') {
        pendingInfo?.(String((m as { shell?: string }).shell ?? ''));
        pendingInfo = null;
      } else if (m && typeof m === 'object' && (m as { t?: string }).t === 'google') {
        const g = m as { token?: string | null; error?: string | null };
        const p = pendingGoogle; pendingGoogle = null;
        if (g.token) p?.ok(g.token);
        else p?.fail(new Error(g.error === 'needs_sign_in' ? 'Google needs you to sign in again (tap Sign in with Google in Settings).' : g.error || 'Google sign-in failed.'));
      }
    } catch { /* not for us */ }
  };
}

// Asks for the actions taken on the widget since the app last looked; the answer arrives once, in order of time.
export function pull(cb: (a: WidgetAction[]) => void) {
  const b = bridge();
  if (!b) return;
  onActions = cb;
  listen();
  b.postMessage(JSON.stringify({ t: 'pull' }));
}

// A Google access token from the accounts on the phone. Silent when the app was allowed before; `interactive` may show the consent screen.
export function nativeGoogleToken(scopes: string[], interactive: boolean): Promise<string> {
  const b = bridge();
  if (!b) return Promise.reject(new Error('Not in the Android app.'));
  listen();
  return new Promise((ok, fail) => {
    pendingGoogle = { ok, fail };
    b.postMessage(JSON.stringify({ t: 'google', scopes, interactive }));
    setTimeout(() => { if (pendingGoogle?.ok === ok) { pendingGoogle = null; fail(new Error('Google sign-in timed out.')); } }, 180_000);
  });
}

// The build of the native shell around the page (the commit it was built from), or null in a plain browser. It can differ from the
// page's own build, because the page updates by itself while the shell only changes when a new app is installed.
export async function shellBuild(): Promise<string | null> {
  const b = bridge();
  if (b) {
    listen();
    return new Promise<string>((ok) => {
      pendingInfo = ok;
      b.postMessage(JSON.stringify({ t: 'info' }));
      setTimeout(() => { if (pendingInfo === ok) { pendingInfo = null; ok(''); } }, 3000);
    }).then((v) => v || null);
  }
  const invoke = (window as unknown as { __TAURI_INTERNALS__?: { invoke?: (c: string) => Promise<string> } }).__TAURI_INTERNALS__?.invoke;
  if (!invoke) return null;
  try { return await invoke('shell_build'); } catch { return null; }
}

// Whether the Android app may show notifications (the running-timer notification is one). Null outside the Android app.
export function notificationStatus(): Promise<NotifStatus | null> {
  const b = bridge();
  if (!b) return Promise.resolve(null);
  listen();
  return new Promise((ok) => {
    pendingNotif = ok;
    b.postMessage(JSON.stringify({ t: 'notif' }));
    setTimeout(() => { if (pendingNotif === ok) { pendingNotif = null; ok(null as unknown as NotifStatus); } }, 3000);
  });
}
export const askNotifications = () => bridge()?.postMessage(JSON.stringify({ t: 'notif-ask' }));
