import { useEffect, useRef, useState } from 'react';
import { defineDialog, defineList, defineRadios, defineSelect, defineTextField } from 'mtrl/elements';
import 'mtrl/elements/css/dialog';
import 'mtrl/elements/css/list';
import 'mtrl/elements/css/radios';
import 'mtrl/elements/css/select';
import 'mtrl/elements/css/text-field';
import { useStore } from '../store';
import { COLORS, dateKey, hm, liveList, mergeState, sanitizeState, type Color } from '../model';
import { Ic, icon, googleSvg } from '../icons';
import { ColorPick, IconBtn, resetTips } from '../controls';
import { Section } from '../ui';
import { ConnectSteps } from './connect/ConnectSteps';
import { useConnect } from './connect/useConnect';
import { useEvent } from './connect/parts';
import { About } from './settings/About';
import { Appearance } from './settings/Appearance';
import { Mascot, Wordmark } from '../brand/mascot';
import { configured } from '../sync';
import { BRAND } from '../brand';
import * as G from '../google';
import { InboxSources } from './InboxSources';
import { aiBrief } from '../aiBrief';
import { askNotifications, hasWidget, notificationStatus, type NotifStatus } from '../android';
import { ssGet, ssSet } from '../storage';

// Components only this page draws, so they are not part of the start-up download.
[defineDialog, defineList, defineRadios, defineSelect, defineTextField].forEach((d) => d());

// Custom elements report changes with their own events, which React does not wire up.
function Toggle({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: React.ReactNode }) {
  const el = useRef<any>(null);
  useEvent(el, 'change', (e) => onChange(!!e.target.checked));
  return <m-checkbox ref={el} checked={checked || undefined}>{children}</m-checkbox>;
}
function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  const el = useRef<any>(null);
  useEvent(el, 'change', (e) => onChange(e.target.value));
  return (
    <m-select ref={el} label={label} value={value} key={options.map((o) => o[0]).join()}>
      {options.map(([v, t]) => <m-select-option key={v} value={v}>{t}</m-select-option>)}
    </m-select>
  );
}
const hh = (h: number) => `${String(h % 24).padStart(2, '0')}:00`;
const hourOf = (v: string) => { const m = /^(\d{1,2}):/.exec(v); return m ? Number(m[1]) : null; };

export function Settings() {
  const { s, settings, setSettings, put, remove, demo, replace, cfg, refreshAuth } = useStore();
  const connect = useConnect();
  const file = useRef<HTMLInputElement>(null);
  const [gid, setGid] = useState(G.clientId());
  const [cals, setCals] = useState<G.CalInfo[]>([]);
  const [msg, setMsg] = useState('');
  const [aiMsg, setAiMsg] = useState('');
  const [connected, setConnected] = useState(G.wasConnected());
  const [gmail, setGmail] = useState(G.gmailOn());
  const [notif, setNotif] = useState<NotifStatus | null>(null);
  useEffect(() => {
    if (!hasWidget()) return;
    const f = () => void notificationStatus().then(setNotif);
    f();
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  const [signInErr] = useState(() => { const m = ssGet('signin-error') ?? ''; ssSet('signin-error', ''); return m; });

  // The header of the sync card shows who is signed in; read it again when the sign-in changes.
  useEffect(() => { void refreshAuth(); }, [connect.state.login, refreshAuth]);
  useEffect(() => { if (connected && G.clientId()) G.listCalendars().then(setCals).catch((e) => setMsg(String(e.message ?? e))); }, [connected]);

  const copyAi = async () => {
    const c = settings.sync;
    if (!c) return;
    try { await navigator.clipboard.writeText(aiBrief({ repo: c.repo, branch: c.branch })); setAiMsg('Copied. Paste it into your AI chat or coding agent.'); } catch { setAiMsg('Could not copy.'); }
  };
  const googleIn = async () => {
    setMsg('');
    try { G.setClientId(gid); await G.token(true); setConnected(true); setMsg(''); }
    catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
  };
  const googleOut = () => { G.disconnect(); setConnected(false); setCals([]); setMsg(''); };
  const selected = settings.cals.length ? settings.cals : cals.filter((c) => c.primary).map((c) => c.id);
  const toggleCal = (id: string) => setSettings({ cals: selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id] });
  const exportJson = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' }));
    a.download = `planhd-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  // Tracked time as a spreadsheet: one row per entry, newest first. Quotes are doubled and formulas are defanged.
  const exportCsv = () => {
    const cell = (v: string) => { const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const rows = liveList(s.entries).sort((a, b) => b.start - a.start).map((e) => [
      dateKey(e.start), hm(e.start), hm(e.end), String(Math.round((e.end - e.start) / 60000)), e.desc,
      e.task && s.tasks[e.task] ? s.tasks[e.task]!.title : '', e.project && s.projects[e.project] ? s.projects[e.project]!.name : '',
    ].map(cell).join(','));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([['date,start,end,minutes,description,task,project', ...rows].join('\n') + '\n'], { type: 'text/csv' }));
    a.download = `planhd-time-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };
  const importJson = async (f: File | undefined) => {
    if (!f) return;
    try { replace(mergeState(s, sanitizeState(JSON.parse(await f.text())))); setMsg('Imported and merged.'); }
    catch { setMsg('That file is not a planhd export.'); }
  };

  return (
    <div className="set">
      <section className="card who">
        <button type="button" className="mascot-btn" aria-label="PlanHD mascot" onClick={() => setSettings({ team: settings.team === 'mouse' ? 'fox' : 'mouse' })}><Mascot team={settings.team} size={64} animate /></button>
        <div><Wordmark size={26} /><div className="muted" style={{ fontSize: 13 }}>Tasks, time and inbox in one calm day.</div></div>
      </section>

      <Section title="Projects">
        {liveList(s.projects).sort((a, b) => a.name.localeCompare(b.name)).map((p) => (
          <div key={p.id} className="prow">
            <ColorPick name={p.name} value={p.color} onChange={(color) => put('projects', { id: p.id, color })} />
            <input autoComplete="off" autoCorrect="off" data-lpignore="true" data-1p-ignore aria-label="Project name" value={p.name} onChange={(e) => put('projects', { id: p.id, name: e.target.value })} />
            <IconBtn n="trash" label={`Delete ${p.name}`} onClick={() => remove('projects', p.id)} />
          </div>
        ))}
        <IconBtn n="plus" label="New project" className="fill" onClick={() => put('projects', { name: 'New project', color: COLORS[liveList(s.projects).length % 8] as Color })} />
      </Section>

      <Section title="Working hours">
        <p className="line">The calendar always shows the whole day, so nothing is hidden. Hours outside these are shaded and the day opens here. Pinch to zoom.</p>
        <div className="pair">
          <label className="f">From
            <input type="time" step={3600} value={hh(settings.dayStart)} onChange={(e) => { const v = hourOf(e.target.value); if (v === null) return; setSettings({ dayStart: Math.min(v, 23), dayEnd: Math.max(settings.dayEnd, v + 1) }); }} />
          </label>
          <label className="f">To
            <input type="time" step={3600} value={hh(settings.dayEnd)} onChange={(e) => { const v = hourOf(e.target.value); if (v === null) return; const h = v === 0 ? 24 : v; setSettings({ dayEnd: h, dayStart: Math.min(settings.dayStart, h - 1) }); }} />
          </label>
        </div>
      </Section>

      <Section title="Sync data to a git repo">
        <p className="line">Your data is saved to a <b>private</b> repo you own on GitHub, GitLab or Codeberg, in the <code>{BRAND.folder}/</code> folder, so every device stays in step.</p>
        {signInErr && <p className="line err" role="alert">{signInErr}</p>}
        <ConnectSteps c={connect} />
        {configured(cfg) && !demo && (
          <>
            <div className="actgrid"><m-button variant="outlined" icon={icon('content_copy')} onClick={() => void copyAi()}>Copy for AI</m-button></div>
            {aiMsg && <p className="line">{aiMsg}</p>}
          </>
        )}
      </Section>

      <Section title="Google: calendar and Gmail">
        {!connected ? (
          <>
            <m-button variant="outlined" class="gbtn" icon={googleSvg} onClick={() => void googleIn()}>Sign in with Google</m-button>
            {msg && <p className="line err" role="alert">{msg}</p>}
            <p className="line">Shows your calendar events and your unread mail. Nothing is stored on a server. <a href="./privacy.html">Privacy</a></p>
            <details>
              <summary>Advanced: use another Google client ID</summary>
              <label className="f">OAuth client ID<input autoComplete="off" autoCorrect="off" data-lpignore="true" data-1p-ignore value={gid} onChange={(e) => setGid(e.target.value)} /></label>
            </details>
          </>
        ) : (
          <>
            <div className="syncsum">
              <span className="ico"><Ic n="check" size={22} /></span>
              <div><div>Signed in to Google</div><div className="muted" style={{ fontSize: 12.5 }}>Calendar{gmail ? ' and Gmail' : ''}</div></div>
            </div>
            {msg && <p className="line err" role="alert">{msg}</p>}
            <div className="actgrid">
              <m-button variant="outlined" icon={icon('refresh')} onClick={() => void googleIn()}>Sign in again</m-button>
              <m-button variant="outlined" class="danger" icon={icon('close')} onClick={googleOut}>Sign out</m-button>
            </div>
            <Toggle checked={gmail} onChange={(on) => { G.setGmailOn(on); setGmail(on); googleOut(); setMsg('Sign in again to apply.'); }}>Include Gmail (read, reply, archive, delete to Trash)</Toggle>
            {cals.length > 0 && (
              <details className="calopts">
                <summary>Calendar options</summary>
                <div className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>Calendars in the day view</div>
                {cals.map((c) => <label key={c.id} className="inline"><Toggle checked={selected.includes(c.id)} onChange={() => toggleCal(c.id)}><span className="dot" style={{ background: c.color }} />{c.name}</Toggle></label>)}
                <Toggle checked={settings.mirror} onChange={(on) => setSettings({ mirror: on })}>Copy planned blocks to a calendar (one way)</Toggle>
                {settings.mirror && (
                  <Select label="Copy into" value={settings.mirrorCal || cals.find((c) => c.writable)?.id || ''} options={cals.filter((c) => c.writable).map((c) => [c.id, c.name])} onChange={(v) => setSettings({ mirrorCal: v })} />
                )}
              </details>
            )}
          </>
        )}
      </Section>

      <Section title="Inbox sources">
        <InboxSources />
      </Section>

      {notif && (
        <Section title="Timer notification">
          <p className="line">While a timer runs, a notification shows the task, a live clock and a Stop button. {notif.granted && notif.enabled ? 'Notifications are allowed.' : 'Notifications are blocked for PlanHD, so it cannot show.'}</p>
          {!(notif.granted && notif.enabled) && <div className="actgrid"><m-button variant="outlined" icon={icon('error')} onClick={() => askNotifications()}>Allow notifications</m-button></div>}
        </Section>
      )}

      <Section title="Tips">
        <p className="line">Short how-to notes appear at the top of Inbox, Tasks and Day until you dismiss them.</p>
        <div className="actgrid"><m-button variant="outlined" icon={icon('visibility')} onClick={() => { resetTips(); setMsg('Tips will show again.'); }}>Show tips again</m-button></div>
      </Section>

      <Section title="Backup">
        <div className="actgrid">
          <m-button variant="outlined" icon={icon('download')} onClick={exportJson}>Export</m-button>
          <m-button variant="outlined" icon={icon('download')} onClick={exportCsv}>Time (CSV)</m-button>
          <m-button variant="outlined" icon={icon('upload')} onClick={() => file.current?.click()}>Import</m-button>
        </div>
        <input ref={file} type="file" accept="application/json" className="sr" aria-label="Import" tabIndex={-1} onChange={(e) => void importJson(e.target.files?.[0])} />
      </Section>

      <Appearance />
      <About />
      <p className="muted foot"><a href="./privacy.html">Privacy</a> · <a href="./terms.html">Terms</a> · <a href="./licenses.txt">Licences</a></p>
    </div>
  );
}
