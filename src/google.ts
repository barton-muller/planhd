import { lsGet, lsSet, ssGet, ssSet } from './storage';
import { BRAND } from './brand';

// Google sign-in through Google Identity Services (a script from accounts.google.com). The access token lives one hour and is
// kept in sessionStorage. Nothing but calendar events and message headers is read; message bodies are never requested or stored.
const CAL = ['https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/calendar.readonly'];
// Gmail is opt-in: it needs the Gmail API enabled in the Google project.
export const gmailOn = () => lsGet('gmail') === '1';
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
export async function token(interactive = false): Promise<string> {
  const t = readTok();
  if (t && t.exp > Date.now() + 60_000) return t.v;
  const id = clientId();
  if (!id) throw new Error('Add a Google client ID in Settings first.');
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
export const disconnect = () => { ssSet('gtok', 'null'); lsSet('gconnected', '0'); };

async function api<T>(url: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${await token()}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (r.status === 401) { ssSet('gtok', 'null'); throw new Error('Google session expired. Tap Connect in Settings.'); }
  if (!r.ok) throw new Error(`Google ${r.status}: ${(await r.text()).slice(0, 160)}`);
  return r.status === 204 ? (undefined as T) : ((await r.json()) as T);
}

// ---- calendar ----
export interface CalInfo { id: string; name: string; color: string; primary: boolean }
export interface CalEvent { id: string; cal: string; title: string; start: number; end: number; allDay: boolean; planhd?: string }
const C = 'https://www.googleapis.com/calendar/v3';

export async function listCalendars(): Promise<CalInfo[]> {
  const j = await api<{ items: { id: string; summary: string; summaryOverride?: string; backgroundColor?: string; primary?: boolean }[] }>(`${C}/users/me/calendarList?minAccessRole=reader`);
  return j.items.map((c) => ({ id: c.id, name: c.summaryOverride || c.summary, color: c.backgroundColor ?? '#878580', primary: !!c.primary }));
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
export async function listInbox(max = 30): Promise<Mail[]> {
  const q = new URLSearchParams({ q: 'in:inbox is:unread', maxResults: String(max) });
  const j = await api<{ messages?: { id: string }[] }>(`${G}/messages?${q}`);
  const out = await Promise.all((j.messages ?? []).map(async ({ id }) => {
    const m = await api<{ internalDate: string; payload: { headers: { name: string; value: string }[] } }>(
      `${G}/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`);
    const h = (n: string) => m.payload.headers.find((x) => x.name.toLowerCase() === n)?.value ?? '';
    return { id, from: h('from').replace(/<.*>/, '').replace(/"/g, '').trim() || h('from'), subject: h('subject') || '(no subject)', date: Number(m.internalDate) };
  }));
  return out.sort((a, b) => b.date - a.date);
}
export const archiveMail = (id: string) =>
  api<unknown>(`${G}/messages/${id}/modify`, { method: 'POST', body: JSON.stringify({ removeLabelIds: ['INBOX', 'UNREAD'] }) });
export const mailUrl = (id: string) => `https://mail.google.com/mail/u/0/#inbox/${id}`;
