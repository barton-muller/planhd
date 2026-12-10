import { useCallback, useEffect, useState } from 'react';
import { useStore } from '../store';
import { PRIO_LABEL, addDays, dateKey, withTime, type Prio } from '../model';
import { ProjectSelect } from '../ui';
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
  const mail = !demo && G.wasConnected() && !!G.clientId();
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
    const until = decision === 'snooze' ? withTime(addDays(dateKey(t), 1), '08:00') : undefined;
    if (demo) { setCards((x) => x.filter((y) => y.key !== c.key)); return; }
    put('triage', { id: c.key, decision, subject: c.subject, from: c.from, task, until });
  };
  const todo = (c: Card) => {
    const id = put('tasks', { title: c.subject, prio, project, source: { kind: c.kind, ref: c.key, url: c.url } });
    rec(c, 'todo', id);
  };
  const read = async (c: Card) => {
    try { if (c.mailId) await G.archiveMail(c.mailId); rec(c, 'read'); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };

  if (!demo && !mail && !gh) {
    return (
      <div className="card" style={{ marginTop: 14 }}>
        <p style={{ marginTop: 0 }}><b>Triage turns your inbox into decisions.</b> Each item becomes a to-do, is read and archived, snoozed to tomorrow, or dropped. Message bodies are never read or stored: only sender and subject.</p>
        <p>Connect Gmail and Google Calendar, or add a GitHub token for review requests and assigned issues, in <a href="#/settings">Settings</a>.</p>
      </div>
    );
  }
  return (
    <div>
      <div className="row" style={{ margin: '14px 0 4px' }}>
        <span className="muted">{list.length} to triage</span>
        <button className="btn sm" onClick={() => void load()} disabled={busy}>{busy ? 'Loading…' : 'Refresh'}</button>
        <span style={{ flex: 1 }} />
        <select aria-label="Priority for new to-dos" value={prio} onChange={(e) => setPrio(Number(e.target.value) as Prio)}>{[3, 2, 1, 0].map((p) => <option key={p} value={p}>{PRIO_LABEL[p]} priority</option>)}</select>
        <ProjectSelect s={s} value={project} onChange={setProject} label="Project for new to-dos" />
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      {list.map((c) => (
        <article className="mail" key={c.key}>
          <div><span className="badge">{c.badge}</span><span className="muted" style={{ fontSize: 13 }}>{c.from}</span></div>
          <a href={c.url} target="_blank" rel="noreferrer" style={{ color: 'var(--tx)', fontWeight: 600, textDecoration: 'none' }}>{c.subject}</a>
          <div className="acts">
            <button className="btn sm pri" onClick={() => todo(c)}>To-do</button>
            <button className="btn sm" onClick={() => void read(c)}>{c.kind === 'mail' ? 'Read, archive' : 'Read'}</button>
            <button className="btn sm" onClick={() => rec(c, 'snooze')}>Snooze</button>
            <button className="btn sm" onClick={() => rec(c, 'drop')}>Drop</button>
          </div>
        </article>
      ))}
      {!list.length && !busy && <p className="muted">Inbox zero. Nothing to triage.</p>}
    </div>
  );
}
