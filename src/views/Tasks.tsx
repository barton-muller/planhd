import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store';
import { PRIO_LABEL, addDays, cmpTask, describeRepeat, dateKey, durShort, groupTasks, keyToDate, liveList, safeUrl, subtasks, type Id, type Task } from '../model';
import { Ic } from '../icons';
import { Mascot } from '../brand/mascot';
import { TaskForm } from './TaskForm';
import { IconBtn, PRIO_COLOR, ProjChip, Tip, cvar, useUi, go } from '../controls';
import { lsGet, lsSet } from '../storage';

export const fmtDue = (k: string, today: string) => {
  if (k === today) return 'Today';
  if (k === addDays(today, 1)) return 'Tomorrow';
  if (k === addDays(today, -1)) return 'Yesterday';
  return keyToDate(k).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
};

// What a drag would do if the pointer were released now.
export interface Probe { kind: 'nest' | 'out' | 'reorder' | null; parent?: Id; ref?: Id; before?: boolean; bad?: boolean; msg?: string }
const NONE: Probe = { kind: null };

interface RowProps {
  t: Task; kids: Task[]; today: string; sub?: boolean; open: boolean; onToggle(): void; mark?: 'before' | 'after' | 'nest' | null;
  probe(id: Id, x: number, y: number, dx: number): Probe; onProbe(p: Probe | null): void; apply(id: Id, p: Probe): void;
}

function Row({ t, kids, today, sub, open, onToggle, mark, probe, onProbe, apply }: RowProps) {
  const { s, put, start, complete } = useStore();
  const { setArmed, wide } = useUi();
  const [lift, setLift] = useState<{ dx: number; dy: number; intent: string } | null>(null);
  const justDragged = useRef(false);
  const flagged = !!t.today && t.today <= today;
  const done = !!t.done;
  const plan = () => { put('tasks', { id: t.id, today: flagged ? t.today : today }); setArmed(t.id); if (!wide) go('plan'); };

  // Press and hold (touch) or just drag (mouse). The row follows the pointer. Up and down places it among its neighbours, sideways to the
  // right nests it under the task it is over (or the one above), sideways to the left takes a subtask out again.
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('.acts,.ring,a,input,textarea,select')) return;
    const el = e.currentTarget, pid = e.pointerId, x0 = e.clientX, y0 = e.clientY, touch = e.pointerType !== 'mouse';
    let active = false, dead = false, last: Probe = NONE;
    const noScroll = (ev: TouchEvent) => ev.preventDefault();
    const noSelect = (ev: Event) => ev.preventDefault();
    const finish = () => {
      clearTimeout(timer);
      el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', cancel);
      document.removeEventListener('touchmove', noScroll);
      document.removeEventListener('selectstart', noSelect); document.removeEventListener('contextmenu', noSelect);
      setLift(null); onProbe(null);
    };
    const begin = () => {
      active = true; setLift({ dx: 0, dy: 0, intent: '' }); navigator.vibrate?.(12);
      window.getSelection()?.removeAllRanges();
      document.addEventListener('selectstart', noSelect); document.addEventListener('contextmenu', noSelect);
      if (touch) document.addEventListener('touchmove', noScroll, { passive: false });
      try { el.setPointerCapture(pid); } catch { /* pointer already gone */ }
    };
    const timer = window.setTimeout(() => { if (touch) begin(); }, 350);
    function mv(ev: PointerEvent) {
      if (ev.pointerId !== pid) return;
      if (!active) {
        if (touch ? Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10 : Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) { if (touch) { dead = true; finish(); } else begin(); }
        return;
      }
      const dx = ev.clientX - x0;
      last = probe(t.id, ev.clientX, ev.clientY, dx);
      onProbe(last);
      setLift({ dx, dy: ev.clientY - y0, intent: last.bad ? 'bad' : last.kind ?? '' });
    }
    function up(ev: PointerEvent) {
      if (ev.pointerId !== pid || dead) return;
      const was = active, p = last;
      finish();
      if (!was) return;
      justDragged.current = true;
      setTimeout(() => { justDragged.current = false; }, 400);
      apply(t.id, p);
    }
    function cancel(ev: PointerEvent) { if (ev.pointerId === pid) { dead = true; finish(); } }
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', cancel);
  };

  return (
    <div className={`trow${sub ? ' sub' : ''}${mark === 'nest' ? ' dropon' : ''}${sub && mark === 'before' ? ' m-before' : ''}${sub && mark === 'after' ? ' m-after' : ''}`} data-task-id={t.id}>
    {lift && <div className={`slot ${lift.intent}`} aria-hidden />}
    <div className={`task${done ? ' done' : ''}${lift !== null ? ' lifted' : ''}`} style={lift ? { transform: `translate(${lift.dx}px, ${lift.dy}px) rotate(.6deg)` } : undefined} onPointerDown={down}>
      <button className={`ring p${t.prio}${done ? ' on' : ''}`} aria-label={done ? 'Mark not done' : 'Mark done'} onClick={() => (done ? put('tasks', { id: t.id, done: undefined }) : complete(t.id))}>{done && <Ic n="check" />}</button>
      <div className="body">
        <button className="t" aria-expanded={open} onClick={() => { if (!justDragged.current) onToggle(); }}>{t.title}</button>
        <div className="meta">
          <ProjChip s={s} id={t.project} />
          {t.due && <span className={t.due < today && !done ? 'over' : ''}>{fmtDue(t.due, today)}</span>}
          {t.est ? <span>{durShort(t.est * 60000)}</span> : null}
          {t.repeat && <span title={describeRepeat(t.repeat)}><Ic n="refresh" size={13} /></span>}
          {t.notes?.trim() && <span title="Has notes"><Ic n="edit" size={13} /></span>}
          {kids.length > 0 && <span>{kids.filter((k) => k.done).length}/{kids.length}</span>}
          {safeUrl(t.source?.url) && <a href={safeUrl(t.source?.url)} target="_blank" rel="noreferrer" aria-label={`Open source ${t.source?.kind}`}><Ic n={t.source?.kind === 'mail' ? 'mail' : 'pr'} size={14} /></a>}
        </div>
      </div>
      <div className="acts">
        <IconBtn n="today" label={flagged ? 'Remove from today' : 'Do today'} on={flagged} onClick={() => put('tasks', { id: t.id, today: flagged ? undefined : today })} />
        {!done && <IconBtn n="calplus" label="Place on the day" onClick={plan} />}
        {!done && <IconBtn n="play" size={18} label={`Start timer on ${t.title}`} className="rec-i" onClick={() => start({ task: t.id, project: t.project, desc: t.title })} />}
      </div>
    </div>
    {open && <TaskForm t={t} />}
    </div>
  );
}

const CAP = 120;   // rows drawn per priority group until "Show all"
type DateFilter = 'all' | 'today' | 'overdue' | 'week' | 'nodate';
interface Filter { date: DateFilter; prios: number[]; projs: string[] }
const DATES: [DateFilter, string][] = [['all', 'All'], ['today', 'Today'], ['overdue', 'Overdue'], ['week', 'Next 7 days'], ['nodate', 'No date']];
const loadFilter = (): Filter => {
  try { const f = JSON.parse(lsGet('taskfilter') ?? '{}') as Partial<Filter>; return { date: DATES.some(([k]) => k === f.date) ? f.date! : 'all', prios: Array.isArray(f.prios) ? f.prios.filter((x) => [0, 1, 2, 3].includes(x)) : [], projs: Array.isArray(f.projs) ? f.projs.filter((x) => typeof x === 'string') : [] }; }
  catch { return { date: 'all', prios: [], projs: [] }; }
};

export function Tasks() {
  const { s, settings, put } = useStore();
  const today = dateKey(Date.now());
  const [filter, setFilter] = useState(loadFilter);
  const [showDone, setShowDone] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [live, setLive] = useState<Probe | null>(null);
  const [note, setNote] = useState('');
  const [all_, setAll] = useState<number[]>([]);
  useEffect(() => { lsSet('taskfilter', JSON.stringify(filter)); }, [filter]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 3500); return () => clearTimeout(t); }, [note]);

  // Subtasks by parent, worked out once per change (a list of thousands of tasks must not search for them row by row).
  const kidsOf = useMemo(() => {
    const m: Record<string, Task[]> = {};
    for (const k of liveList(s.tasks)) if (k.parent) (m[k.parent] ??= []).push(k);
    for (const l of Object.values(m)) l.sort(cmpTask);
    return m;
  }, [s.tasks]);
  const none: Task[] = [];
  const all = liveList(s.tasks).filter((t) => !t.parent);
  const open = all.filter((t) => !t.done);
  const week = addDays(today, 7);
  const by: Record<DateFilter, (t: Task) => boolean> = {
    all: () => true,
    today: (t) => (!!t.today && t.today <= today) || (!!t.due && t.due <= today),
    overdue: (t) => !!t.due && t.due < today,
    week: (t) => !!t.due && t.due >= today && t.due <= week,
    nodate: (t) => !t.due,
  };
  const matches = (t: Task) => (!filter.prios.length || filter.prios.includes(t.prio)) && (!filter.projs.length || (!!t.project && filter.projs.includes(t.project)));
  const base = open.filter(matches);
  const shown = base.filter(by[filter.date]);
  const groups = groupTasks(shown);
  const projects = liveList(s.projects).sort((a, b) => a.name.localeCompare(b.name));
  const filtered = filter.date !== 'all' || filter.prios.length > 0 || filter.projs.length > 0;
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  // Where a drag would land, from the pointer position and how far it has moved sideways.
  const probe = (id: Id, x: number, y: number, dx: number): Probe => {
    const t = s.tasks[id];
    if (!t) return NONE;
    const hasKids = subtasks(s, id).length > 0;
    const el = document.elementsFromPoint(x, y).map((n) => (n as HTMLElement).closest?.('[data-task-id]') as HTMLElement | null).find((e) => e && e.dataset.taskId !== id);
    const u = el ? s.tasks[el.dataset.taskId!] : undefined;
    const topOf = (x2: Task) => (x2.parent ? s.tasks[x2.parent] : x2);
    const group = groups.find((g) => g.prio === t.prio)?.tasks ?? [];
    if (dx > 40) {
      if (hasKids) return { kind: null, bad: true, msg: 'A task with subtasks can’t become a subtask. Nesting goes one level deep.' };
      const parent = u ? topOf(u) : t.parent ? undefined : group[group.findIndex((g) => g.id === id) - 1];
      if (!parent || parent.id === id) return { kind: null, bad: true, msg: 'Nothing above to nest it under. Drag it onto another task.' };
      if (parent.id === t.parent) return NONE;
      return { kind: 'nest', parent: parent.id };
    }
    if (!u) return dx < -40 && t.parent ? { kind: 'out' } : NONE;
    const before = y < el!.getBoundingClientRect().top + el!.getBoundingClientRect().height / 2;
    if (t.parent) {
      if (dx < -40) { const top = topOf(u); return { kind: 'out', ref: top && top.prio === t.prio && !top.parent ? top.id : undefined, before: !u.parent ? before : false }; }
      if (u.parent === t.parent) return { kind: 'reorder', ref: u.id, before };
      return { kind: null, bad: true, msg: 'Drag it left to take it out of its task first.' };
    }
    const top = topOf(u)!;
    if (top.id === id) return NONE;
    if (top.prio !== t.prio) return { kind: null, bad: true, msg: 'Tasks stay in their priority group. Change the priority to move it to another.' };
    return { kind: 'reorder', ref: top.id, before: u.parent ? false : before };
  };

  // Put a task between its neighbours. A single new number between the two next to it, or a fresh numbering of the whole list the first time.
  const place = (id: Id, list: Task[], ref: Id, before: boolean) => {
    const i = list.findIndex((x) => x.id === ref);
    if (i < 0) return;
    const idx = i + (before ? 0 : 1), prev = list[idx - 1], next = list[idx];
    if (list.every((x) => x.order !== undefined) && (prev || next)) {
      if (!(prev && next) || Math.abs(next.order! - prev.order!) > 1e-6) {
        put('tasks', { id, order: prev && next ? (prev.order! + next.order!) / 2 : prev ? prev.order! + 1000 : next!.order! - 1000 });
        return;
      }
    }
    [...list.slice(0, idx), s.tasks[id]!, ...list.slice(idx)].forEach((x, k) => { if (x.order !== (k + 1) * 1000) put('tasks', { id: x.id, order: (k + 1) * 1000 }); });
  };
  const apply = (id: Id, p: Probe) => {
    const t = s.tasks[id];
    if (!t) return;
    if (p.bad) { setNote(p.msg ?? ''); return; }
    if (p.kind === 'nest' && p.parent) {
      const sibs = subtasks(s, p.parent);
      put('tasks', { id, parent: p.parent, ...(sibs.length && sibs.some((k) => k.order !== undefined) ? { order: Math.max(0, ...sibs.map((k) => k.order ?? 0)) + 1000 } : {}) });
    } else if (p.kind === 'out') {
      put('tasks', { id, parent: undefined, order: undefined });
      if (p.ref) place(id, (groups.find((g) => g.prio === t.prio)?.tasks ?? []).filter((x) => x.id !== id), p.ref, !!p.before);
    } else if (p.kind === 'reorder' && p.ref) {
      const list = t.parent ? subtasks(s, t.parent) : groups.find((g) => g.prio === t.prio)?.tasks ?? [];
      place(id, list.filter((x) => x.id !== id), p.ref, !!p.before);
    }
  };
  const markOf = (id: Id): 'before' | 'after' | 'nest' | null => (!live ? null : live.kind === 'nest' && live.parent === id ? 'nest' : live.kind === 'reorder' || live.kind === 'out' ? (live.ref === id ? (live.before ? 'before' : 'after') : null) : null);
  const rowProps = { probe, onProbe: setLive, apply };
  const done = all.filter((t) => t.done).sort((a, b) => b.done! - a.done!).slice(0, 20);
  const msg = live?.bad ? live.msg : note;

  return (
    <div className="tpage">
      <Tip id="tasks">Add tasks with the bar at the bottom. Tap a task to edit it. Press and hold a task, then drag it up or down to reorder, right to make it a subtask, left to take it out again.</Tip>
      <div className="pills" role="group" aria-label="When">
        {DATES.map(([k, label]) => (
          <button key={k} className="pill" aria-pressed={filter.date === k} onClick={() => setFilter({ ...filter, date: k })}>{label}<span className="n">{base.filter(by[k]).length}</span></button>
        ))}
      </div>
      <div className="pills" role="group" aria-label="Priority and project">
        {([3, 2, 1, 0] as const).map((p) => (
          <button key={p} className="pill" style={{ '--pc': cvar(PRIO_COLOR[p]) } as React.CSSProperties} aria-pressed={filter.prios.includes(p)} onClick={() => setFilter({ ...filter, prios: toggle(filter.prios, p) })}><Ic n="flag" size={13} />{PRIO_LABEL[p]}</button>
        ))}
        {projects.map((p) => (
          <button key={p.id} className="pill" style={{ '--pc': cvar(p.color) } as React.CSSProperties} aria-pressed={filter.projs.includes(p.id)} onClick={() => setFilter({ ...filter, projs: toggle(filter.projs, p.id) })}><span className="dot" style={{ background: cvar(p.color) }} />{p.name}</button>
        ))}
        {filtered && <button className="pill clear" onClick={() => setFilter({ date: 'all', prios: [], projs: [] })}><Ic n="x" size={13} />Clear</button>}
      </div>
      {msg && <p className="tnote" role="status">{msg}</p>}
      {groups.map((g) => (
        <section key={g.prio} className="pgroup" style={{ '--pc': cvar(PRIO_COLOR[g.prio]) } as React.CSSProperties} aria-label={`${PRIO_LABEL[g.prio]} priority`}>
          <div className="ghd">{PRIO_LABEL[g.prio]}<span className="n">{g.tasks.length}</span></div>
          <div className="prows">{(all_.includes(g.prio) ? g.tasks : g.tasks.slice(0, CAP)).map((t) => {
            const m = markOf(t.id);
            return (
              <div key={t.id} className={`tgrp${m === 'before' ? ' m-before' : m === 'after' ? ' m-after' : ''}`}>
                <Row t={t} kids={kidsOf[t.id] ?? none} today={today} mark={m === 'nest' ? 'nest' : null} open={openId === t.id} onToggle={() => setOpenId(openId === t.id ? null : t.id)} {...rowProps} />
                {(kidsOf[t.id] ?? none).map((k) => <Row key={k.id} t={k} kids={none} sub today={today} mark={markOf(k.id)} open={openId === k.id} onToggle={() => setOpenId(openId === k.id ? null : k.id)} {...rowProps} />)}
              </div>
            );
          })}{g.tasks.length > CAP && !all_.includes(g.prio) && <m-button variant="outlined" class="showall" onClick={() => setAll([...all_, g.prio])}>Show all {g.tasks.length}</m-button>}</div>
        </section>
      ))}
      {!groups.length && <div className="empty"><Mascot team={settings.team} size={84} animate /><span>{filtered ? 'Nothing matches these filters.' : 'No tasks yet.'}</span></div>}
      {done.length > 0 && (
        <>
          <div className="ghd tap" role="button" tabIndex={0} aria-expanded={showDone} onClick={() => setShowDone(!showDone)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setShowDone(!showDone))}><Ic n={showDone ? 'chevd' : 'chevr'} size={16} />Completed<span className="n">{done.length}</span></div>
          {showDone && done.map((t) => <Row key={t.id} t={t} kids={kidsOf[t.id] ?? none} today={today} open={openId === t.id} onToggle={() => setOpenId(openId === t.id ? null : t.id)} {...rowProps} />)}
        </>
      )}
    </div>
  );
}
