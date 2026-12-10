import { useCallback, useEffect, useState } from 'react';
import { useStore } from '../store';
import { addDays, dateKey, withTime, type Prio } from '../model';
import { Ic } from '../icons';
import { IconBtn, PrioPick, ProjectPick } from '../ui';
import * as G from '../google';
import { ghToken, listGithub, type GhItem } from '../github';

interface Card { key: string; kind: 'mail' | 'github'; from: string; subject: string; url: string; mailId?: string; badge: string }
const DEMO: Card[] = [
  { key: 'm:1', kind: 'mail', from: 'Supervisor', subject: 'Comments on draft ch.3', url: '#', badge: 'Mail' },
  { key: 'm:2', kind: 'mail', from: 'Departmental office', subject: 'Seminar room change, Thursday', url: '#', badge: 'Mail' },
  { key: 'g:1', kind: 'github', from: 'barton-muller/sim-core', subject: 'Fix solver tolerance', url: '#', badge: 'Review requested' },
];

export function Triage() {
  const { s, put, demo } = useStore();
  const [cards, setCards] = useState<Card[]>(demo ? DEMO : []);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [prio, setPrio] = useState<Prio>(0);
  const [project, setProject] = useState<string | undefined>();
  const mail = !demo && G.wasConnected() && G.gmailOn() && !!G.clientId();
  const gh = !demo && !!ghToken();

  const load = useCallback(async () => {
    if (demo) return;
    setBusy(true); setErr('');
    const out: Card[] = [];
    const errs: string[] = [];
    if (mail) {
      try { out.push(...(await G.listInbox()).map((m) => ({ key: `m:${m.id}`, kind: 'mail' as const, from: m.from, subject: m.subject, url: G.mailUrl(m.id), mailId: m.id, badge: 'Mail' }))); }
      catch (e) { errs.push(e instanceof Error ? e.message : String(e)); }
    }
    if (gh) {
      try { out.push(...(await listGithub()).map((i: GhItem) => ({ key: `g:${i.id}`, kind: 'github' as const, from: i.repo, subject: i.title, url: i.url, badge: i.kind === 'review' ? 'Review requested' : i.kind === 'pr' ? 'PR assigned' : 'Issue assigned' }))); }
      catch (e) { errs.push(e instanceof Error ? e.message : String(e)); }
    }
    setCards(out); setErr(errs.join(' · ')); setBusy(false);
  }, [demo, mail, gh]);
  useEffect(() => { void load(); }, [load]);

  const t = Date.now();
  const hidden = (k: string) => { const r = s.triage[k]; return !!r && !r.deleted && (r.decision !== 'snooze' || (r.until ?? 0) > t); };
  const list = cards.filter((c) => !hidden(c.key));
  const rec = (c: Card, decision: 'todo' | 'read' | 'drop' | 'snooze', task?: string) => {
    if (demo) { setCards((x) => x.filter((y) => y.key !== c.key)); return; }
    put('triage', { id: c.key, decision, subject: c.subject, from: c.from, task, until: decision === 'snooze' ? withTime(addDays(dateKey(t), 1), '08:00') : undefined });
  };
  const todo = (c: Card) => rec(c, 'todo', put('tasks', { title: c.subject, prio, project, source: { kind: c.kind, ref: c.key, url: c.url } }));
  const read = async (c: Card) => {
    try { if (c.mailId) await G.archiveMail(c.mailId); rec(c, 'read'); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };

  return (
    <div>
      <div className="row" style={{ margin: '8px 0 4px' }}>
        <span className="muted num" style={{ marginRight: 6 }}>{list.length}</span>
        <span className="muted" style={{ fontSize: 12 }}>new to-dos get</span>
        <PrioPick value={prio} onChange={setPrio} />
        <ProjectPick s={s} value={project} onChange={setProject} />
        <span className="sp" />
        {!demo && <IconBtn n="refresh" label="Refresh inbox" onClick={() => void load()} disabled={busy} className={busy ? 'spin' : ''} />}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      {!demo && !mail && !gh && (
        <p className="muted">Turn on Gmail under Google, or add a GitHub token, in <a href="#/settings">Settings</a> to fill this inbox. Only sender and subject are read, never message bodies.</p>
      )}
      {list.map((c) => (
        <article className="mail" key={c.key}>
          <span className="ico" title={c.badge}><Ic n={c.kind === 'mail' ? 'mail' : 'pr'} size={18} /></span>
          <div className="body">
            <div className="from">{c.from}{c.kind === 'github' ? ` · ${c.badge}` : ''}</div>
            <a className="subj" href={c.url} target="_blank" rel="noreferrer">{c.subject}</a>
            <div className="acts">
              <button className="ib todo" aria-label="Make a to-do" title="Make a to-do" onClick={() => todo(c)}><Ic n="plus" size={18} /></button>
              <button className="ib" aria-label={c.kind === 'mail' ? 'Read and archive' : 'Mark read'} title={c.kind === 'mail' ? 'Read and archive' : 'Mark read'} onClick={() => void read(c)}><Ic n="archive" size={18} /></button>
              <button className="ib" aria-label="Snooze until tomorrow" title="Snooze until tomorrow" onClick={() => rec(c, 'snooze')}><Ic n="clock" size={18} /></button>
              <button className="ib" aria-label="Drop" title="Drop" onClick={() => rec(c, 'drop')}><Ic n="x" size={18} /></button>
            </div>
          </div>
        </article>
      ))}
      {!list.length && !busy && (demo || mail || gh) && <p className="muted">Inbox zero.</p>}
    </div>
  );
}
