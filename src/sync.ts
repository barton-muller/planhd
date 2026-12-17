import { storeFromUrl, type Store } from 'git-as-backend/store';
import { BRAND } from './brand';
import { freshAccess, type ProviderId } from './auth';
import type { State } from './model.ts';
import { syncState as run } from './syncCore.ts';

// provider is set when connected by sign-in (viaGitHub is the old form of provider 'github'); server is the host's origin, unset for GitHub.
// `kind` is only ever set by the starter's sharing add-on, which PlanHD does not include; the managed sync steps read it.
export interface SyncConfig { kind?: 'gacb'; repo: string; branch: string; token: string; viaGitHub?: boolean; provider?: ProviderId; server?: string }

export const providerOf = (c: SyncConfig | null) => c?.provider ?? (c?.viaGitHub ? 'github' as const : undefined);

export const configured = (c: SyncConfig | null): c is SyncConfig =>
  !!c && (!!c.token || !!providerOf(c)) && /^[^/\s]+(\/[^/\s]+)+$/.test(c.repo);

// Checks the repo and the token and returns the connection to save. The errors say what is wrong.
export async function connectWithToken(url: string, token: string, branch: string): Promise<SyncConfig> {
  const store = await storeFromUrl(url, { token: token.trim() || undefined, branch: branch.trim() || undefined });
  const info = await store.repoInfo();
  if (info.canWrite === false) throw new Error('The token can read this repo but not write to it. Give it write access.');
  const address = new URL(url.trim());
  const repo = address.pathname.replace(/\/+$/, '').replace(/\.git$/, '').replace(/^\//, '');
  const github = address.hostname === 'github.com' || address.hostname === 'www.github.com';
  const secret = token.trim() || decodeURIComponent(address.password || address.username);
  return { token: secret, repo, server: github ? undefined : address.origin, branch: store.branch ?? info.defaultBranch };
}

const stores = new Map<string, Promise<Store>>();
function storeFor(c: SyncConfig): Promise<Store> {
  const provider = providerOf(c);
  const key = `${c.server ?? ''}\n${c.repo}\n${c.branch}\n${c.token}\n${provider}`;
  let s = stores.get(key);
  if (!s) {
    const token = provider
      ? async () => {
          const t = await freshAccess(provider);
          if (!t) throw new Error('Sign-in expired. Sign in again in Settings.');
          return t;
        }
      : c.token;
    s = storeFromUrl(`${c.server ?? 'https://github.com'}/${c.repo}`, { token, branch: c.branch || undefined, folder: BRAND.folder });
    stores.set(key, s);
    s.catch(() => stores.delete(key));
  }
  return s;
}

const raw = import.meta.glob(['../data-template/*.md', '../data-template/scripts/*.py'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const starters = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.replace('../data-template/', ''), v]));

export const syncState = async (c: SyncConfig, local: State): Promise<State> => run(await storeFor(c), local, starters);
