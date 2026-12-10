import { useEffect, useState } from 'react';
import { liveList, type Color, type Id, type State } from './model';

export const cvar = (c: Color | undefined) => `var(--${c ?? 'base'})`;
export function useNow(ms: number, on = true) {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    setT(Date.now());
    const i = setInterval(() => setT(Date.now()), ms);
    return () => clearInterval(i);
  }, [ms, on]);
  return t;
}
export const Check = () => <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" /></svg>;
export const Play = () => <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" /></svg>;
export const Stop = () => <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="1.5" /></svg>;

export function ProjectSelect({ s, value, onChange, label = 'Project', none = 'No project' }: { s: State; value?: Id; onChange: (v: Id | undefined) => void; label?: string; none?: string }) {
  return (
    <select aria-label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)}>
      <option value="">{none}</option>
      {liveList(s.projects).sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );
}
export function ProjectDot({ s, id }: { s: State; id?: Id }) {
  const p = id ? s.projects[id] : undefined;
  return <span><span className="dot" style={{ background: cvar(p && !p.deleted ? p.color : 'base') }} />{p && !p.deleted ? p.name : 'No project'}</span>;
}
export const projColor = (s: State, id?: Id): Color => (id && s.projects[id] && !s.projects[id]!.deleted ? s.projects[id]!.color : 'base');
