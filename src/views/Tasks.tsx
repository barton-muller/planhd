import { useState } from 'react';
import { useStore } from '../store';
import { PRIO_LABEL, addDays, dateKey, durShort, groupTasks, keyToDate, liveList, subtasks, type Prio, type Task } from '../model';
import { Check, Play, ProjectDot, ProjectSelect } from '../ui';

export const fmtDue = (k: string, today: string) => {
  if (k === today) return 'Today';
  if (k === addDays(today, 1)) return 'Tomorrow';
  if (k === addDays(today, -1)) return 'Yesterday';
  return keyToDate(k).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
};

function Row({ t, today }: { t: Task; today: string }) {
  const { s, put, remove, start } = useStore();
  const [open, setOpen] = useState(false);
  const [sub, setSub] = useState('');
  const kids = subtasks(s, t.id);
  const flagged = !!t.today && t.today <= today;
  const done = !!t.done;
  return (
    <div className={`task${done ? ' done' : ''}`}>
      <button className={`ring p${t.prio}`} aria-label={done ? 'Mark not done' : 'Mark done'} onClick={() => put('tasks', { id: t.id, done: done ? undefined : Date.now() })}>{done && <Check />}</button>
      <div className="body">
        <button className="t" aria-expanded={open} onClick={() => setOpen(!open)}>{t.title}</button>
        <div className="meta">
          {t.project && <ProjectDot s={s} id={t.project} />}
          {t.due && <span className={t.due < today && !done ? 'over' : ''}>{fmtDue(t.due, today)}</span>}
          {t.est ? <span>{durShort(t.est * 60000)}</span> : null}
          {kids.length > 0 && <span>{kids.filter((k) => k.done).length}/{kids.length}</span>}
          {t.source?.url && <a href={t.source.url} target="_blank" rel="noreferrer">{t.source.kind === 'mail' ? 'mail' : 'github'}</a>}
        </div>
        {open && (
          <div className="edit">
            <input aria-label="Title" value={t.title} onChange={(e) => put('tasks', { id: t.id, title: e.target.value })} />
            <textarea aria-label="Notes" placeholder="Notes" value={t.notes ?? ''} onChange={(e) => put('tasks', { id: t.id, notes: e.target.value })} />
            <div className="row">
              <select aria-label="Priority" value={t.prio} onChange={(e) => put('tasks', { id: t.id, prio: Number(e.target.value) as Prio })}>
                {[3, 2, 1, 0].map((p) => <option key={p} value={p}>{PRIO_LABEL[p]} priority</option>)}
              </select>
              <input type="date" aria-label="Due date" value={t.due ?? ''} onChange={(e) => put('tasks', { id: t.id, due: e.target.value || undefined })} />
              <ProjectSelect s={s} value={t.project} onChange={(project) => put('tasks', { id: t.id, project })} />
              <input type="number" min={0} step={5} style={{ width: 90 }} aria-label="Estimate in minutes" placeholder="min" value={t.est ?? ''} onChange={(e) => put('tasks', { id: t.id, est: e.target.value ? Number(e.target.value) : undefined })} />
            </div>
            {kids.map((k) => (
              <div className="sub" key={k.id}>
                <button className="ring p0" aria-label={k.done ? 'Mark subtask not done' : 'Mark subtask done'} onClick={() => put('tasks', { id: k.id, done: k.done ? undefined : Date.now() })}>{k.done && <Check />}</button>
                <input style={{ flex: 1 }} aria-label="Subtask" value={k.title} onChange={(e) => put('tasks', { id: k.id, title: e.target.value })} />
                <button className="btn sm ghost" onClick={() => remove('tasks', k.id)} aria-label="Delete subtask">×</button>
              </div>
            ))}
            <form className="sub" onSubmit={(e) => { e.preventDefault(); if (sub.trim()) { put('tasks', { title: sub.trim(), prio: 0, parent: t.id, project: t.project }); setSub(''); } }}>
              <input style={{ flex: 1 }} aria-label="New subtask" placeholder="Add subtask" value={sub} onChange={(e) => setSub(e.target.value)} />
            </form>
            <div className="row"><button className="btn sm" onClick={() => { remove('tasks', t.id); kids.forEach((k) => remove('tasks', k.id)); }}>Delete task</button></div>
          </div>
        )}
      </div>
      <button className="today-btn" aria-pressed={flagged} onClick={() => put('tasks', { id: t.id, today: flagged ? undefined : today })}>Today</button>
      {!done && <button className="mini" aria-label={`Start timer on ${t.title}`} onClick={() => start({ task: t.id, project: t.project, desc: t.title })}><Play /></button>}
    </div>
  );
}

export function Tasks() {
  const { s, put, demo } = useStore();
  const today = dateKey(Date.now());
  const [view, setView] = useState<'all' | 'today'>('all');
  const [title, setTitle] = useState('');
  const [prio, setPrio] = useState<Prio>(0);
  const [due, setDue] = useState('');
  const [project, setProject] = useState<string | undefined>();
  const [est, setEst] = useState('');
  const [flag, setFlag] = useState(false);
  const [showDone, setShowDone] = useState(false);

  const all = liveList(s.tasks).filter((t) => !t.parent);
  const open = all.filter((t) => !t.done);
  const shown = view === 'today' ? open.filter((t) => (t.today && t.today <= today) || (t.due && t.due <= today)) : open;
  const groups = groupTasks(shown);
  const done = all.filter((t) => t.done).sort((a, b) => b.done! - a.done!).slice(0, 20);
  const add = () => {
    if (!title.trim()) return;
    put('tasks', { title: title.trim(), prio, due: due || undefined, project, est: est ? Number(est) : undefined, today: flag ? today : undefined });
    setTitle(''); setEst(''); setDue(''); setFlag(false);
  };
  return (
    <div>
      <form className="add" style={{ marginTop: 14 }} onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input className="title" aria-label="New task" placeholder="Add a task" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="row">
          <select aria-label="Priority" value={prio} onChange={(e) => setPrio(Number(e.target.value) as Prio)}>{[3, 2, 1, 0].map((p) => <option key={p} value={p}>{PRIO_LABEL[p]} priority</option>)}</select>
          <input type="date" aria-label="Due date" value={due} onChange={(e) => setDue(e.target.value)} />
          <ProjectSelect s={s} value={project} onChange={setProject} />
          <input type="number" min={0} step={5} style={{ width: 80 }} aria-label="Estimate in minutes" placeholder="min" value={est} onChange={(e) => setEst(e.target.value)} />
          <button type="button" className="today-btn" aria-pressed={flag} onClick={() => setFlag(!flag)}>Today</button>
          <button className="btn pri sm" type="submit">Add</button>
        </div>
      </form>
      <div className="row" style={{ marginTop: 14 }}>
        <button className="chip" aria-pressed={view === 'all'} onClick={() => setView('all')}>All · {open.length}</button>
        <button className="chip" aria-pressed={view === 'today'} onClick={() => setView('today')}>Today · {open.filter((t) => (t.today && t.today <= today) || (t.due && t.due <= today)).length}</button>
      </div>
      {groups.map((g) => (
        <section className="group" key={g.prio} aria-label={`${PRIO_LABEL[g.prio]} priority`}>
          <h3><span>{PRIO_LABEL[g.prio]} priority</span><span className="muted">{g.tasks.length}</span></h3>
          {g.tasks.map((t) => <Row key={t.id} t={t} today={today} />)}
        </section>
      ))}
      {!groups.length && <p className="muted">{view === 'today' ? 'Nothing flagged for today. Flag tasks with the Today button, or triage your inbox.' : 'No tasks yet.'}</p>}
      {done.length > 0 && (
        <>
          <h2><button className="btn ghost sm" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>{showDone ? '▾' : '▸'} Completed</button><span className="n">{done.length}</span></h2>
          {showDone && <section className="group">{done.map((t) => <Row key={t.id} t={t} today={today} />)}</section>}
        </>
      )}
      {demo && <p className="muted" style={{ fontSize: 12 }}>Tip: tap a task to edit, add subtasks, or change priority and date.</p>}
    </div>
  );
}
