import { useCallback, useEffect, useState } from 'react';
import { useStore } from '../store';
import { addDays, dateKey, withTime, type Prio } from '../model';
import { Ic } from '../icons';
import { IconBtn, PrioPick, ProjectPick } from '../ui';
import * as G from '../google';
import { ghToken, listGithub, type GhItem } from '../github';
import { get, set } from '../storage';

interface Card { key: string; kind: 'mail' | 'github'; from: string; subject: string; url: string; mailId?: string; badge: string }
const DEMO: Card[] = [
  { key: 'm:1', kind: 'mail', from: 'Supervisor', subject: 'Comments on draft ch.3', url: '#', mailId: 'demo', badge: 'Mail' },
  { key: 'm:2', kind: 'mail', from: 'Departmental office', subject: 'Seminar room change, Thursday', url: '#', mailId: 'demo2', badge: 'Mail' },
  { key: 'g:1', kind: 'github', from: 'barton-muller/sim-core', subject: 'Fix solver tolerance', url: '#', badge: 'Review requested' },
];
const DEMO_BODY = 'Hi,\n\nThanks for the draft. Can you address the normalisation point in 3.2 before Friday?\n\nBest,\nSupervisor';
// Headers of the last fetch, on this device only. Shown at once, then refreshed in the background.
let memo: Card[] | null = null;
const addr = (s: string) => s.match(/<([^>]+)>/)?.[1] ?? s.trim();

export function Triage() {
  const { s, put, demo } = useStore();
  const [cards, setCards] = useState<Card[]>(demo ? DEMO : []);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [prio, setPrio] = useState<Prio>(0);
  const [project, setProject] = useState<string | undefined>();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [full, setFull] = useState<G.FullMail | null>(null);
  const [reply, setReply] = useState('');
  const [note, setNote] = useState('');
  const [compose, setCompose] = useState<{ to: string; subject: string; body: string } | null>(null);
  const gmail = !demo && G.wasConnected() && G.gmailOn() && !!G.clientId();
  const gh = !demo && !!ghToken();

  const load = useCallback(async () => {
    if (demo) return;
    setBusy(true); setErr('');
    const prev = memo ?? [];
    const out: Card[] = [];
    const errs: string[] = [];
    const take = async (kind: Card['kind'], on: boolean, f: () => Promise<Card[]>) => {
      if (!on) return;
      try { out.push(...(await f())); }
      catch (e) { errs.push(e instanceof Error ? e.message : String(e)); out.push(...prev.filter((c) => c.kind === kind)); }
    };
    await Promise.all([
      take('mail', gmail, async () => (await G.listInbox()).map((m) => ({ key: `m:${m.id}`, kind: 'mail' as const, from: m.from, subject: m.subject, url: G.mailUrl(m.id), mailId: m.id, badge: 'Mail' }))),
      take('github', gh, async () => (await listGithub()).map((i: GhItem) => ({ key: `g:${i.id}`, kind: 'github' as const, from: i.repo, subject: i.title, url: i.url, badge: i.kind === 'review' ? 'Review requested' : i.kind === 'pr' ? 'PR assigned' : 'Issue assigned' }))),
    ]);
    memo = out;
    void set('triagecache', out);
    setCards(out); setErr(errs.join(' · ')); setBusy(false);
  }, [demo, gmail, gh]);
  useEffect(() => {
    if (demo) return;
    let live = true;
    (async () => {
      memo ??= (await get<Card[]>('triagecache')) ?? [];
      if (live) setCards(memo);
      void load();
    })();
    return () => { live = false; };
  }, [demo, load]);

  const t = Date.now();
  const hidden = (k: string) => { const r = s.triage[k]; return !!r && !r.deleted && (r.decision !== 'snooze' || (r.until ?? 0) > t); };
  const list = cards.filter((c) => !hidden(c.key));
  const rec = (c: Card, decision: 'todo' | 'read' | 'drop' | 'snooze', task?: string) => {
    if (openKey === c.key) setOpenKey(null);
    if (demo) { setCards((x) => x.filter((y) => y.key !== c.key)); return; }
    put('triage', { id: c.key, decision, subject: c.subject, from: c.from, task, until: decision === 'snooze' ? withTime(addDays(dateKey(t), 1), '08:00') : undefined });
  };
  const todo = (c: Card) => rec(c, 'todo', put('tasks', { title: c.subject, prio, project, source: { kind: c.kind, ref: c.key, url: c.url } }));
  const guard = async (f: () => Promise<unknown>) => { try { await f(); return true; } catch (e) { setErr(e instanceof Error ? e.message : String(e)); return false; } };
  const archive = async (c: Card) => { if (!c.mailId || demo || (await guard(() => G.archiveMail(c.mailId!)))) rec(c, 'read'); };
  const read = async (c: Card) => { if (!c.mailId || demo || (await guard(() => G.markRead(c.mailId!)))) rec(c, 'read'); };
  const trash = async (c: Card) => { if (!c.mailId || demo || (await guard(() => G.trashMail(c.mailId!)))) rec(c, 'drop'); };

  const toggle = async (c: Card) => {
    if (openKey === c.key) { setOpenKey(null); return; }
    setOpenKey(c.key); setFull(null); setReply(''); setNote('');
    if (c.kind !== 'mail') return;
    if (demo) { setFull({ id: 'demo', threadId: '', from: `${c.from} <sup@example.org>`, to: 'me', replyTo: '', subject: c.subject, messageId: '', references: '', date: Date.now(), body: DEMO_BODY }); return; }
    try { setFull(await G.getMail(c.mailId!)); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };
  const sendReply = async () => {
    if (!full || !reply.trim()) return;
    const ok = demo || (await guard(() => G.sendMail({ to: addr(full.replyTo || full.from), subject: /^re:/i.test(full.subject) ? full.subject : `Re: ${full.subject}`, body: reply, threadId: full.threadId, inReplyTo: full.messageId, references: full.references })));
    if (ok) { setReply(''); setNote('Sent.'); }
  };
  const sendNew = async () => {
    if (!compose?.to.trim() || !compose.body.trim()) return;
    if (demo || (await guard(() => G.sendMail(compose)))) { setCompose(null); setNote('Sent.'); }
  };

  return (
    <div>
      <div className="row" style={{ margin: '8px 0 4px' }}>
        <span className="muted num" style={{ marginRight: 6 }}>{list.length}</span>
        <span className="muted" style={{ fontSize: 12 }}>new to-dos get</span>
        <PrioPick value={prio} onChange={setPrio} />
        <ProjectPick s={s} value={project} onChange={setProject} />
        <span className="sp" />
        {(gmail || demo) && <IconBtn n="edit" label="New email" on={!!compose} onClick={() => setCompose(compose ? null : { to: '', subject: '', body: '' })} />}
        {!demo && <IconBtn n="refresh" label="Refresh inbox" onClick={() => void load()} disabled={busy} className={busy ? 'spin' : ''} />}
      </div>
      {note && <p className="status ok" role="status"><Ic n="check" size={16} />{note}</p>}
      {err && <p className="err" role="alert">{err}</p>}
      {compose && (
        <div className="reader">
          <input aria-label="To" placeholder="To" inputMode="email" value={compose.to} onChange={(e) => setCompose({ ...compose, to: e.target.value })} />
          <input aria-label="Subject" placeholder="Subject" value={compose.subject} onChange={(e) => setCompose({ ...compose, subject: e.target.value })} />
          <textarea aria-label="Message" placeholder="Message" value={compose.body} onChange={(e) => setCompose({ ...compose, body: e.target.value })} />
          <div className="row"><span className="sp" /><IconBtn n="x" label="Discard" onClick={() => setCompose(null)} /><button className="ib fill" aria-label="Send" title="Send" onClick={() => void sendNew()}><Ic n="send" size={18} /></button></div>
        </div>
      )}
      {!demo && !gmail && !gh && <p className="muted">Turn on Gmail under Google in <a href="#/settings">Settings</a>, or add a GitHub token. Messages are fetched when you open them and are never saved.</p>}
      {list.map((c) => (
        <article className="mail" key={c.key}>
          <span className="ico" title={c.badge}><Ic n={c.kind === 'mail' ? 'mail' : 'pr'} size={18} /></span>
          <div className="body">
            <div className="from">{c.from}{c.kind === 'github' ? ` · ${c.badge}` : ''}</div>
            {c.kind === 'mail'
              ? <button className="subj" aria-expanded={openKey === c.key} onClick={() => void toggle(c)}>{c.subject}</button>
              : <a className="subj" href={c.url} target="_blank" rel="noreferrer">{c.subject}</a>}
            {openKey === c.key && c.kind === 'mail' && (
              <div className="reader">
                {!full ? <span className="muted">Loading…</span> : (
                  <>
                    <div className="muted" style={{ fontSize: 12.5 }}>{full.from} to {full.to}<br />{new Date(full.date).toLocaleString()}</div>
                    <pre className="msg">{full.body}</pre>
                    <textarea aria-label="Reply" placeholder="Reply" value={reply} onChange={(e) => setReply(e.target.value)} />
                    <div className="row"><span className="sp" /><button className="ib fill" aria-label="Send reply" title="Send reply" disabled={!reply.trim()} onClick={() => void sendReply()}><Ic n="send" size={18} /></button></div>
                  </>
                )}
              </div>
            )}
            <div className="acts">
              <button className="ib todo" aria-label="Make a to-do" title="Make a to-do" onClick={() => todo(c)}><Ic n="plus" size={18} /></button>
              <button className="ib" aria-label="Mark as read" title="Mark as read (stays in the inbox)" onClick={() => void read(c)}><Ic n="eye" size={18} /></button>
              {c.kind === 'mail' && <button className="ib" aria-label="Archive" title="Archive (moves to All Mail)" onClick={() => void archive(c)}><Ic n="archive" size={18} /></button>}
              <button className="ib" aria-label="Snooze until tomorrow" title="Snooze until tomorrow" onClick={() => rec(c, 'snooze')}><Ic n="clock" size={18} /></button>
              {c.kind === 'mail' ? <button className="ib" aria-label="Delete (move to Trash)" title="Delete (move to Trash)" onClick={() => void trash(c)}><Ic n="trash" size={18} /></button>
                : <button className="ib" aria-label="Drop" title="Drop" onClick={() => rec(c, 'drop')}><Ic n="x" size={18} /></button>}
            </div>
          </div>
        </article>
      ))}
      {!list.length && !busy && (demo || gmail || gh) && <p className="muted">Inbox zero.</p>}
    </div>
  );
}
