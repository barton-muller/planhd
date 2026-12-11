import { storeFromUrl, type Store } from 'git-as-backend/store';
import { BRAND } from './brand';
import { freshAccess } from './auth';
import type { State } from './model.ts';
import { syncState as run } from './syncCore.ts';

export interface SyncConfig { repo: string; branch: string; token: string; viaGitHub: boolean }

export const configured = (c: SyncConfig | null): c is SyncConfig =>
  !!c && (!!c.token || c.viaGitHub) && /^[^/\s]+\/[^/\s]+$/.test(c.repo);

const stores = new Map<string, Promise<Store>>();
function storeFor(c: SyncConfig): Promise<Store> {
  const key = `${c.repo}\n${c.branch}\n${c.token}\n${c.viaGitHub}`;
  let s = stores.get(key);
  if (!s) {
    const token = c.viaGitHub
      ? async () => {
          const t = await freshAccess();
          if (!t) throw new Error('GitHub sign-in expired. Sign in again in Settings.');
          return t;
        }
      : c.token;
    s = storeFromUrl(`https://github.com/${c.repo}`, { token, branch: c.branch || undefined, folder: BRAND.folder });
    stores.set(key, s);
    s.catch(() => stores.delete(key));
  }
  return s;
}

const raw = import.meta.glob(['../data-template/*.md', '../data-template/scripts/*.py'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const starters = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.replace('../data-template/', ''), v]));

export const syncState = async (c: SyncConfig, local: State): Promise<State> => run(await storeFor(c), local, starters);
