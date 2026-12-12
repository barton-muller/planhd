import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../store';
import { REPEATS, subtasks, type Id, type Prio, type Repeat, type Task } from '../model';
import { Ic } from '../icons';
import { DatePick, IconBtn, PrioPick, ProjectPick } from '../ui';

export const Est = ({ value, onChange }: { value?: number; onChange: (v: number | undefined) => void }) => (
  <label className="est" title="Estimate in minutes"><Ic n="clock" size={16} />
    <input type="number" min={0} step={5} inputMode="numeric" aria-label="Estimate in minutes" placeholder="min" value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)} />
  </label>
);

// The one task form: used inside a task row, and as a pop-up when a to-do is made from a message.
export function TaskForm({ t, onDeleted }: { t: Task; onDeleted?: () => void }) {
  const { s, put, remove, notify } = useStore();
  const [sub, setSub] = useState('');
  const kids = subtasks(s, t.id);
  return (
    <div className="edit">
      <input autoComplete="off" autoCorrect="off" data-lpignore="true" data-1p-ignore aria-label="Title" value={t.title} onChange={(e) => put('tasks', { id: t.id, title: e.target.value })} />
      <textarea aria-label="Notes" placeholder="Notes" value={t.notes ?? ''} onChange={(e) => put('tasks', { id: t.id, notes: e.target.value })} />
      <div className="row">
        <PrioPick value={t.prio} onChange={(prio: Prio) => put('tasks', { id: t.id, prio })} />
        <DatePick value={t.due} onChange={(due) => put('tasks', { id: t.id, due })} />
        <ProjectPick s={s} value={t.project} onChange={(project) => put('tasks', { id: t.id, project })} />
        <Est value={t.est} onChange={(est) => put('tasks', { id: t.id, est })} />
        <label className="est" title="Repeat"><Ic n="refresh" size={16} />
          <select aria-label="Repeat" value={t.repeat ?? ''} onChange={(e) => put('tasks', { id: t.id, repeat: (e.target.value || undefined) as Repeat | undefined })}>
            <option value="">No repeat</option>
            {REPEATS.map((r) => <option key={r} value={r}>{({ day: 'Daily', weekday: 'Weekdays', week: 'Weekly', month: 'Monthly', year: 'Yearly' } as const)[r]}</option>)}
          </select>
        </label>
        <span className="sp" />
        <IconBtn n="trash" label="Delete task" onClick={() => { remove('tasks', t.id); kids.forEach((k) => remove('tasks', k.id)); notify('Task deleted', () => { put('tasks', { id: t.id, deleted: undefined }); kids.forEach((k) => put('tasks', { id: k.id, deleted: undefined })); }); onDeleted?.(); }} />
      </div>
      {kids.map((k) => (
        <div className="sub" key={k.id}>
          <button className={`ring p0${k.done ? ' on' : ''}`} aria-label={k.done ? 'Mark subtask not done' : 'Mark subtask done'} onClick={() => put('tasks', { id: k.id, done: k.done ? undefined : Date.now() })}>{k.done && <Ic n="check" />}</button>
          <input autoComplete="off" autoCorrect="off" data-lpignore="true" data-1p-ignore aria-label="Subtask" value={k.title} onChange={(e) => put('tasks', { id: k.id, title: e.target.value })} />
          <IconBtn n="x" size={16} label="Delete subtask" className="tiny" onClick={() => remove('tasks', k.id)} />
        </div>
      ))}
      <form className="sub" onSubmit={(e) => { e.preventDefault(); if (sub.trim()) { put('tasks', { title: sub.trim(), prio: 0, parent: t.id, project: t.project }); setSub(''); } }}>
        <Ic n="plus" size={18} /><input autoComplete="off" autoCorrect="off" data-lpignore="true" data-1p-ignore aria-label="New subtask" placeholder="Add subtask" value={sub} onChange={(e) => setSub(e.target.value)} />
      </form>
    </div>
  );
}

export function TaskModal({ id, onClose }: { id: Id; onClose: () => void }) {
  const { s } = useStore();
  const t = s.tasks[id];
  if (!t || t.deleted) { queueMicrotask(onClose); return null; }
  return createPortal(
    <div className="sheet" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet-card" role="dialog" aria-modal="true" aria-label="Edit to-do">
        <div className="row" style={{ marginBottom: 4 }}><b style={{ flex: 1 }}>New to-do</b><button className="ib fill" aria-label="Done" title="Done" onClick={onClose}><Ic n="check" /></button></div>
        <TaskForm t={t} onDeleted={onClose} />
      </div>
    </div>,
    document.body,
  );
}
