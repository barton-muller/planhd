import { useEffect, useState } from 'react';
import { useStore } from './store';
import { Tasks } from './views/Tasks';
import { Plan } from './views/Plan';
import { Triage } from './views/Triage';
import { Stats } from './views/Stats';
import { Settings } from './views/Settings';
import { TimerBar } from './views/TimerBar';

const TABS = [['tasks', 'Tasks'], ['plan', 'Plan'], ['triage', 'Triage'], ['stats', 'Stats'], ['settings', 'Settings']] as const;
const route = () => {
  const m = location.hash.match(/^#\/(\w+)/)?.[1];
  return TABS.some(([k]) => k === m) ? m! : 'tasks';
};

export function App() {
  const { ready, demo, sync_ } = useStore();
  const [tab, setTab] = useState(route);
  useEffect(() => {
    const f = () => setTab(route());
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  if (!ready) return null;
  return (
    <>
      <div className="app">
        <nav className="nav" aria-label="Main">
          <b>planhd</b>
          {TABS.map(([k, l]) => <a key={k} href={`#/${k}${demo ? '?demo' : ''}`} aria-current={tab === k ? 'page' : undefined}>{l}</a>)}
          <span className="sp" />
          <span className="muted" style={{ fontSize: 12 }} role="status">{sync_.busy ? 'Syncing…' : sync_.msg}</span>
        </nav>
        {demo && <div className="demo">Demo data. Nothing is saved or synced.</div>}
        {tab === 'tasks' && <Tasks />}
        {tab === 'plan' && <Plan />}
        {tab === 'triage' && <Triage />}
        {tab === 'stats' && <Stats />}
        {tab === 'settings' && <Settings />}
      </div>
      <TimerBar />
    </>
  );
}
