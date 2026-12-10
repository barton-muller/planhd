import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Ic } from '../icons';
import { IconBtn, PrioPick, ProjectPick } from '../ui';
import type { FullMail } from '../google';
import type { Prio, State } from '../model';

// Mail from HTML conversion arrives with runs of blank lines, odd spaces and invisible characters.
export const tidy = (t: string) =>
  t.replace(/[​-‍⁠﻿͏­]/g, '').replace(/ /g, ' ').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();

// Splits a message into what was written and the quoted thread below it.
export function splitQuoted(text: string): [string, string] {
  const lines = text.split('\n');
  const at = (i: number) => (lines[i] ?? '').trim();
  for (let i = 1; i < lines.length; i++) {
    const l = at(i);
    const wrote = /^On .{5,240}wrote:$/.test(l) || (/^On .{5,240}$/.test(l) && /^.{0,80}wrote:$/.test(at(i + 1)));
    const orig = /^-{2,}\s*(Original|Forwarded) [Mm]essage/.test(l) || (/^_{5,}$/.test(l) && /^From:/.test(at(i + 1))) || (/^From: .+/.test(l) && /^(Sent|Date):/.test(at(i + 1)));
    const quote = l.startsWith('>') && lines.slice(i).every((x) => !x.trim() || x.trim().startsWith('>'));
    if (wrote || orig || quote) return [lines.slice(0, i).join('\n').trimEnd(), lines.slice(i).join('\n').trim()];
  }
  return [text, ''];
}

function Screen({ children }: { children: ReactNode }) {
  return createPortal(<div className="mailview" role="dialog" aria-modal="true">{children}</div>, document.body);
}

interface ViewProps {
  s: State; subject: string; from: string; full: FullMail | null;
  prio: Prio; setPrio(p: Prio): void; project?: string; setProject(p: string | undefined): void;
  onClose(): void; onTodo(): void; onRead(): void; onArchive(): void; onSnooze(): void; onTrash(): void;
  onSend(text: string): Promise<boolean>;
}

export function MailView(p: ViewProps) {
  const [reply, setReply] = useState('');
  const [showQ, setShowQ] = useState(false);
  const [sending, setSending] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onClose(); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [p]);
  const [main, quoted] = p.full ? splitQuoted(tidy(p.full.body)) : ['', ''];
  const send = async () => { setSending(true); if (await p.onSend(reply)) p.onClose(); setSending(false); };
  return (
    <Screen>
      <div className="mv-bar">
        <IconBtn n="chevl" label="Back" onClick={p.onClose} />
        <span className="sp" />
        <PrioPick value={p.prio} onChange={p.setPrio} />
        <ProjectPick s={p.s} value={p.project} onChange={p.setProject} />
        <button className="ib todo" aria-label="Make a to-do" title="Make a to-do" onClick={p.onTodo}><Ic n="plus" size={18} /></button>
        <IconBtn n="eye" label="Mark as read" onClick={p.onRead} />
        <IconBtn n="archive" label="Archive (moves to All Mail)" onClick={p.onArchive} />
        <IconBtn n="clock" label="Snooze until tomorrow" onClick={p.onSnooze} />
        <IconBtn n="trash" label="Delete (move to Trash)" onClick={p.onTrash} />
      </div>
      <div className="mv-body">
        <h1 className="mv-subj">{p.subject}</h1>
        <div className="muted mv-meta">{p.full?.from ?? p.from}{p.full && <> · {new Date(p.full.date).toLocaleString()}</>}</div>
        {!p.full ? <p className="muted">Loading…</p> : (
          <>
            <pre className="msg">{main || '(empty)'}</pre>
            {quoted && <button className="chip" aria-expanded={showQ} onClick={() => setShowQ(!showQ)}>{showQ ? 'Hide quoted text' : '⋯ Show quoted text'}</button>}
            {showQ && <pre className="msg quoted">{quoted}</pre>}
          </>
        )}
      </div>
      <div className="mv-reply">
        <div className="mv-to muted">Reply to {p.full ? (p.full.replyTo || p.full.from) : p.from}</div>
        <textarea aria-label="Reply" placeholder="Write a reply" value={reply} onChange={(e) => setReply(e.target.value)} />
        <div className="row"><span className="sp" /><button className="ib fill big" aria-label="Send reply" title="Send reply" disabled={!reply.trim() || !p.full || sending} onClick={() => void send()}><Ic n="send" size={20} /></button></div>
      </div>
    </Screen>
  );
}

export function Compose({ onClose, onSend }: { onClose(): void; onSend(m: { to: string; subject: string; body: string }): Promise<boolean> }) {
  const [m, setM] = useState({ to: '', subject: '', body: '' });
  const [sending, setSending] = useState(false);
  const send = async () => { setSending(true); if (await onSend(m)) onClose(); setSending(false); };
  return (
    <Screen>
      <div className="mv-bar">
        <IconBtn n="chevl" label="Discard and go back" onClick={onClose} />
        <span className="sp" />
        <button className="ib fill big" aria-label="Send" title="Send" disabled={!m.to.trim() || !m.body.trim() || sending} onClick={() => void send()}><Ic n="send" size={20} /></button>
      </div>
      <div className="mv-compose">
        <input aria-label="To" placeholder="To" inputMode="email" autoCapitalize="none" value={m.to} onChange={(e) => setM({ ...m, to: e.target.value })} />
        <input aria-label="Subject" placeholder="Subject" value={m.subject} onChange={(e) => setM({ ...m, subject: e.target.value })} />
        <textarea aria-label="Message" placeholder="Message" value={m.body} onChange={(e) => setM({ ...m, body: e.target.value })} />
      </div>
    </Screen>
  );
}
