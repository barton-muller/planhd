import { useEffect, useState, type ReactNode } from 'react';
import { useStore } from './store';
import { Tasks } from './views/Tasks';
import { Plan } from './views/Plan';
import { Triage } from './views/Triage';
import { Stats } from './views/Stats';
import { Settings } from './views/Settings';
import { TimerBar } from './views/TimerBar';
import { Ic, type IconName } from './icons';
import { Mascot } from './brand/mascot';
import { IconBtn, UiCtx, useWide } from './ui';
import type { Id } from './model';

type Tab = 'work' | 'triage' | 'tasks' | 'plan' | 'stats' | 'settings';
const ALL: Tab[] = ['work', 'triage', 'tasks', 'plan', 'stats', 'settings'];
const META: Record<Tab, { label: string; icon: IconName }> = {
  work: { label: 'Workspace', icon: 'work' }, triage: { label: 'Inbox', icon: 'inbox' }, tasks: { label: 'Tasks', icon: 'tasks' },
  plan: { label: 'Day', icon: 'today' }, stats: { label: 'Stats', icon: 'chart' }, settings: { label: 'Settings', icon: 'sliders' },
};
const route = (): Tab => {
  const m = location.hash.match(/^#\/(\w+)/)?.[1] as Tab | undefined;
  return m && ALL.includes(m) ? m : 'tasks';
};

function Zone({ tab, children }: { tab: Tab; children: ReactNode }) {
  return <section className="zone" aria-label={META[tab].label}><div className="zone-h"><Ic n={META[tab].icon} size={16} /><h1>{META[tab].label}</h1></div><div className="zone-b" data-scroll>{children}</div></section>;
}

export function App() {
  const { ready, demo, sync_, sync, settings, toast, dismissToast } = useStore();
  const wide = useWide();
  const [raw, setRaw] = useState(route);
  const [armed, setArmed] = useState<Id | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    const f = () => setRaw(route());
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  // Mark the page while a text box has the keyboard, so the bottom bar can get out of the way.
  useEffect(() => {
    const text = (el: EventTarget | null) => el instanceof HTMLElement && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|file|range|color)$/.test((el as HTMLInputElement).type)));
    let t: number | undefined;
    const on = (e: FocusEvent) => { if (text(e.target)) { clearTimeout(t); document.documentElement.classList.add('kb'); } };
    const off = () => { clearTimeout(t); t = window.setTimeout(() => { if (!text(document.activeElement)) document.documentElement.classList.remove('kb'); }, 150); };
    document.addEventListener('focusin', on);
    document.addEventListener('focusout', off);
    return () => { document.removeEventListener('focusin', on); document.removeEventListener('focusout', off); };
  }, []);
  if (!ready) return null;

  const toastEl = toast && (
    <div className="toast" role="status"><span>{toast.msg}</span>{toast.undo && <button onClick={() => { toast.undo?.(); dismissToast(); }}>Undo</button>}<button aria-label="Dismiss" onClick={dismissToast}>×</button></div>
  );
  const zones = raw === 'work' || raw === 'tasks' || raw === 'plan' || raw === 'triage';
  const tab: Tab = wide ? (zones ? 'work' : raw) : raw === 'work' ? 'tasks' : raw;
  const q = demo ? '?demo' : '';
  const spinning = sync_.busy || refreshing;
  const syncBtn = <IconBtn n="refresh" label={spinning ? 'Syncing' : sync_.msg ? `${sync_.msg}. Sync and refresh inbox` : 'Sync and refresh inbox'} onClick={() => { void sync(); window.dispatchEvent(new Event('planhd:refresh')); }} className={spinning ? 'spin' : sync_.msg && !sync_.msg.startsWith('Synced') ? 'err' : ''} />;
  const body = (t: Tab) => ({ triage: <Triage />, tasks: <Tasks />, plan: <Plan />, stats: <Stats />, settings: <Settings />, work: null })[t];

  if (wide) {
    const items: Tab[] = ['work', 'stats'];
    return (
      <UiCtx.Provider value={{ armed, setArmed, wide, refreshing, setRefreshing }}>
        {toastEl}
        <div className="shell">
          <nav className="rail" aria-label="Main">
            <span className="logo"><Mascot team={settings.team} size={36} animate={spinning} label="PlanHD" /></span>
            {items.map((k) => <a key={k} href={`#/${k}${q}`} title={META[k].label} aria-label={META[k].label} aria-current={tab === k ? 'page' : undefined}><Ic n={META[k].icon} size={22} /></a>)}
            <span className="sp" />
            {syncBtn}
            <a href={`#/settings${q}`} title="Settings" aria-label="Settings" aria-current={tab === 'settings' ? 'page' : undefined}><Ic n="sliders" size={22} /></a>
          </nav>
          <main className="main">
            <div className="topbar"><TimerBar />{demo && <span className="demo">Demo data</span>}</div>
            {tab === 'work'
              ? <div className="work"><Zone tab="triage"><Triage /></Zone><Zone tab="tasks"><Tasks /></Zone><Zone tab="plan"><Plan /></Zone></div>
              : <div className="page" data-scroll><div>{body(tab)}</div></div>}
          </main>
        </div>
      </UiCtx.Provider>
    );
  }
  const tabs: Tab[] = ['triage', 'tasks', 'plan', 'stats'];
  return (
    <UiCtx.Provider value={{ armed, setArmed, wide, refreshing, setRefreshing }}>
      {toastEl}
      <div className="narrow">
        <header className="head"><span className="logo"><Mascot team={settings.team} size={34} animate={spinning} label="PlanHD" /></span><h1>{META[tab].label}</h1>{demo && <span className="demo">Demo data</span>}{syncBtn}<a className="ib" href={`#/settings${q}`} title="Settings" aria-label="Settings" aria-current={tab === 'settings' ? 'page' : undefined}><Ic n="sliders" size={22} /></a></header>
        <main className="scroll" data-scroll>{body(tab)}</main>
        <TimerBar />
        <nav className="tabbar" aria-label="Main">
          {tabs.map((k) => <a key={k} href={`#/${k}${q}`} title={META[k].label} aria-label={META[k].label} aria-current={tab === k ? 'page' : undefined}><Ic n={META[k].icon} size={24} /></a>)}
        </nav>
      </div>
    </UiCtx.Provider>
  );
}
