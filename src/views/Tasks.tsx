import { useState } from 'react';
import { useStore } from '../store';
import { PRIO_LABEL, addDays, dateKey, durShort, groupTasks, keyToDate, liveList, safeUrl, subtasks, type Prio, type Task } from '../model';
import { Ic } from '../icons';
import { Mascot } from '../brand/mascot';
import { Est, TaskForm } from './TaskForm';
import { DatePick, IconBtn, PRIO_COLOR, PrioPick, ProjChip, ProjectPick, Tip, cvar, useUi, go } from '../ui';

export const fmtDue = (k: string, today: string) => {
  if (k === today) return 'Today';
  if (k === addDays(today, 1)) return 'Tomorrow';
  if (k === addDays(today, -1)) return 'Yesterday';
  return keyToDate(k).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
};

function Row({ t, today }: { t: Task; today: string }) {
  const { s, put, start } = useStore();
  const { setArmed, wide } = useUi();
  const [open, setOpen] = useState(false);
  const kids = subtasks(s, t.id);
  const flagged = !!t.today && t.today <= today;
  const done = !!t.done;
  const plan = () => { put('tasks', { id: t.id, today: flagged ? t.today : today }); setArmed(t.id); if (!wide) go('plan'); };
  return (
    <div className="trow">
    <div className={`task${done ? ' done' : ''}`}>
      <button className={`ring p${t.prio}${done ? ' on' : ''}`} aria-label={done ? 'Mark not done' : 'Mark done'} onClick={() => put('tasks', { id: t.id, done: done ? undefined : Date.now() })}>{done && <Ic n="check" />}</button>
      <div className="body">
        <button className="t" aria-expanded={open} onClick={() => setOpen(!open)}>{t.title}</button>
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
  const { s, put, settings } = useStore();
  const today = dateKey(Date.now());
  const [view, setView] = useState<'all' | 'today'>('all');
  const [title, setTitle] = useState('');
  const [prio, setPrio] = useState<Prio>(0);
  const [due, setDue] = useState<string | undefined>();
  const [project, setProject] = useState<string | undefined>();
  const [est, setEst] = useState<number | undefined>();
  const [flag, setFlag] = useState(false);
  const [showDone, setShowDone] = useState(false);

  const all = liveList(s.tasks).filter((t) => !t.parent);
  const open = all.filter((t) => !t.done);
  const isToday = (t: Task) => (!!t.today && t.today <= today) || (!!t.due && t.due <= today);
  const shown = view === 'today' ? open.filter(isToday) : open;
  const groups = groupTasks(shown);
  const done = all.filter((t) => t.done).sort((a, b) => b.done! - a.done!).slice(0, 20);
  const add = () => {
    if (!title.trim()) return;
    put('tasks', { title: title.trim(), prio, due, project, est, today: flag ? today : undefined });
    setTitle(''); setEst(undefined); setDue(undefined); setFlag(false);
  };
  return (
    <div>
      <Tip id="tasks">Tap a task to edit it. <b>Date icon</b>: do it today. <b>Calendar-plus</b>: place it on the day. <b>Play</b>: start tracking it.</Tip>
      <form className="addbox" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input autoComplete="off" autoCorrect="off" data-lpignore="true" data-1p-ignore className="title" aria-label="New task" placeholder="Add a task" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="row">
          <PrioPick value={prio} onChange={setPrio} />
          <DatePick value={due} onChange={setDue} />
          <ProjectPick s={s} value={project} onChange={setProject} />
          <Est value={est} onChange={setEst} />
          <IconBtn n="today" label="Do today" on={flag} onClick={() => setFlag(!flag)} />
          <span className="sp" />
          <button type="submit" className="ib fill" aria-label="Add task" title="Add task"><Ic n="plus" /></button>
        </div>
      </form>
      <div className="seg" role="group" aria-label="Filter">
        <button aria-pressed={view === 'all'} onClick={() => setView('all')}><Ic n="tasks" size={16} />{open.length}</button>
        <button aria-pressed={view === 'today'} onClick={() => setView('today')}><Ic n="today" size={16} />{open.filter(isToday).length}</button>
      </div>
      {groups.map((g) => (
        <section key={g.prio} className="pgroup" style={{ '--pc': cvar(PRIO_COLOR[g.prio]) } as React.CSSProperties} aria-label={`${PRIO_LABEL[g.prio]} priority`}>
          <div className="ghd">{PRIO_LABEL[g.prio]}<span className="n">{g.tasks.length}</span></div>
          <div className="prows">{g.tasks.map((t) => <Row key={t.id} t={t} today={today} />)}</div>
        </section>
      ))}
      {!groups.length && <div className="empty"><Mascot team={settings.team} size={84} animate /><span>{view === 'today' ? 'Nothing for today. Tap the date icon on a task, or triage your inbox.' : 'No tasks yet.'}</span></div>}
      {done.length > 0 && (
        <>
          <div className="ghd tap" role="button" tabIndex={0} aria-expanded={showDone} onClick={() => setShowDone(!showDone)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setShowDone(!showDone))}><Ic n={showDone ? 'chevd' : 'chevr'} size={16} />Completed<span className="n">{done.length}</span></div>
          {showDone && done.map((t) => <Row key={t.id} t={t} today={today} />)}
        </>
      )}
    </div>
  );
}
