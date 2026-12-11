import { useRef, useState } from 'react';
import { useStore } from '../store';
import { PRIO_LABEL, addDays, dateKey, durShort, groupTasks, keyToDate, liveList, safeUrl, subtasks, type Task } from '../model';
import { Ic } from '../icons';
import { Mascot } from '../brand/mascot';
import { TaskForm } from './TaskForm';
import { IconBtn, PRIO_COLOR, ProjChip, Tip, cvar, useUi, go } from '../ui';

export const fmtDue = (k: string, today: string) => {
  if (k === today) return 'Today';
  if (k === addDays(today, 1)) return 'Tomorrow';
  if (k === addDays(today, -1)) return 'Yesterday';
  return keyToDate(k).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
};

interface RowProps {
  t: Task; today: string; sub?: boolean; canIndent?: boolean; open: boolean; onToggle(): void;
  dropOn: string | null; setDropOn(id: string | null): void; onMove(id: string, dx: number, target: string | null): void;
}

function Row({ t, today, sub, canIndent, open, onToggle, dropOn, setDropOn, onMove }: RowProps) {
  const { s, put, start } = useStore();
  const { setArmed, wide } = useUi();
  const [lift, setLift] = useState<{ dx: number; dy: number; intent: 'nest' | 'out' | 'target' | null } | null>(null);
  const justDragged = useRef(false);
  const kids = subtasks(s, t.id);
  const flagged = !!t.today && t.today <= today;
  const done = !!t.done;
  const plan = () => { put('tasks', { id: t.id, today: flagged ? t.today : today }); setArmed(t.id); if (!wide) go('plan'); };

  // Press and hold (touch) or just drag (mouse): sideways makes it a subtask of the task above, back again undoes it, and dropping it
  // on another task makes it that task's subtask. A plain tap still opens it.
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('.acts,.ring,a,input,textarea,select')) return;
    const el = e.currentTarget, pid = e.pointerId, x0 = e.clientX, y0 = e.clientY, touch = e.pointerType !== 'mouse';
    let active = false, dead = false, dx = 0, target: string | null = null;
    const noScroll = (ev: TouchEvent) => ev.preventDefault();
    const noSelect = (ev: Event) => ev.preventDefault();
    const finish = () => {
      clearTimeout(timer);
      el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', cancel);
      document.removeEventListener('touchmove', noScroll);
      document.removeEventListener('selectstart', noSelect); document.removeEventListener('contextmenu', noSelect);
      setLift(null); setDropOn(null);
    };
    const begin = () => {
      active = true; setLift({ dx: 0, dy: 0, intent: null }); navigator.vibrate?.(12);
      window.getSelection()?.removeAllRanges();
      document.addEventListener('selectstart', noSelect); document.addEventListener('contextmenu', noSelect);
      if (touch) document.addEventListener('touchmove', noScroll, { passive: false });
      try { el.setPointerCapture(pid); } catch { /* pointer already gone */ }
    };
    const timer = window.setTimeout(() => { if (touch) begin(); }, 350);
    function mv(ev: PointerEvent) {
      if (ev.pointerId !== pid) return;
      if (!active) {
        if (touch ? Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10 : Math.abs(ev.clientX - x0) > 8) { if (touch) { dead = true; finish(); } else begin(); }
        return;
      }
      dx = ev.clientX - x0;
      const under = document.elementsFromPoint(ev.clientX, ev.clientY).map((n) => (n as HTMLElement).closest?.('[data-task-id]')).find(Boolean) as HTMLElement | undefined;
      target = under && under.dataset.taskId !== t.id ? under.dataset.taskId ?? null : null;
      setDropOn(target);
      setLift({ dx, dy: ev.clientY - y0, intent: target ? 'target' : dx > 40 && canIndent ? 'nest' : dx < -40 && sub ? 'out' : null });
    }
    function up(ev: PointerEvent) {
      if (ev.pointerId !== pid || dead) return;
      const was = active;
      finish();
      if (!was) return;
      justDragged.current = true;
      setTimeout(() => { justDragged.current = false; }, 400);
      onMove(t.id, dx, target);
    }
    function cancel(ev: PointerEvent) { if (ev.pointerId === pid) { dead = true; finish(); } }
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', cancel);
  };

  return (
    <div className={`trow${sub ? ' sub' : ''}${dropOn === t.id ? ' dropon' : ''}`} data-task-id={t.id}>
    {lift && <div className={`slot ${lift.intent ?? ''}`} aria-hidden />}
    <div className={`task${done ? ' done' : ''}${lift !== null ? ' lifted' : ''}`} style={lift ? { transform: `translate(${lift.dx}px, ${lift.dy}px) rotate(.6deg)` } : undefined} onPointerDown={down}>
      <button className={`ring p${t.prio}${done ? ' on' : ''}`} aria-label={done ? 'Mark not done' : 'Mark done'} onClick={() => put('tasks', { id: t.id, done: done ? undefined : Date.now() })}>{done && <Ic n="check" />}</button>
      <div className="body">
        <button className="t" aria-expanded={open} onClick={() => { if (!justDragged.current) onToggle(); }}>{t.title}</button>
        <div className="meta">
          <ProjChip s={s} id={t.project} />
          {t.due && <span className={t.due < today && !done ? 'over' : ''}>{fmtDue(t.due, today)}</span>}
          {t.est ? <span>{durShort(t.est * 60000)}</span> : null}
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

export function Tasks() {
  const { s, settings, put } = useStore();
  const today = dateKey(Date.now());
  const [view, setView] = useState<'all' | 'today'>('all');
  const [showDone, setShowDone] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dropOn, setDropOn] = useState<string | null>(null);

  const all = liveList(s.tasks).filter((t) => !t.parent);
  const open = all.filter((t) => !t.done);
  const isToday = (t: Task) => (!!t.today && t.today <= today) || (!!t.due && t.due <= today);
  const shown = view === 'today' ? open.filter(isToday) : open;
  const groups = groupTasks(shown);
  // The task directly above, within the same priority group, that a sideways drag turns into the parent.
  const above: Record<string, string> = {};
  for (const g of groups) g.tasks.forEach((t, i) => { if (i > 0) above[t.id] = g.tasks[i - 1]!.id; });
  const move = (id: string, dx: number, target: string | null) => {
    const t = s.tasks[id];
    if (!t || t.deleted) return;
    const hasKids = subtasks(s, id).length > 0;
    if (target) {
      const tt = s.tasks[target];
      if (!tt || tt.deleted || hasKids) return;
      const parent = tt.parent ?? tt.id;
      if (parent !== id && parent !== t.parent) put('tasks', { id, parent });
    } else if (dx > 40 && !t.parent && !hasKids && above[id]) put('tasks', { id, parent: above[id] });
    else if (dx < -40 && t.parent) put('tasks', { id, parent: undefined });
  };
  const rowProps = { dropOn, setDropOn, onMove: move };
  const done = all.filter((t) => t.done).sort((a, b) => b.done! - a.done!).slice(0, 20);
  return (
    <div>
      <Tip id="tasks">Add tasks with the bar at the bottom. Tap a task to edit it. Press and hold, then drag it right to make it a subtask, or onto another task; drag left to undo. <b>Date icon</b>: do it today. <b>Calendar-plus</b>: place it on the day. <b>Play</b>: start tracking it.</Tip>
      <div className="seg" role="group" aria-label="Filter">
        <button aria-pressed={view === 'all'} onClick={() => setView('all')}><Ic n="tasks" size={16} />{open.length}</button>
        <button aria-pressed={view === 'today'} onClick={() => setView('today')}><Ic n="today" size={16} />{open.filter(isToday).length}</button>
      </div>
      {groups.map((g) => (
        <section key={g.prio} className="pgroup" style={{ '--pc': cvar(PRIO_COLOR[g.prio]) } as React.CSSProperties} aria-label={`${PRIO_LABEL[g.prio]} priority`}>
          <div className="ghd">{PRIO_LABEL[g.prio]}<span className="n">{g.tasks.length}</span></div>
          <div className="prows">{g.tasks.map((t) => (
            <div key={t.id}>
              <Row t={t} today={today} canIndent={!!above[t.id]} open={openId === t.id} onToggle={() => setOpenId(openId === t.id ? null : t.id)} {...rowProps} />
              {subtasks(s, t.id).map((k) => <Row key={k.id} t={k} sub today={today} open={openId === k.id} onToggle={() => setOpenId(openId === k.id ? null : k.id)} {...rowProps} />)}
            </div>
          ))}</div>
        </section>
      ))}
      {!groups.length && <div className="empty"><Mascot team={settings.team} size={84} animate /><span>{view === 'today' ? 'Nothing for today. Tap the date icon on a task, or triage your inbox.' : 'No tasks yet.'}</span></div>}
      {done.length > 0 && (
        <>
          <div className="ghd tap" role="button" tabIndex={0} aria-expanded={showDone} onClick={() => setShowDone(!showDone)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setShowDone(!showDone))}><Ic n={showDone ? 'chevd' : 'chevr'} size={16} />Completed<span className="n">{done.length}</span></div>
          {showDone && done.map((t) => <Row key={t.id} t={t} today={today} open={openId === t.id} onToggle={() => setOpenId(openId === t.id ? null : t.id)} {...rowProps} />)}
        </>
      )}
    </div>
  );
}
