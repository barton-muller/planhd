import { del, get, lsGet, lsSet, set, ssGet, ssSet } from './storage';
import { BRAND } from './brand';
import { hasWidget, nativeGoogleToken } from './android';

// Google sign-in through Google Identity Services (a script from accounts.google.com). The access token lives one hour and is
// kept in sessionStorage. Nothing but calendar events and message headers is read; message bodies are never requested or stored.
const CAL = ['https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/calendar.readonly'];
// Gmail is included by default; it can be switched off in Settings.
export const gmailOn = () => lsGet('gmail') !== '0';
export const setGmailOn = (on: boolean) => { lsSet('gmail', on ? '1' : '0'); lsSet('gconnected', '0'); ssSet('gtok', 'null'); };
const scopes = () => [...CAL, ...(gmailOn() ? ['https://www.googleapis.com/auth/gmail.modify'] : [])].join(' ');

interface TokenResponse { access_token?: string; expires_in?: number; error?: string }
interface TokenClient { requestAccessToken(o?: { prompt?: string }): void }
declare global {
  interface Window {
    google?: { accounts: { oauth2: { initTokenClient(c: { client_id: string; scope: string; callback: (r: TokenResponse) => void; error_callback?: (e: { type: string }) => void }): TokenClient } } };
  }
}

export const clientId = () => lsGet('gclient') || BRAND.googleClientId;
export const setClientId = (v: string) => lsSet('gclient', v.trim());
export const wasConnected = () => lsGet('gconnected') === '1';

let gis: Promise<void> | null = null;
const loadGis = () =>
  (gis ??= new Promise<void>((res, rej) => {
    if (window.google?.accounts) return res();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = () => res();
    s.onerror = () => { gis = null; rej(new Error('Could not load Google sign-in (offline or blocked).')); };
    document.head.appendChild(s);
  }));

const readTok = (): { v: string; exp: number } | null => {
  try { return JSON.parse(ssGet('gtok') ?? 'null'); } catch { return null; }
};

// interactive: true when called from a click, so a consent popup is allowed.
let pending: Promise<string> | null = null;
export async function token(interactive = false): Promise<string> {
  const t = readTok();
  if (t && t.exp > Date.now() + 60_000) return t.v;
  // Several requests at once (calendar and mail load together) must share one sign-in, not open several popups.
  return (pending ??= fetchToken(interactive).finally(() => { pending = null; }));
}
// Inside the Android and Mac apps the sign-in popup of Google Identity Services cannot open (it ends on a blank page), so there the whole
// page goes to Google and comes back with the token in the address. The page's own address must be listed as an authorised redirect URI.
const inShell = () => hasWidget() || '__TAURI_INTERNALS__' in window;
const redirectUri = () => `${location.origin}${location.pathname}`;
function startRedirect(id: string): Promise<string> {
  const state = crypto.randomUUID();
  lsSet('gstate', state);
  const q = new URLSearchParams({ client_id: id, redirect_uri: redirectUri(), response_type: 'token', scope: scopes(), state, include_granted_scopes: 'true', prompt: wasConnected() ? '' : 'consent' });
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
  return new Promise<string>(() => {}); // the page is leaving
}
// Called once at start: picks up the token (or the error) Google put in the address after the redirect.
export function finishGoogleRedirect() {
  const h = new URLSearchParams(location.hash.replace(/^#/, ''));
  const state = h.get('state');
  if (!state || state !== lsGet('gstate') || (!h.has('access_token') && !h.has('error'))) return;
  lsSet('gstate', '');
  if (h.has('access_token')) {
    ssSet('gtok', JSON.stringify({ v: h.get('access_token'), exp: Date.now() + Number(h.get('expires_in') ?? 3600) * 1000 }));
    lsSet('gconnected', '1');
  } else ssSet('google-error', h.get('error') === 'redirect_uri_mismatch' ? `Add ${redirectUri()} as an authorised redirect URI of the Google client.` : `Google sign-in failed: ${h.get('error')}.`);
  history.replaceState(null, '', `${location.pathname}${location.search}#/settings`);
}
async function fetchToken(interactive: boolean): Promise<string> {
  const id = clientId();
  if (!id) throw new Error('Add a Google client ID in Settings first.');
  if (hasWidget()) {
    // Android app: the accounts already on the phone, through Google Play services.
    const tok = await nativeGoogleToken(scopes().split(' '), interactive);
    ssSet('gtok', JSON.stringify({ v: tok, exp: Date.now() + 55 * 60_000 }));
    lsSet('gconnected', '1');
    return tok;
  }
  const invoke = (window as unknown as { __TAURI_INTERNALS__?: { invoke?: (c: string, a: object) => Promise<{ access_token: string; expires_in: number }> } }).__TAURI_INTERNALS__?.invoke;
  if (invoke) {
    // Desktop app: sign in through the system browser, where the Google accounts you already use are.
    try {
      const r = await invoke('google_sign_in', { scopes: scopes().split(' '), interactive });
      ssSet('gtok', JSON.stringify({ v: r.access_token, exp: Date.now() + r.expires_in * 1000 }));
      lsSet('gconnected', '1');
      return r.access_token;
    } catch (e) {
      const m = String(e);
      if (m === 'needs_sign_in') throw new Error('Google needs you to sign in again (tap Sign in with Google in Settings).');
      // No desktop credentials in this build, or the call is not allowed here: fall back to the redirect below.
      if (!/no Google desktop credentials|not allowed|not found|permission/i.test(m)) throw new Error(m);
    }
  }
  if (inShell()) {
    if (!interactive) throw new Error('Google needs you to sign in again (tap Sign in with Google in Settings).');
    return startRedirect(id);
  }
  await loadGis();
  return new Promise<string>((res, rej) => {
    const c = window.google!.accounts.oauth2.initTokenClient({
      client_id: id,
      scope: scopes(),
      callback: (r) => {
        if (!r.access_token) return rej(new Error(r.error || 'Google sign-in failed.'));
        ssSet('gtok', JSON.stringify({ v: r.access_token, exp: Date.now() + (r.expires_in ?? 3600) * 1000 }));
        lsSet('gconnected', '1');
        res(r.access_token);
      },
      error_callback: (e) => rej(new Error(e.type === 'popup_closed' ? 'Sign-in window closed.' : 'Google needs you to sign in again (tap Connect).')),
    });
    c.requestAccessToken({ prompt: interactive ? (wasConnected() ? '' : 'consent') : '' });
  });
}
// Signing out also removes the copies of mail headers and calendar events kept on this device.
export const disconnect = () => {
  ssSet('gtok', 'null'); lsSet('gconnected', '0');
  metaCache = null;
  for (const k of ['mailmeta', 'triagecache', 'evcache']) void del(k);
};

async function api<T>(url: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${await token()}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (r.status === 401) { ssSet('gtok', 'null'); throw new Error('Google session expired. Tap Connect in Settings.'); }
  if (!r.ok) throw new Error(`Google ${r.status}: ${(await r.text()).slice(0, 160)}`);
  return r.status === 204 ? (undefined as T) : ((await r.json()) as T);
}

// ---- calendar ----
export interface CalInfo { id: string; name: string; color: string; primary: boolean; writable: boolean }
export interface CalEvent { id: string; cal: string; title: string; start: number; end: number; allDay: boolean; planhd?: string }
const C = 'https://www.googleapis.com/calendar/v3';

export async function listCalendars(): Promise<CalInfo[]> {
  const j = await api<{ items: { id: string; summary: string; summaryOverride?: string; backgroundColor?: string; primary?: boolean; accessRole?: string }[] }>(`${C}/users/me/calendarList?minAccessRole=reader`);
  return j.items.map((c) => ({ id: c.id, name: c.summaryOverride || c.summary, color: c.backgroundColor ?? '#878580', primary: !!c.primary, writable: c.accessRole === 'owner' || c.accessRole === 'writer' }));
}
interface RawEvent { id: string; summary?: string; status?: string; start: { dateTime?: string; date?: string }; end: { dateTime?: string; date?: string }; extendedProperties?: { private?: Record<string, string> } }
export async function listEvents(cal: string, from: number, to: number): Promise<CalEvent[]> {
  const q = new URLSearchParams({ singleEvents: 'true', orderBy: 'startTime', maxResults: '250', timeMin: new Date(from).toISOString(), timeMax: new Date(to).toISOString() });
  const j = await api<{ items: RawEvent[] }>(`${C}/calendars/${encodeURIComponent(cal)}/events?${q}`);
  return j.items.filter((e) => e.status !== 'cancelled').map((e) => ({
    id: e.id, cal, title: e.summary || '(no title)', allDay: !e.start.dateTime,
    start: new Date(e.start.dateTime ?? `${e.start.date}T00:00:00`).getTime(),
    end: new Date(e.end.dateTime ?? `${e.end.date}T00:00:00`).getTime(),
    planhd: e.extendedProperties?.private?.planhd,
  }));
}
const body = (title: string, start: number, end: number, id?: string) => JSON.stringify({
  summary: title, start: { dateTime: new Date(start).toISOString() }, end: { dateTime: new Date(end).toISOString() },
  ...(id ? { extendedProperties: { private: { planhd: id } } } : {}),
});
export const insertEvent = (cal: string, title: string, start: number, end: number, planhdId: string) =>
  api<{ id: string }>(`${C}/calendars/${encodeURIComponent(cal)}/events`, { method: 'POST', body: body(title, start, end, planhdId) });
export const patchEvent = (cal: string, id: string, title: string, start: number, end: number) =>
  api<unknown>(`${C}/calendars/${encodeURIComponent(cal)}/events/${id}`, { method: 'PATCH', body: body(title, start, end) });
export const deleteEvent = (cal: string, id: string) =>
  api<void>(`${C}/calendars/${encodeURIComponent(cal)}/events/${id}`, { method: 'DELETE' });

// ---- gmail: headers only ----
export interface Mail { id: string; from: string; subject: string; date: number }
const G = 'https://gmail.googleapis.com/gmail/v1/users/me';
// Headers never change, so each message is fetched once and kept on this device only (never synced).
let metaCache: Map<string, Mail> | null = null;
const loadMeta = async () => (metaCache ??= new Map(((await get<Mail[]>('mailmeta')) ?? []).map((m) => [m.id, m])));
export async function listInbox(max = 50): Promise<Mail[]> {
  const q = new URLSearchParams({ q: 'in:inbox is:unread', maxResults: String(max) });
  const [j, cache] = await Promise.all([api<{ messages?: { id: string }[] }>(`${G}/messages?${q}`), loadMeta()]);
  const ids = (j.messages ?? []).map((m) => m.id);
  const missing = ids.filter((id) => !cache.has(id));
  // One message that cannot be read (deleted meanwhile) must not hide the whole inbox.
  await Promise.allSettled(missing.map(async (id) => {
    const m = await api<{ internalDate: string; payload: { headers: { name: string; value: string }[] } }>(
      `${G}/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`);
    const h = (n: string) => m.payload.headers.find((x) => x.name.toLowerCase() === n)?.value ?? '';
    cache.set(id, { id, from: h('from').replace(/<.*>/, '').replace(/"/g, '').trim() || h('from'), subject: h('subject') || '(no subject)', date: Number(m.internalDate) });
  }));
  // The copy on this device only holds what is in the inbox now: a message that was handled anywhere else is dropped here too.
  const keep = new Set(ids);
  let changed = missing.length > 0;
  for (const id of [...cache.keys()]) if (!keep.has(id)) { cache.delete(id); changed = true; }
  if (changed) void set('mailmeta', [...cache.values()]);
  return ids.flatMap((id) => cache.get(id) ?? []).sort((a, b) => b.date - a.date);
}
// Drop one message from the copy kept on this device.
export const forgetMail = (id: string) => { void loadMeta().then((c) => { if (c.delete(id)) void set('mailmeta', [...c.values()]); }); };
export interface FullMail { id: string; threadId: string; from: string; to: string; replyTo: string; subject: string; messageId: string; references: string; date: number; body: string }
interface Part { mimeType: string; body?: { data?: string }; parts?: Part[]; headers?: { name: string; value: string }[] }
const b64 = (d: string) => new TextDecoder().decode(Uint8Array.from(atob(d.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
const findPart = (p: Part, type: string): string | null => {
  if (p.mimeType === type && p.body?.data) return b64(p.body.data);
  for (const c of p.parts ?? []) { const r = findPart(c, type); if (r !== null) return r; }
  return null;
};
// Inert parse: no scripts run, nothing is loaded; only the text is kept.
const htmlText = (html: string) => {
  const d = new DOMParser().parseFromString(html, 'text/html');
  d.querySelectorAll('script,style,head').forEach((n) => n.remove());
  d.querySelectorAll('br').forEach((n) => n.replaceWith('\n'));
  d.querySelectorAll('p,div,li,tr,h1,h2,h3,h4,blockquote').forEach((n) => n.append('\n'));
  return (d.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
};
// Read in full for display. The text is kept in component state only, never saved or synced.
export async function getMail(id: string): Promise<FullMail> {
  const m = await api<{ id: string; threadId: string; internalDate: string; payload: Part }>(`${G}/messages/${id}?format=full`);
  const h = (n: string) => m.payload.headers?.find((x) => x.name.toLowerCase() === n)?.value ?? '';
  const plain = findPart(m.payload, 'text/plain');
  const html = plain === null ? findPart(m.payload, 'text/html') : null;
  return { id, threadId: m.threadId, from: h('from'), to: h('to'), replyTo: h('reply-to'), subject: h('subject'), messageId: h('message-id'), references: h('references'), date: Number(m.internalDate), body: plain ?? (html !== null ? htmlText(html) : '(no text content)') };
}
const clean = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();
const subj = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${btoa(String.fromCharCode(...new TextEncoder().encode(s)))}?=`);
export async function sendMail(o: { to: string; subject: string; body: string; threadId?: string; inReplyTo?: string; references?: string }) {
  const head = [`To: ${clean(o.to)}`, `Subject: ${subj(clean(o.subject))}`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset="UTF-8"', 'Content-Transfer-Encoding: 8bit',
    ...(o.inReplyTo ? [`In-Reply-To: ${clean(o.inReplyTo)}`, `References: ${clean(`${o.references ?? ''} ${o.inReplyTo}`)}`] : [])];
  const bytes = new TextEncoder().encode(`${head.join('\r\n')}\r\n\r\n${o.body}`);
  const raw = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return api<{ id: string }>(`${G}/messages/send`, { method: 'POST', body: JSON.stringify({ raw, threadId: o.threadId }) });
}
export const trashMail = (id: string) => api<unknown>(`${G}/messages/${id}/trash`, { method: 'POST' });
export const markRead = (id: string) =>
  api<unknown>(`${G}/messages/${id}/modify`, { method: 'POST', body: JSON.stringify({ removeLabelIds: ['UNREAD'] }) });
// Archive = out of the inbox (it stays under All Mail in Gmail).
export const archiveMail = (id: string) =>
  api<unknown>(`${G}/messages/${id}/modify`, { method: 'POST', body: JSON.stringify({ removeLabelIds: ['INBOX', 'UNREAD'] }) });
export const mailUrl = (id: string) => `https://mail.google.com/mail/u/0/#inbox/${id}`;
