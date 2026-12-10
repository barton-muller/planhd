import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { PRIO_LABEL, dur, liveList, type Task } from '../model';
import { Ic } from '../icons';
import { IconBtn, PRIO_COLOR, ProjIcon, ProjectPick, cvar, projName, useNow, useUi } from '../ui';

export function TimerBar() {
  const { s, start, stop } = useStore();
  const { wide } = useUi();
  const r = s.running.value;
  const now = useNow(1000, !!r);
  const [text, setText] = useState('');
  const [project, setProject] = useState<string | undefined>();
  const [open, setOpen] = useState(false);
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

  if (r) {
    const task = r.task ? s.tasks[r.task] : undefined;
    return (
      <div className="timer">
        <ProjIcon s={s} id={r.project} size={22} />
        <div className="run"><b>{r.desc || task?.title || 'Working'}</b></div>
        <span className="clock num" role="timer" aria-label="Elapsed">{dur(now - r.start)}</span>
        <IconBtn n="stop" label="Stop timer" className="big stop" onClick={stop} />
      </div>
    );
  }
  const reset = () => { setText(''); setOpen(false); setHl(-1); (document.activeElement as HTMLElement | null)?.blur?.(); };
  const pick = (t: Task) => { start({ task: t.id, project: t.project, desc: t.title }); reset(); };
  const free = () => { start({ desc: text.trim(), project }); reset(); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setHl((h) => Math.min(list.length - 1, h + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHl((h) => Math.max(-1, h - 1)); }
    else if (e.key === 'Escape') reset();
    else if (e.key === 'Enter') { e.preventDefault(); if (hl >= 0 && list[hl]) pick(list[hl]!); else free(); }
  };
  return (
    <div className="timer">
      <input value={text} onChange={(e) => { setText(e.target.value); setOpen(true); setHl(-1); }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKey}
        placeholder="What are you working on?" aria-label="What are you working on?" aria-expanded={open} role="combobox" aria-controls="task-pick" autoComplete="off" />
      <ProjectPick s={s} value={project} onChange={setProject} side={wide ? 'down' : 'up'} />
      <button type="button" className="ib big rec" aria-label="Start timer" title="Start timer" onClick={free}><Ic n="play" size={20} /></button>
      {open && (
        <div id="task-pick" className={`tpick ${wide ? 'below' : 'above'}`} role="listbox" onPointerDown={(e) => e.preventDefault()}>
          {text.trim() && <button className="trow2" role="option" onClick={free}><Ic n="play" size={16} /><span>Track “{text.trim()}”</span></button>}
          {list.map((t, i) => (
            <button key={t.id} className="trow2" role="option" aria-selected={i === hl} onClick={() => pick(t)}>
              <span style={{ color: cvar(PRIO_COLOR[t.prio]), display: 'flex' }}><Ic n="flag" size={15} /></span>
              <span className="tt">{t.title}</span>
              {t.project && <span className="tp"><ProjIcon s={s} id={t.project} size={14} />{projName(s, t.project)}</span>}
            </button>
          ))}
          {!list.length && !text.trim() && <span className="muted" style={{ padding: 12 }}>No open tasks</span>}
          {!list.length && text.trim() && <span className="muted" style={{ padding: '4px 12px 10px', fontSize: 13 }}>No matching task</span>}
        </div>
      )}
    </div>
  );
}
