import { useEffect, useState } from 'react';
import { Ic, GithubMark } from '../icons';
import { IconBtn } from '../ui';
import { accounts, addToken, removeAccount, setOn, startInboxSignIn, type Acct } from '../inbox';
import { ssGet, ssSet } from '../storage';

const WHERE = { storage: 'your sync account', signin: 'signed in', token: 'token' } as const;

// Pool review requests and assigned issues from several GitHub accounts. The sync account is listed on its own.
export function InboxAccounts() {
  const [list, setList] = useState<Acct[]>([]);
  const [msg, setMsg] = useState(() => { const m = ssGet('inbox-error') ?? ''; ssSet('inbox-error', ''); return m; });
  const [adding, setAdding] = useState(false);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = () => void accounts().then(setList);
  useEffect(() => {
    refresh();
    window.addEventListener('planhd:inbox', refresh);
    return () => window.removeEventListener('planhd:inbox', refresh);
  }, []);
  const add = async () => {
    setBusy(true); setMsg('');
    try { await addToken(token); setToken(''); setAdding(false); }
    catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };
  return (
    <>
      <p className="muted" style={{ margin: '0 0 8px', fontSize: 13 }}>Review requests and assigned issues and pull requests from these GitHub accounts, pooled in one inbox. The account you sync with is here already. GitHub signs in whoever is logged in on github.com, so switch accounts there first, or use a token (read access to Issues and Pull requests).</p>
      {list.length === 0 && <p className="muted" style={{ margin: '0 0 8px', fontSize: 13 }}>No account yet. Sign in with GitHub below, or add a token.</p>}
      {list.map((a) => (
        <div key={a.id} className="prow">
          <label className="inline" style={{ flex: 1, minWidth: 0 }}>
            <input type="checkbox" checked={a.on} onChange={(e) => setOn(a.id, e.target.checked)} />
            <b style={{ overflowWrap: 'anywhere' }}>{a.login}</b><span className="muted" style={{ fontSize: 12.5 }}>{WHERE[a.source]}</span>
          </label>
          {a.source !== 'storage' && <IconBtn n="trash" label={`Remove ${a.login}`} onClick={() => { if (confirm(`Remove ${a.login} from the inbox?`)) void removeAccount(a.id); }} />}
        </div>
      ))}
      {msg && <p className="err" role="alert">{msg}</p>}
      <div className="actgrid">
        <button className="btn" onClick={() => { setMsg(''); void startInboxSignIn().catch((e) => setMsg(e instanceof Error ? e.message : String(e))); }}><GithubMark size={18} /> Sign in with GitHub</button>
        <button className="btn" onClick={() => setAdding(!adding)} aria-expanded={adding}><Ic n="plus" size={18} /> Use a token</button>
      </div>
      {adding && (
        <div style={{ marginTop: 8 }}>
          <label className="f">Token<input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} /></label>
          <button className="btn pri" onClick={() => void add()} disabled={!token.trim() || busy}>{busy ? 'Checking…' : 'Add account'}</button>
        </div>
      )}
    </>
  );
}
