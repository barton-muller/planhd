import { lsGet, lsSet } from './storage';
import { freshAccess } from './auth';

// GitHub items for triage: open pull requests that ask for your review, and open issues or PRs assigned to you.
// Needs a token that can read those repos (a classic token with "repo" scope, or a fine-grained one with read access to issues and pull requests).
export interface GhItem { id: string; title: string; repo: string; url: string; kind: 'review' | 'issue' | 'pr'; date: number }
export const ghToken = () => lsGet('ghinbox') ?? '';
export const setGhToken = (v: string) => lsSet('ghinbox', v.trim());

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
export async function listGithub(): Promise<GhItem[]> {
  // Own token first; otherwise the GitHub sign-in (needs Issues and Pull requests read access on the GitHub App).
  const token = ghToken() || (await freshAccess('github')) || '';
  if (!token) return [];
  const res = await Promise.allSettled(QUERIES.map(([q]) => search(q, token)));
  const failed = res.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failed.length === res.length) throw failed[0]!.reason;
  const seen = new Set<number>();
  const out: GhItem[] = [];
  res.forEach((r, i) => {
    if (r.status !== 'fulfilled') return;
    for (const it of r.value) {
      if (seen.has(it.id)) continue;
      seen.add(it.id);
      out.push({ id: String(it.id), title: it.title, url: it.html_url, repo: it.repository_url.split('/').slice(-2).join('/'), kind: QUERIES[i]![1], date: Date.parse(it.updated_at) });
    }
  });
  return out.sort((x, y) => y.date - x.date);
}
