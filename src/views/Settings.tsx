import { useEffect, useState, type ReactNode } from 'react';
import { useStore } from '../store';
import { COLORS, liveList, mergeState, sanitizeState, type Color } from '../model';
import { GithubMark, GoogleMark, Ic, type IconName } from '../icons';
import { ColorPick, IconBtn, resetTips } from '../ui';
import { Mascot, Wordmark } from '../brand/mascot';
import { authAvailable, clearAuth, installUrl, listRepos, loadAuth, rememberReturn, startSignIn, type AuthState, type RepoChoice } from '../auth';
import { configured } from '../sync';
import { BRAND } from '../brand';
import * as G from '../google';
import { ghToken, setGhToken } from '../github';
import { aiBrief } from '../aiBrief';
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
  const [repos, setRepos] = useState<RepoChoice[]>([]);
  const [token, setToken] = useState(settings.sync?.token ?? '');
  const [repo, setRepo] = useState(settings.sync?.repo ?? '');
  const [branch, setBranch] = useState(settings.sync?.branch ?? '');
  const [gid, setGid] = useState(G.clientId());
  const [gh, setGh] = useState(ghToken());
  const [cals, setCals] = useState<G.CalInfo[]>([]);
  const [msg, setMsg] = useState(() => { const m = ssGet('google-error') ?? ''; ssSet('google-error', ''); return m; });
  const [aiMsg, setAiMsg] = useState('');
  const [connected, setConnected] = useState(G.wasConnected());
  const [gmail, setGmail] = useState(G.gmailOn());
  const [signInErr, setSignInErr] = useState(() => { const m = ssGet('signin-error') ?? ''; ssSet('signin-error', ''); return m; });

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
  const importJson = async (f: File | undefined) => {
    if (!f) return;
    try { replace(mergeState(s, sanitizeState(JSON.parse(await f.text())))); setMsg('Imported and merged.'); }
    catch { setMsg('That file is not a planhd export.'); }
  };

  return (
    <div className="set">
      <section className="sec" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <Mascot team={settings.team} size={64} animate label="PlanHD mascot" />
        <div><Wordmark size={26} /><div className="muted" style={{ fontSize: 13 }}>Tasks, time and inbox in one calm day.</div></div>
      </section>

      <Sec icon="flag" title="Team">
        <p className="muted" style={{ margin: '0 0 10px', fontSize: 14 }}>Picks the mascot and the main colour of the app. Mouse is blue, fox is Flexoki orange.</p>
        <div className="teams">
          {([['mouse', 'Team mouse', 'Blue', 'var(--blue)'], ['fox', 'Team fox', 'Orange', 'var(--orange)']] as const).map(([k, n, c, v]) => (
            <button key={k} className="team" aria-pressed={settings.team === k} onClick={() => setSettings({ team: k })} style={{ '--accent': v } as React.CSSProperties}>
              <Mascot team={k} size={84} /><b>{n}</b><small>{c}</small>
            </button>
          ))}
        </div>
      </Sec>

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
        <p className="muted" style={{ margin: '0 0 8px', fontSize: 13 }}>Your data is saved to a <b>private</b> GitHub repo you own, in the <code>{BRAND.folder}/</code> folder, so every device stays in step.</p>
        {configured(settings.sync) ? (
          <>
            <div className="syncsum">
              <span className="ico"><Ic n="folder" size={22} /></span>
              <div>
                <div>Syncing with <b>{settings.sync.repo}</b></div>
                {settings.sync.viaGitHub && auth && <div className="muted" style={{ fontSize: 12.5 }}>Signed in as <b>{auth.login}</b></div>}
              </div>
            </div>
            <p className={`status ${state}`} role="status"><Ic n={state === 'ok' ? 'check' : state === 'error' ? 'alert' : state === 'syncing' ? 'refresh' : 'cloud'} size={16} />{state === 'syncing' ? 'Syncing…' : state === 'idle' ? 'Waiting…' : sync_.msg}</p>
            <div className="actgrid">
              <button className="btn" onClick={() => void sync()} disabled={demo || sync_.busy}><Ic n="refresh" size={18} /> Sync now</button>
              <button className="btn" onClick={() => void copyAi()}><Ic n="send" size={18} /> Copy for AI</button>
              <button className="btn" onClick={() => setSettings({ sync: null })}><Ic n="folder" size={18} /> Choose another repo</button>
              {settings.sync.viaGitHub
                ? <button className="btn danger" onClick={() => { if (confirm('Sign out of GitHub on this device? Your data stays here.')) void clearAuth().then(() => { setAuth(null); setSettings({ sync: null }); }); }}><Ic n="x" size={18} /> Sign out</button>
                : <button className="btn danger" onClick={() => setSettings({ sync: null })}><Ic n="x" size={18} /> Disconnect</button>}
            </div>
            {aiMsg && <p className="muted" style={{ fontSize: 13 }}>{aiMsg}</p>}
          </>
        ) : authAvailable && !auth ? (
          <>
            <button className="ghbtn" onClick={() => { setSignInErr(''); void startSignIn().catch((e) => setSignInErr(e instanceof Error ? e.message : String(e))); }}><GithubMark size={20} /> Sign in with GitHub</button>
            {signInErr && <p className="err" role="alert">{signInErr}</p>}
          </>
        ) : authAvailable && auth ? (
          <>
            <p style={{ margin: '0 0 4px' }}>Signed in as <b>{auth.login}</b>. Pick the repo for your data:</p>
            <div className="repolist">
              {repos.map((r) => <button key={r.full} className="btn" onClick={() => connectRepo(r)}><Ic n="folder" size={18} /> {r.full}</button>)}
              {!repos.length && <p className="muted" style={{ margin: 0 }}>No repos yet. Add one below.</p>}
            </div>
            <div className="actgrid">
              <a className="btn" href={installUrl()} onClick={rememberReturn} target="_blank" rel="noreferrer"><Ic n="plus" size={18} /> Add existing</a>
              <button className="btn danger" onClick={() => { void clearAuth().then(() => setAuth(null)); }}><Ic n="x" size={18} /> Sign out</button>
            </div>
          </>
        ) : null}
        {!configured(settings.sync) && (
          <details style={{ marginTop: 10 }}>
            <summary>Advanced: connect with a token</summary>
            <label className="f">Repository (owner/name)<input autoComplete="off" autoCorrect="off" data-lpignore="true" data-1p-ignore placeholder="owner/name" value={repo} onChange={(e) => setRepo(e.target.value)} /></label>
            <label className="f">Branch (empty for default)<input autoComplete="off" autoCorrect="off" data-lpignore="true" data-1p-ignore value={branch} onChange={(e) => setBranch(e.target.value)} /></label>
            <label className="f">Fine-grained token (contents read and write on that repo)<input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} /></label>
            <button className="btn pri" onClick={() => saveSync(false)} disabled={!token.trim()}>Connect</button>
          </details>
        )}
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

      <Sec icon="eye" title="Tips">
        <p className="muted" style={{ margin: '0 0 8px', fontSize: 14 }}>Short how-to notes appear at the top of Inbox, Tasks and Day until you dismiss them.</p>
        <div className="actgrid"><button className="btn wide" onClick={() => { resetTips(); setMsg('Tips will show again.'); }}><Ic n="eye" size={18} /> Show tips again</button></div>
      </Sec>

      <Sec icon="download" title="Backup">
        <div className="actgrid">
          <button className="btn" onClick={exportJson}><Ic n="download" size={18} /> Export</button>
          <label className="btn" style={{ margin: 0 }}><Ic n="upload" size={18} /> Import<input type="file" accept="application/json" className="sr" onChange={(e) => void importJson(e.target.files?.[0])} /></label>
        </div>
      </Sec>
      <p className="muted" style={{ fontSize: 12, margin: '18px 4px' }}><Wordmark size={14} /> · Version {__BUILD__} · <a href="./privacy.html">Privacy</a> · <a href="./terms.html">Terms</a></p>
    </div>
  );
}
