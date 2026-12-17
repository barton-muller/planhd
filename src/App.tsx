import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { useStore } from './store';
import { Tasks } from './views/Tasks';
import { Plan } from './views/Plan';
import { Triage } from './views/Triage';
import { Stats } from './views/Stats';
import { TimerBar } from './views/TimerBar';
import { AppShell } from './AppShell';
import { Ic, icon, svgOf, type IconName } from './icons';
import { BRAND } from './brand';
import { Mascot } from './brand/mascot';
import { UiCtx, useWide } from './controls';
import type { Id } from './model';

// Settings brings the heavier mtrl components and the sync steps, so it loads once the app is idle (and is precached for offline use).
// Not React.lazy: its Suspense fallback holds the screen back for 300 ms the first time.
let Loaded: ComponentType | null = null;
const loadSettings = () => import('./views/Settings').then((m) => (Loaded = m.Settings));
setTimeout(loadSettings, 1500);
function Settings() {
  const [View, setView] = useState(() => Loaded);
  useEffect(() => { if (!View) void loadSettings().then((c) => setView(() => c)); }, [View]);
  return View ? <View /> : null;
}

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
  const { ready, demo, sync_, sync, settings, undo, redo, canUndo, canRedo } = useStore();
  const wide = useWide();
  const [raw, setRaw] = useState(route);
  const [armed, setArmed] = useState<Id | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => { document.title = BRAND.name; }, []);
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

  const zones = raw === 'work' || raw === 'tasks' || raw === 'plan' || raw === 'triage';
  const tab: Tab = wide ? (zones ? 'work' : raw) : raw === 'work' ? 'tasks' : raw;
  const q = demo ? '?demo' : '';
  const open = (t: string) => { location.hash = `#/${t}${q}`; };
  const spinning = sync_.busy || refreshing;
  const syncLabel = spinning ? 'Syncing' : sync_.msg ? `${sync_.msg}. Sync and refresh inbox` : 'Sync and refresh inbox';
  const actions = (
    <>
      {demo && <span className="demo">{wide ? 'Demo data' : 'Demo'}</span>}
      <m-icon-button aria-label="Undo" title="Undo" icon={icon('undo')} disabled={canUndo ? undefined : true} onClick={undo} />
      <m-icon-button aria-label="Redo" title="Redo" icon={icon('redo')} disabled={canRedo ? undefined : true} onClick={redo} />
      <m-icon-button class={spinning ? 'spin' : sync_.msg && !sync_.msg.startsWith('Synced') ? 'err' : ''} aria-label={syncLabel} title={syncLabel} icon={icon('refresh')}
        onClick={() => { void sync(); window.dispatchEvent(new Event('planhd:refresh')); }} />
      {!wide && <m-icon-button aria-label="Settings" title="Settings" variant={tab === 'settings' ? 'tonal' : 'standard'} icon={svgOf('sliders', 22)} onClick={() => open('settings')} />}
    </>
  );
  // The phone's bottom bar and the rail come from the starter's shell. A wide window shows inbox, tasks and day side by side.
  const tabs: Tab[] = wide ? ['work', 'stats', 'settings'] : ['triage', 'tasks', 'plan', 'stats'];
  const views = tabs.map((k) => ({ id: k, label: META[k].label, icon: svgOf(META[k].icon, 24) }));
  const body = (t: Tab) => ({ triage: <Triage />, tasks: <Tasks />, plan: <Plan />, stats: <Stats />, settings: <Settings />, work: null })[t];

  return (
    <UiCtx.Provider value={{ armed, setArmed, wide, refreshing, setRefreshing }}>
      <span className="logo"><Mascot team={settings.team} size={34} animate={spinning} label="PlanHD" /></span>
      <AppShell views={views} active={tab} onChange={(v) => { if (v !== tab) open(v); }} title={META[tab].label} actions={actions}>
        {wide ? (
          <div className="l-wide">
            <div className="topbar"><TimerBar /></div>
            {tab === 'work'
              ? <div className="work"><Zone tab="triage"><Triage /></Zone><Zone tab="tasks"><Tasks /></Zone><Zone tab="plan"><Plan /></Zone></div>
              : <div className="page" data-scroll><div>{body(tab)}</div></div>}
          </div>
        ) : (
          <div className="l-narrow">
            <div className="scroll" data-scroll>{body(tab)}</div>
            <TimerBar />
          </div>
        )}
      </AppShell>
    </UiCtx.Provider>
  );
}
