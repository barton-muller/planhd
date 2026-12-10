import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { COLORS, emptyState, liveList, mergeState, type Color, type State } from '../model';
import { Ic } from '../icons';
import { ColorPick, IconBtn } from '../ui';
import { authAvailable, clearAuth, installUrl, listRepos, loadAuth, rememberReturn, startSignIn, type AuthState, type RepoChoice } from '../auth';
import { configured } from '../sync';
import { BRAND } from '../brand';
import * as G from '../google';
import { ghToken, setGhToken } from '../github';

export function Settings() {
  const { s, settings, setSettings, put, remove, sync, sync_, demo, replace } = useStore();
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [repos, setRepos] = useState<RepoChoice[]>([]);
  const [token, setToken] = useState(settings.sync?.token ?? '');
  const [repo, setRepo] = useState(settings.sync?.repo ?? BRAND.defaultRepo);
  const [branch, setBranch] = useState(settings.sync?.branch ?? '');
  const [gid, setGid] = useState(G.clientId());
  const [gh, setGh] = useState(ghToken());
  const [cals, setCals] = useState<G.CalInfo[]>([]);
  const [msg, setMsg] = useState('');
  const [connected, setConnected] = useState(G.wasConnected());
  const [gmail, setGmail] = useState(G.gmailOn());

  useEffect(() => {
    loadAuth().then((a) => { setAuth(a); if (a) listRepos().then(setRepos).catch(() => {}); }).catch(() => {});
  }, []);
  useEffect(() => { if (connected && G.clientId()) G.listCalendars().then(setCals).catch((e) => setMsg(String(e.message ?? e))); }, [connected]);

  const saveSync = (viaGitHub: boolean) => {
    setSettings({ sync: { repo: repo.trim(), branch: branch.trim(), token: viaGitHub ? '' : token.trim(), viaGitHub } });
    setTimeout(() => void sync(), 0);
  };
  const connectRepo = (r: RepoChoice) => {
    setSettings({ sync: { repo: r.full, branch: r.branch, token: '', viaGitHub: true } });
    setTimeout(() => void sync(), 0);
  };
  const state = sync_.busy ? 'syncing' : !sync_.msg ? 'idle' : sync_.msg.startsWith('Synced') ? 'ok' : 'error';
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
      <p className="muted" style={{ margin: '0 0 8px', fontSize: 13 }}>Your data is saved to a <b>private</b> GitHub repo you own, in the <code>{BRAND.folder}/</code> folder, so every device stays in step.</p>
      {configured(settings.sync) ? (
        <>
          <div className="syncsum">
            <Ic n="folder" size={22} />
            <div>
              <div>Syncing with <b>{settings.sync.repo}</b></div>
              {settings.sync.viaGitHub && auth && <div className="muted" style={{ fontSize: 12.5 }}>Signed in as <b>{auth.login}</b></div>}
            </div>
          </div>
          <p className={`status ${state}`} role="status"><Ic n={state === 'ok' ? 'check' : state === 'error' ? 'alert' : state === 'syncing' ? 'refresh' : 'cloud'} size={16} />{state === 'syncing' ? 'Syncing…' : state === 'idle' ? 'Waiting…' : sync_.msg}</p>
          <div className="row">
            <button className="btn" onClick={() => void sync()} disabled={demo || sync_.busy}><Ic n="refresh" size={16} /> Sync now</button>
            <button className="btn" onClick={() => setSettings({ sync: null })}><Ic n="folder" size={16} /> Choose another repo</button>
            {settings.sync.viaGitHub && <button className="btn" onClick={() => { void clearAuth().then(() => { setAuth(null); setSettings({ sync: null }); }); }}><Ic n="x" size={16} /> Sign out</button>}
          </div>
        </>
      ) : authAvailable && !auth ? (
        <button className="btn pri" onClick={() => void startSignIn()}>Sign in with GitHub</button>
      ) : authAvailable && auth ? (
        <>
          <p style={{ margin: '0 0 6px' }}>Signed in as <b>{auth.login}</b>. Pick the repo for your data:</p>
          {repos.map((r) => <button key={r.full} className="mi row-btn" onClick={() => connectRepo(r)}><Ic n="folder" size={18} />{r.full}</button>)}
          {!repos.length && <p className="muted">No repos yet. Add one below.</p>}
          <div className="row" style={{ marginTop: 8 }}>
            <a className="btn" href={installUrl()} onClick={rememberReturn} target="_blank" rel="noreferrer"><Ic n="plus" size={16} /> Add existing repo</a>
            <button className="btn" onClick={() => { void clearAuth().then(() => setAuth(null)); }}><Ic n="x" size={16} /> Sign out</button>
          </div>
        </>
      ) : null}
      {!configured(settings.sync) && (
        <details style={{ marginTop: 10 }}>
          <summary>Advanced: connect with a token</summary>
          <label className="f">Repository (owner/name)<input value={repo} onChange={(e) => setRepo(e.target.value)} /></label>
          <label className="f">Branch (empty for default)<input value={branch} onChange={(e) => setBranch(e.target.value)} /></label>
          <label className="f">Fine-grained token (contents read and write on that repo)<input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} /></label>
          <button className="btn pri" onClick={() => saveSync(false)} disabled={!token.trim()}>Connect</button>
        </details>
      )}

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
      <label className="inline"><input type="checkbox" checked={gmail} onChange={(e) => { G.setGmailOn(e.target.checked); setGmail(e.target.checked); setConnected(false); setCals([]); setMsg('Press Connect again to apply.'); }} />Gmail for triage: read, reply, archive, delete to Trash (needs the Gmail API enabled)</label>
      {cals.length > 0 && (
        <>
          <div className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>Calendars in the day view</div>
          {cals.map((c) => <label key={c.id} className="inline"><input type="checkbox" checked={selected.includes(c.id)} onChange={() => toggleCal(c.id)} /><span className="dot" style={{ background: c.color }} />{c.name}</label>)}
          <label className="inline"><input type="checkbox" checked={settings.mirror} onChange={(e) => setSettings({ mirror: e.target.checked })} />Copy timeboxes to the first selected calendar (one way)</label>
        </>
      )}

      <h2>GitHub inbox</h2>
      <p className="muted" style={{ margin: '0 0 6px', fontSize: 13 }}>Optional. Without a token, planhd uses your GitHub sign-in, which needs read access to Issues and Pull requests on the GitHub App and the app installed on those repos.</p>
      <label className="f">Own token that can read issues and pull requests<input type="password" autoComplete="off" value={gh} onChange={(e) => { setGh(e.target.value); setGhToken(e.target.value); }} /></label>

      <h2>Data</h2>
      <div className="row"><button className="btn" onClick={exportJson}>Export JSON</button><label className="btn" style={{ margin: 0 }}>Import JSON<input type="file" accept="application/json" className="sr" onChange={(e) => void importJson(e.target.files?.[0])} /></label></div>
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>Version {__BUILD__} · <a href="./privacy.html">Privacy</a> · <a href="./terms.html">Terms</a></p>
    </div>
  );
}
