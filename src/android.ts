import { addDays, dateKey, keyToDate, liveList, type Id, type State } from './model';

// Link to the Android home-screen widget (see src-tauri/android-extra). Only exists inside the Android app; everywhere else
// `window.PlanHDBridge` is undefined and nothing here does anything.
interface Bridge { postMessage(m: string): void; onmessage: ((e: { data: string }) => void) | null }
const bridge = () => (window as unknown as { PlanHDBridge?: Bridge }).PlanHDBridge;
export const hasWidget = () => !!bridge();

export type WidgetAction =
  | { t: 'start'; id: Id; ts: number } | { t: 'stop'; ts: number } | { t: 'done'; id: Id; ts: number }
  | { t: 'add'; title: string; ts: number } | { t: 'track'; title: string; ts: number };

const dueLabel = (k: string, today: string) =>
  k === today ? 'Today' : k === addDays(today, 1) ? 'Tomorrow' : k === addDays(today, -1) ? 'Yesterday'
    : keyToDate(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

// Today's open tasks (flagged for today or due by today), highest priority first, and the running timer.
export function snapshot(s: State, nowTs: number) {
  const today = dateKey(nowTs);
  const projects = s.projects;
  const proj = (id?: Id) => (id && projects[id] && !projects[id]!.deleted ? projects[id]! : undefined);
  const tasks = liveList(s.tasks)
    .filter((t) => !t.done && !t.parent && ((t.today && t.today <= today) || (t.due && t.due <= today)))
    .sort((a, b) => b.prio - a.prio || (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.title.localeCompare(b.title))
    .slice(0, 40)
    .map((t) => ({
      id: t.id, title: t.title, prio: t.prio, pc: proj(t.project)?.color ?? 'base', over: !!t.due && t.due < today,
      meta: [proj(t.project)?.name, t.due ? dueLabel(t.due, today) : ''].filter(Boolean).join(' · '),
    }));
  const r = s.running.value;
  return {
    v: 1, date: keyToDate(today).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }), tasks,
    running: r ? { desc: r.desc || (r.task ? s.tasks[r.task]?.title : '') || '', start: r.start, color: proj(r.project)?.color ?? 'blue' } : null,
  };
}

export function publish(s: State, nowTs: number) {
  bridge()?.postMessage(JSON.stringify({ t: 'snapshot', data: snapshot(s, nowTs) }));
}

// Asks for the actions taken on the widget since the app last looked; the answer arrives once, in order of time.
export function pull(onActions: (a: WidgetAction[]) => void) {
  const b = bridge();
  if (!b) return;
  b.onmessage = (e) => {
    try {
      const list = JSON.parse(e.data) as WidgetAction[];
      if (Array.isArray(list) && list.length) onActions(list.filter((a) => a && typeof a.ts === 'number').sort((x, y) => x.ts - y.ts));
    } catch { /* not for us */ }
  };
  b.postMessage(JSON.stringify({ t: 'pull' }));
}
