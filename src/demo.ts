import { addDays, dateKey, dayStart, emptyState, withTime, type Prio, type State } from './model';

// Sample data for /#/demo. Never saved or synced.
export function demoState(nowTs: number): State {
  const s = emptyState();
  const today = dateKey(nowTs);
  const P = (id: string, name: string, color: State['projects'][string]['color']) => (s.projects[id] = { id, name, color, updatedAt: 1 });
  P('p_launch', 'Launch', 'blue'); P('p_site', 'Website', 'green'); P('p_api', 'Backend', 'orange'); P('p_admin', 'Admin', 'base'); P('p_home', 'Home', 'purple');
  const T = (id: string, title: string, prio: Prio, extra: Partial<State['tasks'][string]> = {}) => (s.tasks[id] = { id, title, prio, updatedAt: 1, ...extra });
  T('t1', 'Reply to Maya about pricing', 3, { project: 'p_launch', due: addDays(today, 1), today, est: 45, source: { kind: 'mail', ref: 'demo', url: 'https://mail.google.com' } });
  T('t2', 'Review pull request #42', 2, { project: 'p_api', due: addDays(today, 2), today, est: 45 });
  T('t3', 'Launch post draft', 2, { project: 'p_launch', due: addDays(today, 5), today, est: 90 });
  T('t3a', 'Collect screenshots', 0, { parent: 't3', done: 1 });
  T('t3b', 'Write the intro', 0, { parent: 't3' });
  T('t4', 'Order printer paper', 1, { project: 'p_admin', today });
  T('t5', 'Rework the checkout page', 3, { project: 'p_site', due: addDays(today, 9), est: 180 });
  T('t6', 'Submit expense report', 1, { project: 'p_admin', due: addDays(today, -1) });
  T('t7', 'Read: onboarding research', 0, { project: 'p_launch', est: 30 });
  T('t8', 'Book flights for the offsite', 0, { project: 'p_admin', due: addDays(today, 20) });
  T('t10', 'Send the invoice to Acme', 1, { project: 'p_admin', done: nowTs - 3600e3 });
  T('t9', 'Renew the passport', 1, { project: 'p_home', due: addDays(today, 14) });
  const B = (id: string, task: string, a: string, b: string) => (s.boxes[id] = { id, task, start: withTime(today, a), end: withTime(today, b), updatedAt: 1 });
  B('b1', 't2', '11:00', '11:45'); B('b2', 't3', '14:15', '15:30'); B('b3', 't4', '11:45', '12:00'); B('b4', 't5', '16:45', '17:45');
  // 25 days of tracked time, deterministic
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ps = ['p_launch', 'p_launch', 'p_site', 'p_api', 'p_admin', 'p_home'];
  for (let i = 25; i >= 1; i--) {
    const d = addDays(today, -i);
    const wd = new Date(dayStart(d)).getDay();
    if (wd === 0 || (wd === 6 && rnd() < 0.7)) continue;
    let t = 9 * 60 + Math.floor(rnd() * 60);
    for (let k = 0; k < 2 + Math.floor(rnd() * 3); k++) {
      const len = 40 + Math.floor(rnd() * 110);
      const id = `e_${d}_${k}`;
      s.entries[id] = { id, updatedAt: 1, start: dayStart(d) + t * 60000, end: dayStart(d) + (t + len) * 60000, desc: '', project: ps[Math.floor(rnd() * ps.length)] };
      t += len + 15 + Math.floor(rnd() * 45);
    }
  }
  const e = (id: string, a: string, b: string, project: string, desc: string, task?: string) =>
    (s.entries[id] = { id, updatedAt: 1, start: withTime(today, a), end: withTime(today, b), desc, project, task });
  e('e_t1', '09:00', '10:30', 'p_launch', 'Launch post draft', 't3'); e('e_t2', '10:30', '10:55', 'p_admin', 'Email triage'); e('e_t3', '08:30', '08:50', 'p_api', 'Stand-up notes');
  s.running = { updatedAt: 2, value: { start: nowTs - 18 * 60000, desc: 'Review pull request #42', task: 't2', project: 'p_api' } };
  return s;
}
