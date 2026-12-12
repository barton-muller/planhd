import { enabledAccounts, tokenOf } from './inbox';

// GitHub items for triage: open pull requests that ask for your review, and open issues or PRs assigned to you, pooled from every account
// switched on in Settings (see inbox.ts). Each account needs a token that can read those repos.
export interface GhItem { id: string; title: string; repo: string; url: string; kind: 'review' | 'issue' | 'pr'; date: number; acct: string }

interface Raw { id: number; title: string; html_url: string; repository_url: string; pull_request?: object; updated_at: string }
async function search(q: string, token: string): Promise<Raw[]> {
  const r = await fetch(`https://api.github.com/search/issues?per_page=30&sort=updated&q=${encodeURIComponent(q)}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
  });
  if (!r.ok) {
    let why = '';
    try { const j = (await r.json()) as { message?: string; errors?: { message?: string }[] }; why = [j.message, ...(j.errors ?? []).map((e) => e.message)].filter(Boolean).join(' ').slice(0, 220); } catch { /* no body */ }
    throw new Error(r.status === 401 ? 'GitHub rejected the token. Sign in again, or check your own token.' : `GitHub ${r.status}: ${why}`);
  }
  return ((await r.json()) as { items: Raw[] }).items;
}
// The search API wants every query to say whether it is about issues or pull requests, so these are three searches.
const QUERIES: [string, GhItem['kind']][] = [
  ['is:open is:pr review-requested:@me archived:false', 'review'],
  ['is:open is:pr assignee:@me archived:false', 'pr'],
  ['is:open is:issue assignee:@me archived:false', 'issue'],
];
async function forAccount(token: string, login: string): Promise<GhItem[]> {
  const res = await Promise.allSettled(QUERIES.map(([q]) => search(q, token)));
  const failed = res.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failed.length === res.length) throw failed[0]!.reason;
  const out: GhItem[] = [];
  res.forEach((r, i) => {
    if (r.status !== 'fulfilled') return;
    for (const it of r.value) out.push({ id: String(it.id), title: it.title, url: it.html_url, repo: it.repository_url.split('/').slice(-2).join('/'), kind: QUERIES[i]![1], date: Date.parse(it.updated_at), acct: login });
  });
  return out;
}

// Items from all accounts that are on, newest first and each once (the same item can reach two accounts). An account that fails is reported
// and the others still show.
export async function listGithub(): Promise<{ items: GhItem[]; errors: string[] }> {
  const accts = await enabledAccounts();
  const items = new Map<string, GhItem>();
  const errors: string[] = [];
  await Promise.all(accts.map(async (a) => {
    try {
      const token = await tokenOf(a);
      if (!token) throw new Error('signed out. Sign in again in Settings');
      for (const it of await forAccount(token, a.login)) if (!items.has(it.id)) items.set(it.id, it);
    } catch (e) { errors.push(`${a.login}: ${e instanceof Error ? e.message : String(e)}`); }
  }));
  return { items: [...items.values()].sort((x, y) => y.date - x.date), errors };
}
