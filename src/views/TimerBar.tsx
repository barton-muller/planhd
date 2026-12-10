import { useState } from 'react';
import { useStore } from '../store';
import { dur } from '../model';
import { IconBtn, ProjectPick, projColor, cvar, useNow, useUi } from '../ui';

export function TimerBar() {
  const { s, start, stop } = useStore();
  const { wide } = useUi();
  const side = wide ? 'down' : 'up';
  const r = s.running.value;
  const now = useNow(1000, !!r);
  const [desc, setDesc] = useState('');
  const [project, setProject] = useState<string | undefined>();
  if (r) {
    const task = r.task ? s.tasks[r.task] : undefined;
    return (
      <div className="timer">
        <span className="dot xl" style={{ background: cvar(projColor(s, r.project)) }} aria-hidden="true" />
        <div className="run"><b>{r.desc || task?.title || 'Working'}</b></div>
        <span className="clock num" role="timer" aria-label="Elapsed">{dur(now - r.start)}</span>
        <IconBtn n="stop" label="Stop timer" className="big stop" onClick={stop} />
      </div>
    );
  }
  return (
    <form className="timer" onSubmit={(e) => { e.preventDefault(); start({ desc: desc.trim(), project }); setDesc(''); }}>
      <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What are you working on?" aria-label="Timer description" />
      <ProjectPick s={s} value={project} onChange={setProject} side={side} />
      <button type="submit" className="ib big rec" aria-label="Start timer" title="Start timer"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg></button>
    </form>
  );
}
