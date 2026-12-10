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
  if (!r.ok) throw new Error(r.status === 401 ? 'GitHub token rejected.' : `GitHub ${r.status}`);
  return ((await r.json()) as { items: Raw[] }).items;
}
export async function listGithub(): Promise<GhItem[]> {
  // Own token first; otherwise the GitHub sign-in (needs Issues and Pull requests read access on the GitHub App).
  const token = ghToken() || (await freshAccess()) || '';
  if (!token) return [];
  const [rev, mine] = await Promise.all([search('is:open is:pr review-requested:@me archived:false', token), search('is:open assignee:@me archived:false', token)]);
  const seen = new Set<number>();
  const out: GhItem[] = [];
  for (const [list, review] of [[rev, true], [mine, false]] as const) {
    for (const i of list) {
      if (seen.has(i.id)) continue;
      seen.add(i.id);
      out.push({ id: String(i.id), title: i.title, url: i.html_url, repo: i.repository_url.split('/').slice(-2).join('/'), kind: review ? 'review' : i.pull_request ? 'pr' : 'issue', date: Date.parse(i.updated_at) });
    }
  }
  return out.sort((a, b) => b.date - a.date);
}
