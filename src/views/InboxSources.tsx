import { useEffect, useRef, useState } from 'react';
import { createSignIn } from 'git-as-backend/signin-ui';
import { HostIcon } from '../icons';
import { IconBtn, Sheet } from '../controls';
import { providers } from '../auth';
import { BRAND } from '../brand';
import { accounts, addToken, hiddenStorageAccount, hostLabel, removeAccount, restoreStorageAccount, serverOf, startInboxSignIn, type Acct, type Host } from '../inbox';
import { ssGet, ssSet } from '../storage';

const WHERE = { storage: 'sync account', signin: 'signed in', token: 'token' } as const;
const DEFAULTS: Record<Host, string> = { github: 'github.com', gitlab: 'gitlab.com', codeberg: 'codeberg.org' };

// The mark of a source: its host's, or the generic one for a server of your own.
const markOf = (a: Acct) => (a.server && new URL(serverOf(a)).host !== DEFAULTS[a.host] ? 'git' : a.host);

function AddSheet({ hidden, onClose }: { hidden: Acct | null; onClose: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const ui = useRef<ReturnType<typeof createSignIn> | null>(null);
  const [tokenOpen, setTokenOpen] = useState(false);
  const [kind, setKind] = useState<Host>('github');
  const [server, setServer] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    const c = createSignIn({ providers, onProvider: (id) => { c.setError(''); void startInboxSignIn(id).catch((e: Error) => c.setError(e.message)); } });
    ui.current = c;
    host.current!.append(c.el);
    return () => c.destroy();
  }, []);
  const add = async () => {
    setBusy(true); setErr('');
    try { await addToken({ host: kind, server: kind === 'github' ? undefined : server, token }); onClose(); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };
  const hint = { github: 'A token that can read Issues and Pull requests (fine-grained, or classic with repo).', gitlab: 'A token with the read_api scope.', codeberg: 'A token with read access to issues and repositories (read:issue, read:repository).' }[kind];
  return (
    <Sheet title="Add a git inbox source" onClose={onClose}>
      <div className="row" style={{ marginBottom: 8 }}><b style={{ flex: 1 }}>Add a git inbox source</b><IconBtn n="x" label="Close" onClick={onClose} /></div>
      <p className="muted" style={{ margin: '0 0 10px', fontSize: 13 }}>Pick the host. A host signs in whoever is logged in there, so switch accounts on the host first to add a second one, or use a token. Several tokens can be added.</p>
      {hidden && <button className="gab-btn" style={{ marginBottom: 10 }} onClick={() => { restoreStorageAccount(); onClose(); }}><HostIcon host={hidden.host} size={22} /> Use your sync account ({hidden.login})</button>}
      <div ref={host} />
      <div className="gab-signin" style={{ marginTop: 10 }}>
        <div className={`gab-tok${tokenOpen ? ' open' : ''}`}>
          <button type="button" className="gab-btn" aria-expanded={tokenOpen} onClick={() => setTokenOpen(!tokenOpen)}>
            <HostIcon host="git" size={22} /> Sign in with access token
            <svg className="gab-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
          {tokenOpen && (
            <div className="gab-adv">
              <p>{hint} It stays on this device.{BRAND.tokenGuide && <> <a href={BRAND.tokenGuide} target="_blank" rel="noreferrer">How to create a token</a></>}</p>
              <label>Host
                <select value={kind} onChange={(e) => setKind(e.target.value as Host)}>
                  <option value="github">GitHub</option><option value="gitlab">GitLab</option><option value="codeberg">Codeberg, Forgejo or Gitea</option>
                </select>
              </label>
              {kind !== 'github' && <label>Server address, empty for {DEFAULTS[kind]}<input value={server} onChange={(e) => setServer(e.target.value)} placeholder={`https://${DEFAULTS[kind]}`} autoCapitalize="off" autoComplete="off" spellCheck={false} /></label>}
              <label>Access token<input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} /></label>
              <button type="button" className="gab-connect" onClick={() => void add()} disabled={!token.trim() || busy}>{busy ? 'Checking…' : 'Add'}</button>
              {err && <p className="gab-error" role="alert">{err}</p>}
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}

// The git accounts behind the inbox, in the same style as the sync sign-in: a + to add, then each account with its host's mark, its name and a cross.
export function InboxSources() {
  const [list, setList] = useState<Acct[]>([]);
  const [hidden, setHidden] = useState<Acct | null>(null);
  const [adding, setAdding] = useState(false);
  const [msg] = useState(() => { const m = ssGet('inbox-error') ?? ''; ssSet('inbox-error', ''); return m; });
  const refresh = () => { void accounts().then(setList); void hiddenStorageAccount().then(setHidden); };
  useEffect(() => {
    refresh();
    window.addEventListener('planhd:inbox', refresh);
    return () => window.removeEventListener('planhd:inbox', refresh);
  }, []);
  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}>
        <span className="muted" style={{ flex: 1, fontSize: 13 }}>Accounts whose review requests and assigned issues fill the inbox.</span>
        <IconBtn n="plus" label="Add a git inbox source" className="fill" onClick={() => setAdding(true)} />
      </div>
      {msg && <p className="err" role="alert">{msg}</p>}
      {list.length === 0 && <p className="muted" style={{ margin: '4px 0', fontSize: 13 }}>No source yet. Tap + to add one.</p>}
      {list.map((a) => (
        <div key={a.id} className="prow srcrow">
          <span className="srcmark"><HostIcon host={markOf(a)} size={22} /></span>
          <span className="srcname"><b>{a.login}</b><small>{hostLabel(a)} · {WHERE[a.source]}</small></span>
          <IconBtn n="x" label={`Remove ${a.login}`} onClick={() => { if (a.source === 'storage' || confirm(`Remove ${a.login} from the inbox?`)) void removeAccount(a.id); }} />
        </div>
      ))}
      {adding && <AddSheet hidden={hidden} onClose={() => { setAdding(false); refresh(); }} />}
    </>
  );
}
