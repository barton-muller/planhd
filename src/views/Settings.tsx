import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { COLORS, emptyState, liveList, mergeState, type Color, type State } from '../model';
import { Ic } from '../icons';
import { ColorPick, IconBtn } from '../ui';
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
  const themes = [['system', 'monitor', 'Follow system'], ['light', 'sun', 'Light'], ['dark', 'moon', 'Dark']] as const;

  return (
    <div className="set">
      <h2>Theme</h2>
      <div className="seg" role="group" aria-label="Theme">
        {themes.map(([k, icon, l]) => <button key={k} aria-pressed={settings.theme === k} aria-label={l} title={l} onClick={() => setSettings({ theme: k })}><Ic n={icon} size={18} /></button>)}
      </div>

      <h2>Projects</h2>
      {liveList(s.projects).sort((a, b) => a.name.localeCompare(b.name)).map((p) => (
        <div key={p.id} className="prow">
          <ColorPick name={p.name} value={p.color} onChange={(color) => put('projects', { id: p.id, color })} />
          <input aria-label="Project name" value={p.name} onChange={(e) => put('projects', { id: p.id, name: e.target.value })} />
          <IconBtn n="trash" label={`Delete ${p.name}`} onClick={() => remove('projects', p.id)} />
        </div>
      ))}
      <IconBtn n="plus" label="New project" className="fill" onClick={() => put('projects', { name: 'New project', color: COLORS[liveList(s.projects).length % 8] as Color })} />

      <h2>Sync</h2>
      <p className="muted" style={{ margin: '0 0 6px', fontSize: 13 }}>JSON in the <code>{BRAND.folder}/</code> folder of a private repo. {sync_.msg}</p>
      <label className="f">Repository<input value={repo} onChange={(e) => setRepo(e.target.value)} /></label>
      <label className="f">Branch (empty for default)<input value={branch} onChange={(e) => setBranch(e.target.value)} /></label>
      {authAvailable && (
        <div className="row" style={{ margin: '8px 0' }}>
          {auth ? <><span>Signed in as <b>{auth.login}</b></span><button className="btn" onClick={() => saveSync(true)}>Use sign-in</button><button className="btn" onClick={() => { void clearAuth().then(() => setAuth(null)); }}>Sign out</button></>
            : <button className="btn" onClick={() => void startSignIn()}>Sign in with GitHub</button>}
        </div>
      )}
      {repos.length > 0 && <div className="row">{repos.map((r) => <button key={r} className="chip" aria-pressed={repo === r} onClick={() => setRepo(r)}>{r}</button>)}</div>}
      <label className="f">Or a fine-grained token (contents read and write on that repo)<input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} /></label>
      <div className="row"><button className="btn pri" onClick={() => saveSync(false)} disabled={!token.trim()}>Save token</button><button className="btn" onClick={() => void sync()} disabled={demo || sync_.busy}>Sync now</button>{settings.sync && <button className="btn" onClick={() => setSettings({ sync: null })}>Disconnect</button>}</div>

      <h2>Google</h2>
      <label className="f">OAuth client ID<input value={gid} onChange={(e) => setGid(e.target.value)} placeholder="1234-abc.apps.googleusercontent.com" /></label>
      <div className="row"><button className="btn pri" onClick={() => void connect()} disabled={!gid.trim()}>{connected ? 'Reconnect' : 'Connect'}</button>{connected && <button className="btn" onClick={() => { G.disconnect(); setConnected(false); setCals([]); }}>Disconnect</button>}</div>
      {msg && <p role="status">{msg}</p>}
      <details style={{ margin: '8px 0' }}>
        <summary>How to get a client ID</summary>
        <ol className="muted">
          <li>Google Cloud console: create a project, enable the Google Calendar API and Gmail API.</li>
          <li>OAuth consent screen: External, Testing, add your address as a test user.</li>
          <li>Credentials: OAuth client ID, Web application, authorised JavaScript origin <code>{location.origin}</code>.</li>
          <li>Paste it above. In Testing mode Google may ask you to reconnect about weekly.</li>
        </ol>
      </details>
      {cals.length > 0 && (
        <>
          <div className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>Calendars in the day view</div>
          {cals.map((c) => <label key={c.id} className="inline"><input type="checkbox" checked={selected.includes(c.id)} onChange={() => toggleCal(c.id)} /><span className="dot" style={{ background: c.color }} />{c.name}</label>)}
          <label className="inline"><input type="checkbox" checked={settings.mirror} onChange={(e) => setSettings({ mirror: e.target.checked })} />Copy timeboxes to the first selected calendar (one way)</label>
        </>
      )}

      <h2>GitHub inbox</h2>
      <label className="f">Token that can read issues and pull requests<input type="password" autoComplete="off" value={gh} onChange={(e) => { setGh(e.target.value); setGhToken(e.target.value); }} /></label>

      <h2>Data</h2>
      <div className="row"><button className="btn" onClick={exportJson}>Export JSON</button><label className="btn" style={{ margin: 0 }}>Import JSON<input type="file" accept="application/json" className="sr" onChange={(e) => void importJson(e.target.files?.[0])} /></label></div>
    </div>
  );
}
