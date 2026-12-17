import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store';
import { PRIO_LABEL, dateKey, dur, liveList, type Entry, type Prio, type Repeat, type Task } from '../model';
import { Ic } from '../icons';
import { IconBtn, PRIO_COLOR, PrioPick, ProjIcon, ProjectPick, cvar, projColor, projName, useNow, useUi } from '../controls';
import { Est } from './TaskForm';
import { WhenPick } from './When';

export function TimerBar() {
  const { s, start, stop, put } = useStore();
  const { wide } = useUi();
  const r = s.running.value;
  const now = useNow(1000, !!r);
  const [text, setText] = useState('');
  const [project, setProject] = useState<string | undefined>();
  const [prio, setPrio] = useState<Prio>(0);
  const [due, setDue] = useState<string | undefined>();
  const [repeat, setRepeat] = useState<Repeat | undefined>();
  const [est, setEst] = useState<number | undefined>();
  const [flag, setFlag] = useState(false);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // The Mac shortcut (and anything else) asks for the box with this event.
  useEffect(() => {
    const f = () => input.current?.focus();
    window.addEventListener('planhd:quick', f);
    return () => window.removeEventListener('planhd:quick', f);
  }, []);
  const [hl, setHl] = useState(-1);

  // Open tasks, searchable by title, project name or priority ("high", "p3"). Every word typed must match something.
  const list = useMemo(() => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    const fields = (t: Task) => [t.title, projName(s, t.project), PRIO_LABEL[t.prio], `${PRIO_LABEL[t.prio]} priority`, `p${t.prio}`].map((x) => x.toLowerCase());
    return liveList(s.tasks)
      .filter((t) => !t.done && !t.parent && words.every((w) => fields(t).some((f) => f.includes(w))))
      .sort((a, b) => b.prio - a.prio || (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.title.localeCompare(b.title))
      .slice(0, 80);
  }, [s, text]);

  // Past activities (latest first, each description once), for things you track that are not a task.
  const past = useMemo(() => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    const seen = new Set<string>();
    const out: Entry[] = [];
    for (const e of liveList(s.entries).sort((a, b) => b.start - a.start)) {
      const desc = e.desc.trim();
      const linked = e.task ? s.tasks[e.task] : undefined;
      if (!desc || (linked && !linked.deleted && !linked.done)) continue;
      const key = `${desc.toLowerCase()}|${e.project ?? ''}`;
      if (seen.has(key)) continue;
      const hay = [desc, projName(s, e.project)].map((x) => x.toLowerCase());
      if (!words.every((w) => hay.some((f) => f.includes(w)))) continue;
      seen.add(key);
      out.push(e);
      if (out.length >= 40) break;
    }
    return out;
  }, [s, text]);

  if (r) {
    const task = r.task ? s.tasks[r.task] : undefined;
    return (
      <div className={`timer${r.project && s.projects[r.project] ? ' tinted' : ''}`} style={{ '--c': cvar(projColor(s, r.project)) } as React.CSSProperties}>
        <ProjIcon s={s} id={r.project} size={24} />
        <div className="run"><b>{r.desc || task?.title || 'Working'}</b></div>
        <span className="clock num" role="timer" aria-label="Elapsed">{dur(now - r.start)}</span>
        <IconBtn n="stop" label="Stop timer" className="big stop" onClick={stop} />
      </div>
    );
  }
  const reset = () => { setText(''); setProject(undefined); setPrio(0); setDue(undefined); setRepeat(undefined); setEst(undefined); setFlag(false); setOpen(false); setHl(-1); (document.activeElement as HTMLElement | null)?.blur?.(); };
  const options = open || !!text.trim() || prio > 0 || !!due || !!repeat || !!est || flag || !!project;
  const again = (e: Entry) => { start({ desc: e.desc, project: e.project, task: e.task }); reset(); };
  const pick = (t: Task) => { start({ task: t.id, project: t.project, desc: t.title }); reset(); };
  const free = () => { start({ desc: text.trim(), project }); reset(); };
  const addTask = () => { if (text.trim()) put('tasks', { title: text.trim(), prio, due, repeat, project, est, today: flag ? dateKey(Date.now()) : undefined }); reset(); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setHl((h) => Math.min(list.length - 1, h + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHl((h) => Math.max(-1, h - 1)); }
    else if (e.key === 'Escape') reset();
    else if (e.key === 'Enter') { e.preventDefault(); if (hl >= 0 && list[hl]) pick(list[hl]!); else addTask(); }
  };
  return (
    <div className="timer compose" onFocus={() => setOpen(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
      <div className="cin">
        <input ref={input} autoComplete="off" autoCorrect="off" data-lpignore="true" data-1p-ignore value={text} onChange={(e) => { setText(e.target.value); setOpen(true); setHl(-1); }} onKeyDown={onKey}
          placeholder="What do you need to do?" aria-label="New task or time entry" aria-expanded={open} role="combobox" name="planhd-task-search" type="search" enterKeyHint="done" aria-controls="task-pick" />
        <button type="button" className="ib big fill" aria-label="Add as a task" title="Add as a task" disabled={!text.trim()} onClick={addTask}><Ic n="plus" size={20} /></button>
        <button type="button" className="ib big rec" aria-label="Start timer" title="Start timer" onClick={free}><Ic n="play" size={20} /></button>
      </div>
      {options && (
        <div className="copts">
          <PrioPick value={prio} onChange={setPrio} side={wide ? 'down' : 'up'} />
          <WhenPick due={due} repeat={repeat} onChange={(w) => { setDue(w.due); setRepeat(w.repeat); }} />
          <ProjectPick s={s} value={project} onChange={setProject} side={wide ? 'down' : 'up'} />
          <Est value={est} onChange={setEst} />
          <IconBtn n="today" label="Do today" on={flag} onClick={() => setFlag(!flag)} />
        </div>
      )}
      {open && (
        <div id="task-pick" className={`tpick ${wide ? 'below' : 'above'}`} role="listbox" onPointerDown={(e) => e.preventDefault()}>
          {text.trim() && <button className="trow2" role="option" onClick={addTask}><Ic n="plus" size={16} /><span>Add task “{text.trim()}”</span></button>}
          {text.trim() && <button className="trow2" role="option" onClick={free}><Ic n="play" size={16} /><span>Track “{text.trim()}”</span></button>}
          {list.map((t, i) => (
            <button key={t.id} className="trow2" role="option" aria-selected={i === hl} onClick={() => pick(t)}>
              <span style={{ color: cvar(PRIO_COLOR[t.prio]), display: 'flex' }}><Ic n="flag" size={15} /></span>
              <span className="tt">{t.title}</span>
              {t.project && <span className="tp"><ProjIcon s={s} id={t.project} size={14} />{projName(s, t.project)}</span>}
            </button>
          ))}
          {past.length > 0 && <div className="tgroup">Recent</div>}
          {past.map((e) => (
            <button key={e.id} className="trow2" role="option" onClick={() => again(e)}>
              <span style={{ color: 'var(--tx2)', display: 'flex' }}><Ic n="clock" size={15} /></span>
              <span className="tt">{e.desc}</span>
              {e.project && <span className="tp"><ProjIcon s={s} id={e.project} size={14} />{projName(s, e.project)}</span>}
            </button>
          ))}
          {!list.length && !past.length && !text.trim() && <span className="muted" style={{ padding: 12 }}>Nothing to pick yet</span>}
          {!list.length && !past.length && text.trim() && <span className="muted" style={{ padding: '4px 12px 10px', fontSize: 13 }}>No matching task</span>}
        </div>
      )}
    </div>
  );
}
