import { createClient, type Client } from 'git-as-backend/client';
import { BRAND } from './brand';
import { del, get, lsGet, lsSet, set, ssGet, ssSet } from './storage';
import { freshAccess, loadAuth } from './auth';

// The GitHub accounts whose review requests and assigned items fill the inbox. The account you sync with is listed on its own (it can be
// switched off); more can be added by signing in with GitHub again (a second GitHub App sign-in kept apart from the sync one) or with a token.
// Kept on this device only.
export interface Acct { id: string; source: 'storage' | 'signin' | 'token'; login: string; token?: string; on: boolean }

const KEY = 'inboxaccts';
const STORAGE_ID = 'storage';
const changed = () => window.dispatchEvent(new Event('planhd:inbox'));

const saved = (): Acct[] => {
  try { const v = JSON.parse(lsGet(KEY) ?? '[]') as Acct[]; return Array.isArray(v) ? v.filter((a) => a && typeof a.id === 'string' && (a.source === 'signin' || a.source === 'token')) : []; } catch { return []; }
};
const save = (list: Acct[]) => { lsSet(KEY, JSON.stringify(list)); changed(); };

// A token typed in Settings before accounts existed becomes the first account.
function migrate() {
  const old = lsGet('ghinbox');
  if (old && !lsGet(KEY)) { lsSet(KEY, JSON.stringify([{ id: 't0', source: 'token', login: 'token', token: old, on: true }])); }
  if (old) { try { localStorage.removeItem('planhd:ghinbox'); } catch { /* ignore */ } }
}

const clientFor = (id: string): Client => {
  const k = `inbox-auth-${id}`;
  return createClient({
    clientId: BRAND.auth.clientId, relay: BRAND.auth.relay, appSlug: BRAND.auth.appSlug, name: `gh-inbox-${id}`,
    storage: { get: async () => (await get<never>(k)) ?? null, set: (a) => set(k, a), del: () => del(k) },
    cleanUrl: () => `${location.pathname}#/settings`,
  });
};

export async function accounts(): Promise<Acct[]> {
  migrate();
  const out: Acct[] = [];
  const active = await loadAuth().catch(() => null);
  if (active?.provider === 'github') out.push({ id: STORAGE_ID, source: 'storage', login: active.login, on: lsGet('inbox-storage') !== '0' });
  return [...out, ...saved()];
}
export const enabledAccounts = async () => (await accounts()).filter((a) => a.on);

export async function tokenOf(a: Acct): Promise<string | null> {
  if (a.source === 'token') return a.token ?? null;
  if (a.source === 'signin') return clientFor(a.id).token();
  return freshAccess('github');
}

export function setOn(id: string, on: boolean) {
  if (id === STORAGE_ID) { lsSet('inbox-storage', on ? '1' : '0'); changed(); return; }
  save(saved().map((a) => (a.id === id ? { ...a, on } : a)));
}
export async function removeAccount(id: string) {
  const a = saved().find((x) => x.id === id);
  if (a?.source === 'signin') await clientFor(id).signOut().catch(() => {});
  save(saved().filter((x) => x.id !== id));
}

const dupe = async (login: string) => (await accounts()).some((a) => a.login.toLowerCase() === login.toLowerCase());

// With a token: the name behind it comes from GitHub, so a wrong token is refused at once.
export async function addToken(token: string): Promise<string> {
  const r = await fetch('https://api.github.com/user', { headers: { Authorization: `Bearer ${token.trim()}`, Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(r.status === 401 ? 'GitHub rejected that token.' : `GitHub answered ${r.status}.`);
  const login = ((await r.json()) as { login: string }).login;
  if (await dupe(login)) throw new Error(`${login} is already in the list.`);
  save([...saved(), { id: `t${Date.now().toString(36)}`, source: 'token', login, token: token.trim(), on: true }]);
  return login;
}

// With a sign-in: goes to GitHub, which signs in whoever is logged in there, and comes back to finishInboxSignIn().
export async function startInboxSignIn() {
  const id = `s${Date.now().toString(36)}`;
  ssSet('inbox-pending', id);
  await clientFor(id).signIn();
}
// True when the page was opened by returning from such a sign-in (so the sync sign-in must leave the address alone).
export const inboxSignInPending = () => !!ssGet('inbox-pending');
export async function finishInboxSignIn(): Promise<string> {
  const id = ssGet('inbox-pending') ?? '';
  ssSet('inbox-pending', '');
  const a = await clientFor(id).handleReturn();
  if (!a) throw new Error('GitHub sign-in did not finish.');
  if (await dupe(a.login)) { await clientFor(id).signOut().catch(() => {}); throw new Error(`${a.login} is already in the list.`); }
  save([...saved(), { id, source: 'signin', login: a.login, on: true }]);
  return a.login;
}
