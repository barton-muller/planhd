import { useCallback, useEffect, useState } from 'react';
import { useStore } from '../store';
import { addDays, dateKey, safeUrl, withTime } from '../model';
import { Ic } from '../icons';
import { Mascot } from '../brand/mascot';
import { IconBtn, Tip, useUi } from '../ui';
import * as G from '../google';
import { listGithub, type GhItem } from '../github';
import { enabledAccounts } from '../inbox';
import { get, set } from '../storage';
import { Compose, MailView } from './MailView';
import { TaskModal } from './TaskForm';
import { SwipeRow, type Block } from './SwipeRow';

interface Card { key: string; kind: 'mail' | 'github'; from: string; subject: string; url: string; mailId?: string; badge: string }
const DEMO: Card[] = [
  { key: 'm:1', kind: 'mail', from: 'Maya Chen', subject: 'Pricing page feedback', url: '#', mailId: 'demo', badge: 'Mail' },
  { key: 'm:2', kind: 'mail', from: 'Office manager', subject: 'Meeting room change, Thursday', url: '#', mailId: 'demo2', badge: 'Mail' },
  { key: 'g:1', kind: 'github', from: 'acme/web', subject: 'Fix flaky checkout test', url: '#', badge: 'Review requested' },
];
const DEMO_BODY = 'Hi,\n\nThanks for the draft. Can you look at the plan names on the pricing page before Friday?\n\n\n\n \n\nBest,\nMaya\n\nOn Mon, 7 Dec 2026 at 09:12, Me <me@example.org> wrote:\n> Hi all,\n> here is the draft of the pricing page.\n> Cheers';
// Headers of the last fetch, on this device only. Shown at once, then refreshed in the background.
let memo: Card[] | null = null;
const addr = (s: string) => s.match(/<([^>]+)>/)?.[1] ?? s.trim();

type Decision = 'todo' | 'read' | 'drop' | 'snooze';

export function Triage() {
  const { s, put, demo, settings } = useStore();
  const { setRefreshing, wide } = useUi();
  const [cards, setCards] = useState<Card[]>(demo ? DEMO : []);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [swipeOpen, setSwipeOpen] = useState<string | null>(null);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [full, setFull] = useState<G.FullMail | null>(null);
  const [note, setNote] = useState('');
  const [compose, setCompose] = useState(false);
  const gmail = !demo && G.wasConnected() && G.gmailOn() && !!G.clientId();
  // Whether any GitHub account is switched on for the inbox (Settings); re-checked when that changes.
  const [ghAccts, setGhAccts] = useState(0);
  useEffect(() => {
    const f = () => void enabledAccounts().then((l) => setGhAccts(l.length)).catch(() => {});
    f();
    window.addEventListener('planhd:inbox', f);
    return () => window.removeEventListener('planhd:inbox', f);
  }, []);
  const gh = !demo && ghAccts > 0;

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
      take('github', gh, async () => {
        const { items, errors } = await listGithub();
        errs.push(...errors);
        const multi = ghAccts > 1;
        return items.map((i: GhItem) => ({ key: `g:${i.id}`, kind: 'github' as const, from: multi ? `${i.repo} · ${i.acct}` : i.repo, subject: i.title, url: i.url, badge: i.kind === 'review' ? 'Review requested' : i.kind === 'pr' ? 'PR assigned' : 'Issue assigned' }));
      }),
    ]);
    memo = out;
    void set('triagecache', out);
    setCards(out); setErr(errs.join(' · ')); setBusy(false);
  }, [demo, gmail, gh, ghAccts]);
  useEffect(() => { setRefreshing(busy); return () => setRefreshing(false); }, [busy, setRefreshing]);
  useEffect(() => { const f = () => void load(); window.addEventListener('planhd:refresh', f); return () => window.removeEventListener('planhd:refresh', f); }, [load]);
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
  const list = cards.filter((c) => !hidden(c.key) && !gone.has(c.key));
  const rec = (c: Card, decision: Decision, task?: string) => {
    if (demo) { setCards((x) => x.filter((y) => y.key !== c.key)); return; }
    // Mail that is read, archived or deleted has already left the Gmail inbox, so there is nothing to remember.
    // What is remembered carries no sender or subject: only the id and the decision.
    if (c.kind === 'mail' && (decision === 'read' || decision === 'drop')) return;
    put('triage', { id: c.key, decision, task, until: decision === 'snooze' ? withTime(addDays(dateKey(t), 1), '08:00') : undefined });
  };
  // Once an item is dealt with it is dropped from the copy kept on this device as well.
  const forget = (c: Card) => {
    if (c.mailId) G.forgetMail(c.mailId);
    memo = (memo ?? []).filter((x) => x.key !== c.key);
    void set('triagecache', memo);
  };
  // Hide the item at once and do the work in the background. If it fails the item comes back with an error.
  const run = (c: Card, decision: Decision, what: string, call?: () => Promise<unknown>) => {
    setOpenKey((k) => (k === c.key ? null : k));
    setSwipeOpen(null);
    if (!call || demo) { rec(c, decision); return; }
    setGone((g) => new Set(g).add(c.key));
    const back = () => setGone((g) => { const n = new Set(g); n.delete(c.key); return n; });
    call().then(() => { rec(c, decision); forget(c); setCards((x) => x.filter((y) => y.key !== c.key)); })
      .catch((e) => { back(); setErr(`Could not ${what} “${c.subject}”: ${e instanceof Error ? e.message : String(e)}. It is back in your inbox.`); });
  };
  const todo = (c: Card) => {
    const id = put('tasks', { title: c.subject, prio: 0, source: { kind: c.kind, ref: c.key, url: c.url } });
    setOpenKey(null); setSwipeOpen(null);
    rec(c, 'todo', id);
    setEditId(id);
  };
  const markRead = (c: Card) => run(c, 'read', 'mark as read', c.mailId ? () => G.markRead(c.mailId!) : undefined);
  const archive = (c: Card) => run(c, 'read', 'archive', c.mailId ? () => G.archiveMail(c.mailId!) : undefined);
  const trash = (c: Card) => run(c, 'drop', 'delete', c.mailId ? () => G.trashMail(c.mailId!) : undefined);
  const snooze = (c: Card) => run(c, 'snooze', 'snooze');
  const drop = (c: Card) => run(c, 'drop', 'drop');

  const open = async (c: Card) => {
    if (c.kind !== 'mail') { const u = safeUrl(c.url); if (u) window.open(u, '_blank', 'noreferrer'); return; }
    setOpenKey(c.key); setFull(null); setNote('');
    if (demo) { setFull({ id: 'demo', threadId: '', from: `${c.from} <maya@example.org>`, to: 'me', replyTo: '', subject: c.subject, messageId: '', references: '', date: Date.now(), body: DEMO_BODY }); return; }
    try { setFull(await G.getMail(c.mailId!)); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); setOpenKey(null); }
  };
  const guard = async (f: () => Promise<unknown>) => { try { await f(); return true; } catch (e) { setErr(e instanceof Error ? e.message : String(e)); return false; } };
  const sendReply = async (text: string) => {
    if (!full || !text.trim()) return false;
    const ok = demo || (await guard(() => G.sendMail({ to: addr(full.replyTo || full.from), subject: /^re:/i.test(full.subject) ? full.subject : `Re: ${full.subject}`, body: text, threadId: full.threadId, inReplyTo: full.messageId, references: full.references })));
    if (ok) setNote('Sent.');
    return ok;
  };
  const sendNew = async (m: { to: string; subject: string; body: string }) => {
    const ok = demo || (await guard(() => G.sendMail(m)));
    if (ok) setNote('Sent.');
    return ok;
  };
  const openCard = list.find((c) => c.key === openKey && c.kind === 'mail');

  const blocksFor = (c: Card): Block[] => c.kind === 'mail'
    ? [{ n: 'trash', label: 'Delete', color: 'red', onClick: () => trash(c) }, { n: 'archive', label: 'Archive', color: 'blue', onClick: () => archive(c) }, { n: 'clock', label: 'Remind me tomorrow', color: 'orange', onClick: () => snooze(c) }]
    : [{ n: 'x', label: 'Drop', color: 'red', onClick: () => drop(c) }, { n: 'clock', label: 'Remind me tomorrow', color: 'orange', onClick: () => snooze(c) }];
  const readBlock = (c: Card): Block => ({ n: 'mailopen', label: 'Mark as read', color: 'green', onClick: () => markRead(c) });

  const body = (c: Card) => (
    <>
      <span className="ico" title={c.badge}><Ic n={c.kind === 'mail' ? 'mail' : 'pr'} size={18} /></span>
      <div className="body">
        <div className="from">{c.from}{c.kind === 'github' ? ` · ${c.badge}` : ''}</div>
        {wide
          ? (c.kind === 'mail' ? <button className="subj" onClick={() => void open(c)}>{c.subject}</button> : <a className="subj" href={safeUrl(c.url)} target="_blank" rel="noreferrer">{c.subject}</a>)
          : <span className="subj">{c.subject}</span>}
        {wide && (
          <div className="acts">
            <button className="ib todo" aria-label="Make a to-do" title="Make a to-do" onClick={() => todo(c)}><Ic n="plus" size={18} /></button>
            <button className="ib" aria-label="Mark as read" title="Mark as read" onClick={() => markRead(c)}><Ic n="mailopen" size={18} /></button>
            {c.kind === 'mail' && <button className="ib" aria-label="Archive" title="Archive (moves to All Mail)" onClick={() => archive(c)}><Ic n="archive" size={18} /></button>}
            <button className="ib" aria-label="Remind me tomorrow" title="Remind me tomorrow" onClick={() => snooze(c)}><Ic n="clock" size={18} /></button>
            {c.kind === 'mail' ? <button className="ib" aria-label="Delete (move to Trash)" title="Delete (move to Trash)" onClick={() => trash(c)}><Ic n="trash" size={18} /></button>
              : <button className="ib" aria-label="Drop" title="Drop" onClick={() => drop(c)}><Ic n="x" size={18} /></button>}
          </div>
        )}
      </div>
      {!wide && <button className="ib todo" aria-label="Make a to-do" title="Make a to-do" onClick={() => todo(c)}><Ic n="plus" size={18} /></button>}
    </>
  );

  return (
    <div>
      <div className="row" style={{ margin: '8px 0 4px' }}>
        <span className="muted num" style={{ marginRight: 6 }}>{list.length}</span>
        {!wide && list.length > 0 && <span className="muted" style={{ fontSize: 12 }}>Swipe right and hold: read · left: delete, archive, remind</span>}
        <span className="sp" />
        {(gmail || demo) && <IconBtn n="edit" label="New email" onClick={() => setCompose(true)} />}
      </div>
      <Tip id="inbox">{wide ? 'Click a subject to read or reply. The icons on a row: make a to-do, mark read, archive, remind tomorrow, delete.' : 'Swipe a message right and hold to mark it read; swipe left for delete, archive and remind. Tap it to read, reply or make a to-do.'}</Tip>
      {note && <p className="status ok" role="status"><Ic n="check" size={16} />{note}</p>}
      {err && <p className="err" role="alert">{err}</p>}
      {editId && <TaskModal id={editId} onClose={() => setEditId(null)} />}
      {compose && <Compose onClose={() => setCompose(false)} onSend={sendNew} />}
      {openCard && <MailView subject={openCard.subject} from={openCard.from} full={full} onClose={() => setOpenKey(null)} onTodo={() => todo(openCard)} onRead={() => markRead(openCard)} onArchive={() => archive(openCard)} onSnooze={() => snooze(openCard)} onTrash={() => trash(openCard)} onSend={sendReply} />}
      {!demo && !gmail && !gh && <p className="muted">Sign in with Google (Settings) to see your mail, or sign in with GitHub. Messages are fetched when you open them and are never saved.</p>}
      {list.map((c, i) => wide
        ? <article className="mail" key={c.key}>{body(c)}</article>
        : (
          <SwipeRow key={c.key} peek={i === 0} id={c.key} openId={swipeOpen} setOpenId={setSwipeOpen} read={readBlock(c)} blocks={blocksFor(c)} onTap={() => void open(c)}>
            <article className="mail">{body(c)}</article>
          </SwipeRow>
        ))}
      {!list.length && !busy && (demo || gmail || gh) && <div className="empty"><Mascot team={settings.team} size={84} animate /><span>Inbox zero.</span></div>}
    </div>
  );
}
