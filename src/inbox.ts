import { createAuth, type ProviderId } from 'git-as-backend/auth';
import { BRAND } from './brand';
import { lsGet, lsSet, ssGet, ssSet } from './storage';
import { freshAccess, loadAuth, rememberReturn, browserOptions } from './auth';

// The git accounts whose review requests and assigned items fill the inbox, on GitHub, GitLab, and Codeberg or any Forgejo or Gitea server.
// The account you sync with is listed on its own; more are added by signing in again (each kept apart from the sync sign-in) or with a token.
// Kept on this device only.
export type Host = ProviderId;   // 'github' | 'gitlab' | 'codeberg' (the last also stands for any Forgejo or Gitea server)
export interface Acct { id: string; source: 'storage' | 'signin' | 'token'; host: Host; server?: string; login: string; token?: string }

const KEY = 'inboxaccts';
const STORAGE_ID = 'storage';
const DEFAULT_SERVER: Record<Host, string> = { github: 'https://github.com', gitlab: 'https://gitlab.com', codeberg: 'https://codeberg.org' };
const changed = () => window.dispatchEvent(new Event('planhd:inbox'));

export const serverOf = (a: Pick<Acct, 'host' | 'server'>) => (a.server || DEFAULT_SERVER[a.host]).replace(/\/+$/, '');
export const hostLabel = (a: Pick<Acct, 'host' | 'server'>) => {
  const h = new URL(serverOf(a)).host;
  return h === new URL(DEFAULT_SERVER[a.host]).host ? { github: 'GitHub', gitlab: 'GitLab', codeberg: 'Codeberg' }[a.host] : h;
};

const saved = (): Acct[] => {
  try {
    const v = JSON.parse(lsGet(KEY) ?? '[]') as Partial<Acct>[];
    // Entries from before accounts had a host were GitHub tokens; an old sign-in entry without one cannot be used and is dropped.
    return (Array.isArray(v) ? v : []).flatMap((a) => (a && typeof a.id === 'string' && (a.source === 'token' || (a.source === 'signin' && a.host)) ? [{ ...a, host: a.host ?? 'github' } as Acct] : []));
  } catch { return []; }
};
const save = (list: Acct[]) => { lsSet(KEY, JSON.stringify(list)); changed(); };

// A token typed in Settings before accounts existed becomes the first account.
function migrate() {
  const old = lsGet('ghinbox');
  if (old && !lsGet(KEY)) lsSet(KEY, JSON.stringify([{ id: 't0', source: 'token', host: 'github', login: 'token', token: old }]));
  if (old) { try { localStorage.removeItem('planhd:ghinbox'); } catch { /* ignore */ } }
}

// One sign-in object per added account, with its own storage, so several accounts never share a sign-in.
const authFor = (slot: string) => {
  const app = browserOptions((search) => finishInboxSignIn(search));
  return createAuth({
    name: `gh-inbox-${slot}`,
    github: { clientId: BRAND.auth.clientId, relay: BRAND.auth.relay, appSlug: BRAND.auth.appSlug, cleanUrl: () => `${location.pathname}#/settings`, ...('redirectUri' in app ? { redirectUri: app.redirectUri } : {}) },
    gitlab: BRAND.auth.gitlab ? { clientId: BRAND.auth.gitlab } : undefined,
    codeberg: BRAND.auth.codeberg ? { clientId: BRAND.auth.codeberg } : undefined,
    redirectUri: location.origin === 'https://barton-muller.github.io' ? 'https://barton-muller.github.io/' : undefined,
    cleanUrl: () => `${location.pathname}#/settings`,
    ...app,
  });
};

export async function accounts(): Promise<Acct[]> {
  migrate();
  const out: Acct[] = [];
  const active = await loadAuth().catch(() => null);
  if (active && lsGet('inbox-storage') !== '0') out.push({ id: STORAGE_ID, source: 'storage', host: active.provider, login: active.login });
  return [...out, ...saved()];
}
// The sync account, when it was taken out of the list and can be put back.
export async function hiddenStorageAccount(): Promise<Acct | null> {
  const active = await loadAuth().catch(() => null);
  return active && lsGet('inbox-storage') === '0' ? { id: STORAGE_ID, source: 'storage', host: active.provider, login: active.login } : null;
}

export async function tokenOf(a: Acct): Promise<string | null> {
  if (a.source === 'token') return a.token ?? null;
  if (a.source === 'signin') return authFor(a.id).client(a.host)?.token() ?? null;
  return freshAccess(a.host);
}

export async function removeAccount(id: string) {
  if (id === STORAGE_ID) { lsSet('inbox-storage', '0'); changed(); return; }
  const a = saved().find((x) => x.id === id);
  if (a?.source === 'signin') await authFor(id).client(a.host)?.signOut().catch(() => {});
  save(saved().filter((x) => x.id !== id));
}
export function restoreStorageAccount() { lsSet('inbox-storage', '1'); changed(); }

const dupe = async (host: Host, server: string | undefined, login: string) =>
  (await accounts()).some((a) => a.host === host && serverOf(a) === serverOf({ host, server }) && a.login.toLowerCase() === login.toLowerCase());

// With a token: the name behind it comes from the host, so a wrong token or server is refused at once.
export async function addToken(v: { host: Host; server?: string; token: string }): Promise<string> {
  const server = v.server?.trim().replace(/\/+$/, '') || undefined;
  const base = serverOf({ host: v.host, server });
  const token = v.token.trim();
  let r: Response;
  try {
    r = v.host === 'github'
      ? await fetch('https://api.github.com/user', { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' } })
      : v.host === 'gitlab'
        ? await fetch(`${base}/api/v4/user`, { headers: { Authorization: `Bearer ${token}` } })
        : await fetch(`${base}/api/v1/user`, { headers: { Authorization: `token ${token}` } });
  } catch {
    const h = new URL(base).host;
    throw new Error(h === new URL(DEFAULT_SERVER[v.host]).host ? `Could not reach ${h}.` : `Could not reach ${h}. Check the address; servers other than gitlab.com and codeberg.org must also be allowed in the app's content security policy (docs/SETUP.md).`);
  }
  if (!r.ok) throw new Error(r.status === 401 ? 'The host rejected that token.' : `${new URL(base).host} answered ${r.status}.`);
  const j = (await r.json()) as { login?: string; username?: string };
  const login = j.login ?? j.username;
  if (!login) throw new Error('That address did not answer like a git host.');
  if (await dupe(v.host, server, login)) throw new Error(`${login} is already in the list.`);
  save([...saved(), { id: `t${Date.now().toString(36)}`, source: 'token', host: v.host, server, login, token }]);
  return login;
}

// With a sign-in: goes to the host, which signs in whoever is logged in there, and comes back to finishInboxSignIn().
export async function startInboxSignIn(host: Host) {
  const id = `s${Date.now().toString(36)}`;
  ssSet('inbox-pending', JSON.stringify({ id, host }));
  rememberReturn();
  await authFor(id).signIn(host);
}
// True when the page was opened by returning from such a sign-in (so the sync sign-in must leave the address alone).
export const inboxSignInPending = () => !!ssGet('inbox-pending');
export async function finishInboxSignIn(search?: string): Promise<string> {
  const { id, host } = JSON.parse(ssGet('inbox-pending') || '{}') as { id?: string; host?: Host };
  ssSet('inbox-pending', '');
  if (!id || !host) throw new Error('Sign-in was not started here. Try again.');
  const auth = authFor(id);
  if (!(await auth.handleReturn(search))) throw new Error('The sign-in did not finish.');
  const login = (await auth.login()) ?? '';
  if (await dupe(host, undefined, login)) { await auth.signOut().catch(() => {}); throw new Error(`${login} is already in the list.`); }
  save([...saved(), { id, source: 'signin', host, login }]);
  return login;
}
