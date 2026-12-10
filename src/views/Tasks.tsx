import { useState } from 'react';
import { useStore } from '../store';
import { PRIO_LABEL, addDays, dateKey, durShort, groupTasks, keyToDate, liveList, subtasks, type Prio, type Task } from '../model';
import { Ic } from '../icons';
import { DatePick, IconBtn, PRIO_COLOR, PrioPick, ProjIcon, ProjectPick, cvar, projName, useUi, go } from '../ui';

export const fmtDue = (k: string, today: string) => {
  if (k === today) return 'Today';
  if (k === addDays(today, 1)) return 'Tomorrow';
  if (k === addDays(today, -1)) return 'Yesterday';
  return keyToDate(k).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
};

const Est = ({ value, onChange }: { value?: number; onChange: (v: number | undefined) => void }) => (
  <label className="est" title="Estimate in minutes"><Ic n="clock" size={16} />
    <input type="number" min={0} step={5} inputMode="numeric" aria-label="Estimate in minutes" placeholder="min" value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)} />
  </label>
);

function Row({ t, today }: { t: Task; today: string }) {
  const { s, put, remove, start } = useStore();
  const { setArmed, wide } = useUi();
  const [open, setOpen] = useState(false);
  const [sub, setSub] = useState('');
  const kids = subtasks(s, t.id);
  const flagged = !!t.today && t.today <= today;
  const done = !!t.done;
  const plan = () => { put('tasks', { id: t.id, today: flagged ? t.today : today }); setArmed(t.id); if (!wide) go('plan'); };
  return (
    <div className={`task${done ? ' done' : ''}`}>
      <button className={`ring p${t.prio}${done ? ' on' : ''}`} aria-label={done ? 'Mark not done' : 'Mark done'} onClick={() => put('tasks', { id: t.id, done: done ? undefined : Date.now() })}>{done && <Ic n="check" />}</button>
      <div className="body">
        <button className="t" aria-expanded={open} onClick={() => setOpen(!open)}>{t.title}</button>
        <div className="meta">
          {t.project && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><ProjIcon s={s} id={t.project} size={14} />{projName(s, t.project)}</span>}
          {t.due && <span className={t.due < today && !done ? 'over' : ''}>{fmtDue(t.due, today)}</span>}
          {t.est ? <span>{durShort(t.est * 60000)}</span> : null}
          {kids.length > 0 && <span>{kids.filter((k) => k.done).length}/{kids.length}</span>}
          {t.source?.url && <a href={t.source.url} target="_blank" rel="noreferrer" aria-label={`Open source ${t.source.kind}`}><Ic n={t.source.kind === 'mail' ? 'mail' : 'pr'} size={14} /></a>}
        </div>
        {open && (
          <div className="edit">
            <input aria-label="Title" value={t.title} onChange={(e) => put('tasks', { id: t.id, title: e.target.value })} />
            <textarea aria-label="Notes" placeholder="Notes" value={t.notes ?? ''} onChange={(e) => put('tasks', { id: t.id, notes: e.target.value })} />
            <div className="row">
              <PrioPick value={t.prio} onChange={(prio) => put('tasks', { id: t.id, prio })} />
              <DatePick value={t.due} onChange={(due) => put('tasks', { id: t.id, due })} />
              <ProjectPick s={s} value={t.project} onChange={(project) => put('tasks', { id: t.id, project })} />
              <Est value={t.est} onChange={(est) => put('tasks', { id: t.id, est })} />
              <span className="sp" />
              <IconBtn n="trash" label="Delete task" onClick={() => { remove('tasks', t.id); kids.forEach((k) => remove('tasks', k.id)); }} />
            </div>
            {kids.map((k) => (
              <div className="sub" key={k.id}>
                <button className={`ring p0${k.done ? ' on' : ''}`} aria-label={k.done ? 'Mark subtask not done' : 'Mark subtask done'} onClick={() => put('tasks', { id: k.id, done: k.done ? undefined : Date.now() })}>{k.done && <Ic n="check" />}</button>
                <input aria-label="Subtask" value={k.title} onChange={(e) => put('tasks', { id: k.id, title: e.target.value })} />
                <IconBtn n="x" size={16} label="Delete subtask" className="tiny" onClick={() => remove('tasks', k.id)} />
              </div>
            ))}
            <form className="sub" onSubmit={(e) => { e.preventDefault(); if (sub.trim()) { put('tasks', { title: sub.trim(), prio: 0, parent: t.id, project: t.project }); setSub(''); } }}>
              <Ic n="plus" size={18} /><input aria-label="New subtask" placeholder="Add subtask" value={sub} onChange={(e) => setSub(e.target.value)} />
            </form>
          </div>
        )}
      </div>
      <div className="acts">
        <IconBtn n="today" label={flagged ? 'Remove from today' : 'Do today'} on={flagged} onClick={() => put('tasks', { id: t.id, today: flagged ? undefined : today })} />
        {!done && <IconBtn n="calplus" label="Place on the day" onClick={plan} />}
        {!done && <IconBtn n="play" size={18} label={`Start timer on ${t.title}`} className="rec-i" onClick={() => start({ task: t.id, project: t.project, desc: t.title })} />}
      </div>
    </div>
  );
}

export function Tasks() {
  const { s, put } = useStore();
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
      <form className="addbox" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input className="title" aria-label="New task" placeholder="Add a task" value={title} onChange={(e) => setTitle(e.target.value)} />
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
        <section key={g.prio} aria-label={`${PRIO_LABEL[g.prio]} priority`}>
          <div className="ghd" style={{ color: cvar(PRIO_COLOR[g.prio]) }}><Ic n="flag" size={14} />{PRIO_LABEL[g.prio]}<span className="n">{g.tasks.length}</span></div>
          {g.tasks.map((t) => <Row key={t.id} t={t} today={today} />)}
        </section>
      ))}
      {!groups.length && <p className="muted">{view === 'today' ? 'Nothing for today. Tap the date icon on a task, or triage your inbox.' : 'No tasks yet.'}</p>}
      {done.length > 0 && (
        <>
          <div className="ghd"><IconBtn n={showDone ? 'chevd' : 'chevr'} size={16} className="tiny" label={showDone ? 'Hide completed' : 'Show completed'} onClick={() => setShowDone(!showDone)} />Completed<span className="n">{done.length}</span></div>
          {showDone && done.map((t) => <Row key={t.id} t={t} today={today} />)}
        </>
      )}
    </div>
  );
}
