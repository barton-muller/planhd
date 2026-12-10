import { useState } from 'react';
import { useStore } from '../store';
import { dur } from '../model';
import { Play, ProjectDot, ProjectSelect, Stop, useNow } from '../ui';

export function TimerBar() {
  const { s, start, stop } = useStore();
  const r = s.running.value;
  const now = useNow(1000, !!r);
  const [desc, setDesc] = useState('');
  const [project, setProject] = useState<string | undefined>();
  if (r) {
    const task = r.task ? s.tasks[r.task] : undefined;
    return (
      <div className="timer"><div className="in">
        <div className="run"><b>{r.desc || task?.title || '(no description)'}</b><span className="muted" style={{ fontSize: 12 }}><ProjectDot s={s} id={r.project} /></span></div>
        <span className="clock num" aria-label="Elapsed">{dur(now - r.start)}</span>
        <button className="play stop" onClick={stop} aria-label="Stop timer"><Stop /></button>
      </div></div>
    );
  }
  const go = () => { start({ desc: desc.trim(), project }); setDesc(''); };
  return (
    <form className="timer" onSubmit={(e) => { e.preventDefault(); go(); }}><div className="in">
      <input className="desc" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What are you working on?" aria-label="Timer description" />
      <ProjectSelect s={s} value={project} onChange={setProject} />
      <button className="play" type="submit" aria-label="Start timer"><Play /></button>
    </div></form>
  );
}
