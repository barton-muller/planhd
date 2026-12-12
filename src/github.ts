import { accounts, serverOf, tokenOf, type Acct } from './inbox';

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
// GitLab: merge requests assigned to you or waiting for your review, and issues assigned to you.
async function listGitlab(a: Acct, token: string): Promise<GhItem[]> {
  const base = `${serverOf(a)}/api/v4`;
  const host = new URL(base).host;
  const get = async (path: string) => {
    const r = await fetch(`${base}/${path}${path.includes('?') ? '&' : '?'}state=opened&per_page=30&order_by=updated_at`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(r.status === 401 ? 'the host rejected the token. Sign in again, or check your own token.' : `${host} answered ${r.status}`);
    return (await r.json()) as { id: number; title: string; web_url: string; references?: { full?: string }; updated_at: string }[];
  };
  const res = await Promise.allSettled([
    get(`merge_requests?scope=all&reviewer_username=${encodeURIComponent(a.login)}`).then((l) => l.map((x) => ({ x, kind: 'review' as GhItem['kind'], t: 'm' }))),
    get('merge_requests?scope=assigned_to_me').then((l) => l.map((x) => ({ x, kind: 'pr' as GhItem['kind'], t: 'm' }))),
    get('issues?scope=assigned_to_me').then((l) => l.map((x) => ({ x, kind: 'issue' as GhItem['kind'], t: 'i' }))),
  ]);
  if (res.every((r) => r.status === 'rejected')) throw (res[0] as PromiseRejectedResult).reason;
  return res.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])).map(({ x, kind, t }) => ({
    id: `gl:${host}:${t}${x.id}`, title: x.title, url: x.web_url, repo: (x.references?.full ?? '').replace(/[#!]\d+$/, '') || host, kind, date: Date.parse(x.updated_at), acct: a.login,
  }));
}

// Forgejo, Gitea and Codeberg: pull requests asking for your review, and pull requests and issues assigned to you.
async function listForgejo(a: Acct, token: string): Promise<GhItem[]> {
  const base = `${serverOf(a)}/api/v1`;
  const host = new URL(base).host;
  const auth = a.source === 'token' ? `token ${token}` : `Bearer ${token}`;
  const get = async (q: string) => {
    const r = await fetch(`${base}/repos/issues/search?state=open&limit=30&${q}`, { headers: { Authorization: auth } });
    if (!r.ok) throw new Error(r.status === 401 ? 'the host rejected the token. Sign in again, or check your own token.' : `${host} answered ${r.status}`);
    return (await r.json()) as { id: number; title: string; html_url: string; repository?: { full_name?: string }; updated_at: string }[];
  };
  const res = await Promise.allSettled([
    get('type=pulls&review_requested=true').then((l) => l.map((x) => ({ x, kind: 'review' as GhItem['kind'] }))),
    get('type=pulls&assigned=true').then((l) => l.map((x) => ({ x, kind: 'pr' as GhItem['kind'] }))),
    get('type=issues&assigned=true').then((l) => l.map((x) => ({ x, kind: 'issue' as GhItem['kind'] }))),
  ]);
  if (res.every((r) => r.status === 'rejected')) throw (res[0] as PromiseRejectedResult).reason;
  return res.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])).map(({ x, kind }) => ({
    id: `fj:${host}:${x.id}`, title: x.title, url: x.html_url, repo: x.repository?.full_name ?? host, kind, date: Date.parse(x.updated_at), acct: a.login,
  }));
}

async function forAccount(a: Acct, token: string): Promise<GhItem[]> {
  if (a.host === 'gitlab') return listGitlab(a, token);
  if (a.host === 'codeberg') return listForgejo(a, token);
  const res = await Promise.allSettled(QUERIES.map(([q]) => search(q, token)));
  const failed = res.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failed.length === res.length) throw failed[0]!.reason;
  const out: GhItem[] = [];
  res.forEach((r, i) => {
    if (r.status !== 'fulfilled') return;
    for (const it of r.value) out.push({ id: String(it.id), title: it.title, url: it.html_url, repo: it.repository_url.split('/').slice(-2).join('/'), kind: QUERIES[i]![1], date: Date.parse(it.updated_at), acct: a.login });
  });
  return out;
}

// Items from all accounts, newest first and each once (the same item can reach two accounts). An account that fails is reported and the others
// still show.
export async function listGithub(): Promise<{ items: GhItem[]; errors: string[] }> {
  const accts = await accounts();
  const items = new Map<string, GhItem>();
  const errors: string[] = [];
  await Promise.all(accts.map(async (a) => {
    try {
      const token = await tokenOf(a);
      if (!token) throw new Error('signed out. Sign in again in Settings');
      for (const it of await forAccount(a, token)) if (!items.has(it.id)) items.set(it.id, it);
    } catch (e) { errors.push(`${a.login}: ${e instanceof Error ? e.message : String(e)}`); }
  }));
  return { items: [...items.values()].sort((x, y) => y.date - x.date), errors };
}
