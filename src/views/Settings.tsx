import { useEffect, useState, type ReactNode } from 'react';
import { useStore } from '../store';
import { COLORS, dateKey, hm, liveList, mergeState, sanitizeState, type Color } from '../model';
import { GoogleMark, Ic, SwapIcon, type IconName } from '../icons';
import { ColorPick, IconBtn, resetTips, Waiting } from '../ui';
import { Mascot, Wordmark } from '../brand/mascot';
import { authAvailable, clearAuth, createRepo, installUrl, listRepos, loadAuth, rememberReturn, type AuthState, type RepoChoice } from '../auth';
import { SignIn } from './SignIn';
import { configured, connectWithToken, providerOf, type SyncConfig } from '../sync';
import { BRAND } from '../brand';
import * as G from '../google';
import { ghToken, setGhToken } from '../github';
import { aiBrief } from '../aiBrief';
import { askNotifications, hasWidget, notificationStatus, shellBuild, type NotifStatus } from '../android';
import { ssGet, ssSet } from '../storage';

function Sec({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <section className="sec">
      <div className="sec-head"><span className="ico"><Ic n={icon} size={20} /></span><h3>{title}</h3></div>
      {children}
    </section>
  );
}

export function Settings() {
  const { s, settings, setSettings, put, remove, sync, sync_, demo, replace } = useStore();
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [repos, setRepos] = useState<RepoChoice[] | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [reposLoading, setReposLoading] = useState(false);
  const [gid, setGid] = useState(G.clientId());
  const [gh, setGh] = useState(ghToken());
  const [cals, setCals] = useState<G.CalInfo[]>([]);
  const [msg, setMsg] = useState(() => { const m = ssGet('google-error') ?? ''; ssSet('google-error', ''); return m; });
  const [aiMsg, setAiMsg] = useState('');
  const [connected, setConnected] = useState(G.wasConnected());
  const [gmail, setGmail] = useState(G.gmailOn());
  const [shell, setShell] = useState<string | null>(null);
  const [notif, setNotif] = useState<NotifStatus | null>(null);
  useEffect(() => { void shellBuild().then(setShell); }, []);
  useEffect(() => {
    if (!hasWidget()) return;
    const f = () => void notificationStatus().then(setNotif);
    f();
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  const [signInErr, setSignInErr] = useState(() => { const m = ssGet('signin-error') ?? ''; ssSet('signin-error', ''); return m; });

  useEffect(() => {
    loadAuth().then((a) => {
      setAuth(a);
      if (a) { setReposLoading(true); listRepos().then(setRepos).catch((e: Error) => setRepoMsg(e.message)).finally(() => setReposLoading(false)); }
    }).catch(() => {}).finally(() => setAuthReady(true));
  }, []);
  useEffect(() => { if (connected && G.clientId()) G.listCalendars().then(setCals).catch((e) => setMsg(String(e.message ?? e))); }, [connected]);

  const saveToken = (c: SyncConfig) => {
    setSettings({ sync: c });
    setTimeout(() => void sync(), 0);
  };
  const connectRepo = (r: RepoChoice) => {
    setSettings({ sync: { repo: r.full, branch: r.branch, token: '', provider: r.provider, ...(r.provider === 'github' ? {} : { server: new URL(r.id).origin }) } });
    setTimeout(() => void sync(), 0);
  };
  const [creating, setCreating] = useState(false);
  const [repoMsg, setRepoMsg] = useState('');
  const makeRepo = async () => {
    setCreating(true);
    setRepoMsg('');
    try {
      const have = (await listRepos()).find((r) => r.full.split('/').pop() === 'app-data');
      const made: RepoChoice = have ?? await createRepo('app-data', 'Data for apps built on git-as-backend').catch((e: Error) => {
        throw new Error(/already exists/.test(e.message) ? 'You already have a repo called app-data, but this app cannot reach it yet.' + (installUrl() ? ' Add it with "Add existing".' : '') : e.message);
      });
      const list = await listRepos();
      setRepos(list);
      const ready = list.find((r) => r.id === made.id) ?? (made.provider === 'github' ? undefined : made); // GitLab and Codeberg need no install step, and a new repo can be missing from the list for a moment
      if (!ready) { setRepoMsg(`Created ${made.full}, but the app cannot reach it yet.${installUrl() ? ' Tap Add existing and select it.' : ''}`); return; }
      setRepoMsg('');
      connectRepo(ready);
    } catch (e) {
      setRepoMsg(String((e as Error).message ?? e));
    } finally {
      setCreating(false);
    }
  };
  const state = sync_.busy ? 'syncing' : !sync_.msg ? 'idle' : sync_.msg.startsWith('Synced') ? 'ok' : 'error';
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
      <section className="sec" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <button type="button" className="mascot-btn" aria-label="PlanHD mascot" onClick={() => setSettings({ team: settings.team === 'mouse' ? 'fox' : 'mouse' })}><Mascot team={settings.team} size={64} animate /></button>
        <div><Wordmark size={26} /><div className="muted" style={{ fontSize: 13 }}>Tasks, time and inbox in one calm day.</div></div>
      </section>

      <Sec icon="folder" title="Projects">
        {liveList(s.projects).sort((a, b) => a.name.localeCompare(b.name)).map((p) => (
          <div key={p.id} className="prow">
            <ColorPick name={p.name} value={p.color} onChange={(color) => put('projects', { id: p.id, color })} />
            <input autoComplete="off" autoCorrect="off" data-lpignore="true" data-1p-ignore aria-label="Project name" value={p.name} onChange={(e) => put('projects', { id: p.id, name: e.target.value })} />
            <IconBtn n="trash" label={`Delete ${p.name}`} onClick={() => remove('projects', p.id)} />
          </div>
        ))}
        <IconBtn n="plus" label="New project" className="fill" onClick={() => put('projects', { name: 'New project', color: COLORS[liveList(s.projects).length % 8] as Color })} />
      </Sec>

      <Sec icon="calendar" title="Working hours">
        <p className="muted" style={{ margin: '0 0 8px', fontSize: 13 }}>The calendar always shows the whole day, so nothing is hidden. Hours outside these are shaded and the day opens here. Pinch to zoom.</p>
        <div className="row">
          <label className="f" style={{ flex: 1 }}>From
            <select value={settings.dayStart} onChange={(e) => { const v = Number(e.target.value); setSettings({ dayStart: v, dayEnd: Math.max(settings.dayEnd, v + 1) }); }}>
              {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
            </select>
          </label>
          <label className="f" style={{ flex: 1 }}>To
            <select value={settings.dayEnd} onChange={(e) => { const v = Number(e.target.value); setSettings({ dayEnd: v, dayStart: Math.min(settings.dayStart, v - 1) }); }}>
              {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
            </select>
          </label>
        </div>
      </Sec>

      <Sec icon="cloud" title="Sync data to a git repo">
        <p className="muted" style={{ margin: '0 0 8px', fontSize: 13 }}>Your data is saved to a <b>private</b> repo you own on GitHub, GitLab or Codeberg, in the <code>{BRAND.folder}/</code> folder, so every device stays in step.</p>
        {configured(settings.sync) ? (
          <>
            <div className="syncsum">
              <span className="ico"><Ic n="folder" size={22} /></span>
              <div>
                <div>Syncing with <b>{settings.sync.repo}</b></div>
                {providerOf(settings.sync) && auth && <div className="muted" style={{ fontSize: 12.5 }}>Signed in as <b>{auth.login}</b></div>}
              </div>
            </div>
            <p className={`status ${state}`} role="status"><Ic n={state === 'ok' ? 'check' : state === 'error' ? 'alert' : state === 'syncing' ? 'sync' : 'cloud'} size={16} />{state === 'syncing' ? 'Syncing…' : state === 'idle' ? 'Waiting…' : sync_.msg}</p>
            <div className="actgrid">
              <button className="btn" onClick={() => void sync()} disabled={demo || sync_.busy}><Ic n="sync" size={18} /> Sync now</button>
              <button className="btn" onClick={() => void copyAi()}><Ic n="copy" size={18} /> Copy for AI</button>
              <button className="btn" aria-label="Change repo" title="Change repo" onClick={() => setSettings({ sync: null })}><SwapIcon /></button>
              {providerOf(settings.sync)
                ? <button className="btn danger" onClick={() => { if (confirm('Sign out on this device? Your data stays here.')) void clearAuth().then(() => { setAuth(null); setSettings({ sync: null }); }); }}><Ic n="signout" size={18} /> Sign out</button>
                : <button className="btn danger" onClick={() => setSettings({ sync: null })}><Ic n="signout" size={18} /> Disconnect</button>}
            </div>
            {aiMsg && <p className="muted" style={{ fontSize: 13 }}>{aiMsg}</p>}
          </>
        ) : authAvailable && !authReady ? (
          <Waiting text="Checking sign-in…" />
        ) : authAvailable && !auth ? (
          <SignIn error={signInErr} onToken={(v) => { setSignInErr(''); connectWithToken(v.url, v.token, v.branch).then(saveToken).catch((e: Error) => setSignInErr(e.message)); }} />
        ) : authAvailable && auth && creating ? (
          <Waiting text="Setting up your app-data repo…" />
        ) : authAvailable && auth ? (
          <>
            <p style={{ margin: '0 0 4px' }}>Signed in as <b>{auth.login}</b><br /><b>Next: choose a repo for your data.</b></p>
            {reposLoading && <Waiting text="Loading your repos…" />}
            {!reposLoading && repos && repos.length > 0 && (
              <div className="repolist">
                {repos.map((r) => <button key={r.id} className="btn" onClick={() => connectRepo(r)}><Ic n="folder" size={18} /> {r.full}<span className="selchip"><Ic n="plus" size={16} /> Select</span></button>)}
              </div>
            )}
            {!reposLoading && repos && repos.length === 0 && !repoMsg && <p className="muted" style={{ margin: 0 }}>No repos yet. Press New to create one.</p>}
            <div className="actgrid">
              {installUrl() && <a className="btn" href={installUrl()!} onClick={rememberReturn} target="_blank" rel="noreferrer"><Ic n="plus" size={18} /> Add existing</a>}
              <button className="btn" disabled={creating} onClick={() => void makeRepo()}><Ic n="plus" size={18} /> New</button>
              <button className="btn danger" onClick={() => { void clearAuth().then(() => setAuth(null)); }}><Ic n="signout" size={18} /> Sign out</button>
            </div>
            {repoMsg && <p className="err" role="alert" style={{ fontSize: 13 }}>{repoMsg}</p>}
          </>
        ) : null}
      </Sec>

      <Sec icon="mail" title="Google: calendar and Gmail">
        {!connected ? (
          <>
            <button className="gbtn" onClick={() => void googleIn()}><GoogleMark size={20} /> Sign in with Google</button>
            {msg && <p className="err" role="alert">{msg}</p>}
            <p className="muted" style={{ fontSize: 12.5, margin: '8px 0 0' }}>Shows your calendar events and your unread mail. Nothing is stored on a server. <a href="./privacy.html">Privacy</a></p>
            <details style={{ marginTop: 8 }}>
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
            {msg && <p className="err" role="alert">{msg}</p>}
            <div className="actgrid">
              <button className="btn" onClick={() => void googleIn()}><Ic n="refresh" size={18} /> Sign in again</button>
              <button className="btn danger" onClick={googleOut}><Ic n="x" size={18} /> Sign out</button>
            </div>
            <label className="inline"><input type="checkbox" checked={gmail} onChange={(e) => { G.setGmailOn(e.target.checked); setGmail(e.target.checked); googleOut(); setMsg('Sign in again to apply.'); }} />Include Gmail (read, reply, archive, delete to Trash)</label>
            {cals.length > 0 && (
              <>
                <div className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>Calendars in the day view</div>
                {cals.map((c) => <label key={c.id} className="inline"><input type="checkbox" checked={selected.includes(c.id)} onChange={() => toggleCal(c.id)} /><span className="dot" style={{ background: c.color }} />{c.name}</label>)}
                <label className="inline"><input type="checkbox" checked={settings.mirror} onChange={(e) => setSettings({ mirror: e.target.checked })} />Copy timeboxes to the first selected calendar (one way)</label>
              </>
            )}
          </>
        )}
      </Sec>

      <Sec icon="pr" title="GitHub inbox">
        <p className="muted" style={{ margin: '0 0 6px', fontSize: 13 }}>Review requests and assigned issues use your GitHub sign-in (the GitHub App needs read access to Issues and Pull requests). Or give an own token:</p>
        <label className="f">Token that can read issues and pull requests (optional)<input type="password" autoComplete="off" value={gh} onChange={(e) => { setGh(e.target.value); setGhToken(e.target.value); }} /></label>
      </Sec>

      {notif && (
        <Sec icon="clock" title="Timer notification">
          <p className="muted" style={{ margin: '0 0 8px', fontSize: 14 }}>While a timer runs, a notification shows the task, a live clock and a Stop button. {notif.granted && notif.enabled ? 'Notifications are allowed.' : 'Notifications are blocked for PlanHD, so it cannot show.'}</p>
          {!(notif.granted && notif.enabled) && <div className="actgrid"><button className="btn wide" onClick={() => askNotifications()}><Ic n="alert" size={18} /> Allow notifications</button></div>}
        </Sec>
      )}

      <Sec icon="eye" title="Tips">
        <p className="muted" style={{ margin: '0 0 8px', fontSize: 14 }}>Short how-to notes appear at the top of Inbox, Tasks and Day until you dismiss them.</p>
        <div className="actgrid"><button className="btn wide" onClick={() => { resetTips(); setMsg('Tips will show again.'); }}><Ic n="eye" size={18} /> Show tips again</button></div>
      </Sec>

      <Sec icon="download" title="Backup">
        <div className="actgrid">
          <button className="btn" onClick={exportJson}><Ic n="download" size={18} /> Export</button>
          <button className="btn" onClick={exportCsv}><Ic n="download" size={18} /> Time (CSV)</button>
          <label className="btn" style={{ margin: 0 }}><Ic n="upload" size={18} /> Import<input type="file" accept="application/json" className="sr" onChange={(e) => void importJson(e.target.files?.[0])} /></label>
        </div>
      </Sec>
      <p className="muted" style={{ fontSize: 12, margin: '18px 4px' }}><Wordmark size={14} /> · App {__BUILD__}{shell ? ` · Shell ${shell}` : ''} · <a href="./privacy.html">Privacy</a> · <a href="./terms.html">Terms</a> · <a href="./licenses.txt">Licences</a></p>
    </div>
  );
}
