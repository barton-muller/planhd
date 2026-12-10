import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { COLORS, emptyState, liveList, mergeState, type Color, type State } from '../model';
import { cvar } from '../ui';
import { authAvailable, clearAuth, listRepos, loadAuth, startSignIn, type AuthState } from '../auth';
import { BRAND } from '../brand';
import * as G from '../google';
import { ghToken, setGhToken } from '../github';

export function Settings() {
  const { s, settings, setSettings, put, remove, sync, sync_, demo, replace } = useStore();
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [repos, setRepos] = useState<string[]>([]);
  const [token, setToken] = useState(settings.sync?.token ?? '');
  const [repo, setRepo] = useState(settings.sync?.repo ?? BRAND.defaultRepo);
  const [branch, setBranch] = useState(settings.sync?.branch ?? '');
  const [gid, setGid] = useState(G.clientId());
  const [gh, setGh] = useState(ghToken());
  const [cals, setCals] = useState<G.CalInfo[]>([]);
  const [msg, setMsg] = useState('');
  const [connected, setConnected] = useState(G.wasConnected());

  useEffect(() => {
    loadAuth().then((a) => { setAuth(a); if (a) listRepos().then((r) => setRepos(r.map((x) => x.full))).catch(() => {}); }).catch(() => {});
  }, []);
  useEffect(() => { if (connected && G.clientId()) G.listCalendars().then(setCals).catch((e) => setMsg(String(e.message ?? e))); }, [connected]);

  const saveSync = (viaGitHub: boolean) => {
    setSettings({ sync: { repo: repo.trim(), branch: branch.trim(), token: viaGitHub ? '' : token.trim(), viaGitHub } });
    setTimeout(() => void sync(), 0);
  };
  const connect = async () => {
    setMsg('');
    try { G.setClientId(gid); await G.token(true); setConnected(true); setMsg('Connected.'); }
    catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
  };
  const selected = settings.cals.length ? settings.cals : cals.filter((c) => c.primary).map((c) => c.id);
  const toggleCal = (id: string) => setSettings({ cals: selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id] });
  const exportJson = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' }));
    a.download = `planhd-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  const importJson = async (f: File | undefined) => {
    if (!f) return;
    try { replace(mergeState(s, { ...emptyState(), ...(JSON.parse(await f.text()) as State) })); setMsg('Imported and merged.'); }
    catch { setMsg('That file is not a planhd export.'); }
  };

  return (
    <div className="set">
      <h2>Appearance</h2>
      <label>Theme
        <select value={settings.theme} onChange={(e) => setSettings({ theme: e.target.value as 'system' | 'light' | 'dark' })}>
          <option value="system">Follow system</option><option value="light">Light</option><option value="dark">Dark</option>
        </select>
      </label>

      <h2>Sync to your data repo</h2>
      <p className="muted" style={{ margin: '0 0 8px' }}>Data is stored as JSON in the <code>{BRAND.folder}/</code> folder of a private repo. {sync_.msg}</p>
      <label>Repository (owner/name)<input value={repo} onChange={(e) => setRepo(e.target.value)} /></label>
      <label>Branch (empty for default)<input value={branch} onChange={(e) => setBranch(e.target.value)} /></label>
      {authAvailable && (
        <div className="row" style={{ margin: '8px 0' }}>
          {auth ? <><span>Signed in as <b>{auth.login}</b></span><button className="btn sm" onClick={() => saveSync(true)}>Use GitHub sign-in</button><button className="btn sm ghost" onClick={() => { void clearAuth().then(() => setAuth(null)); }}>Sign out</button></>
            : <button className="btn" onClick={() => void startSignIn()}>Sign in with GitHub</button>}
        </div>
      )}
      {repos.length > 0 && <div className="row">{repos.map((r) => <button key={r} className="chip" aria-pressed={repo === r} onClick={() => setRepo(r)}>{r}</button>)}</div>}
      <label>Or a fine-grained access token (contents read and write on that one repo)<input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} /></label>
      <div className="row"><button className="btn" onClick={() => saveSync(false)} disabled={!token.trim()}>Save token and sync</button><button className="btn" onClick={() => void sync()} disabled={demo || sync_.busy}>Sync now</button>{settings.sync && <button className="btn sm ghost" onClick={() => setSettings({ sync: null })}>Disconnect</button>}</div>

      <h2>Google (Gmail and Calendar)</h2>
      <label>OAuth client ID<input value={gid} onChange={(e) => setGid(e.target.value)} placeholder="1234-abc.apps.googleusercontent.com" /></label>
      <div className="row"><button className="btn pri" onClick={() => void connect()} disabled={!gid.trim()}>{connected ? 'Reconnect' : 'Connect'}</button>{connected && <button className="btn sm ghost" onClick={() => { G.disconnect(); setConnected(false); setCals([]); }}>Disconnect</button>}</div>
      {msg && <p role="status">{msg}</p>}
      <details style={{ margin: '8px 0' }}>
        <summary>How to get a client ID (5 minutes, once)</summary>
        <ol className="muted">
          <li>Google Cloud console: create a project, enable the Google Calendar API and Gmail API.</li>
          <li>OAuth consent screen: External, leave in Testing, add your own address as a test user.</li>
          <li>Credentials: OAuth client ID, type Web application, authorised JavaScript origin <code>{location.origin}</code>.</li>
          <li>Paste the client ID above. In Testing mode Google may ask you to reconnect about weekly.</li>
        </ol>
      </details>
      {cals.length > 0 && (
        <>
          <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>Calendars shown in the planner</div>
          {cals.map((c) => <label key={c.id} className="inline"><input type="checkbox" checked={selected.includes(c.id)} onChange={() => toggleCal(c.id)} /><span className="dot" style={{ background: c.color }} />{c.name}</label>)}
          <label className="inline"><input type="checkbox" checked={settings.mirror} onChange={(e) => setSettings({ mirror: e.target.checked })} />Mirror timeboxes to the first selected calendar (one way)</label>
        </>
      )}

      <h2>GitHub inbox</h2>
      <label>Token for review requests and assigned issues (read access to issues and pull requests)<input type="password" autoComplete="off" value={gh} onChange={(e) => { setGh(e.target.value); setGhToken(e.target.value); }} /></label>

      <h2>Projects</h2>
      {liveList(s.projects).sort((a, b) => a.name.localeCompare(b.name)).map((p) => (
        <div key={p.id} className="row" style={{ margin: '6px 0' }}>
          <input aria-label="Project name" value={p.name} onChange={(e) => put('projects', { id: p.id, name: e.target.value })} />
          <div className="swatches" role="group" aria-label={`Colour of ${p.name}`}>
            {COLORS.map((c) => <button key={c} style={{ '--c': cvar(c) } as React.CSSProperties} aria-label={c} aria-pressed={p.color === c} onClick={() => put('projects', { id: p.id, color: c })} />)}
          </div>
          <button className="btn sm ghost" onClick={() => remove('projects', p.id)}>Delete</button>
        </div>
      ))}
      <button className="btn sm" onClick={() => put('projects', { name: 'New project', color: COLORS[liveList(s.projects).length % 8] as Color })}>+ Project</button>

      <h2>Data</h2>
      <div className="row"><button className="btn" onClick={exportJson}>Export JSON</button><label className="btn" style={{ margin: 0 }}>Import JSON<input type="file" accept="application/json" className="sr" onChange={(e) => void importJson(e.target.files?.[0])} /></label></div>
      <p className="muted" style={{ fontSize: 12 }}>Everything is also kept on this device and works offline.</p>
    </div>
  );
}
