import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPE } from 'react';
import { useStore } from '../store';
import { addDays, dateKey, dayEnd, dayStart, dur, durShort, hm, keyToDate, liveList, withTime, type Box, type Entry, type Id } from '../model';
import { Ic, icon, svgOf } from '../icons';
import { IconBtn, ProjectPick, Sheet, Tip, cvar, projColor, useNow, useUi } from '../controls';
import * as G from '../google';
import { get, lsGet, lsSet, set } from '../storage';

// Events by calendars and day, kept on this device so the day opens without waiting for Google.
const evCache = new Map<string, G.CalEvent[]>();
const evReady = get<Record<string, G.CalEvent[]>>('evcache').then((o) => { for (const [k, v] of Object.entries(o ?? {})) if (!evCache.has(k)) evCache.set(k, v); }).catch(() => {});
const persist = () => void set('evcache', Object.fromEntries([...evCache].slice(-24)));

const SNAP = 15, MIN_HH = 24, MAX_HH = 160;
const snap = (ms: number) => Math.round(ms / (SNAP * 60000)) * SNAP * 60000;
const normTitle = (t: string) => t.toLowerCase().replace(/\s+/g, ' ').trim();
const toLocalInput = (ts: number) => `${dateKey(ts)}T${hm(ts)}`;
const fromLocalInput = (v: string) => { const [d, t] = v.split('T'); return d && t ? withTime(d, t) : NaN; };

interface Item { key: string; kind: 'box' | 'entry' | 'run' | 'event'; start: number; end: number; label: string; sub?: string; color?: string; id: Id }
interface Placed extends Item { col: number; cols: number }
function layout(items: Item[]): Placed[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Placed[] = [];
  let cluster: Placed[] = [];
  let clusterEnd = 0;
  const flush = () => { const n = Math.max(1, ...cluster.map((c) => c.col + 1)); cluster.forEach((c) => (c.cols = n)); out.push(...cluster); cluster = []; };
  for (const it of sorted) {
    if (cluster.length && it.start >= clusterEnd) flush();
    const used = new Set(cluster.filter((c) => c.end > it.start).map((c) => c.col));
    let col = 0;
    while (used.has(col)) col++;
    cluster.push({ ...it, col, cols: 1 });
    clusterEnd = Math.max(clusterEnd, it.end);
  }
  flush();
  return out;
}

export function Plan() {
  const { s, put, remove, start, stop, settings, demo, batch } = useStore();
  const START_H = 0, END_H = 24;
  const workA = settings.dayStart, workB = settings.dayEnd;
  const [HH, setHh] = useState(() => Math.min(MAX_HH, Math.max(MIN_HH, Number(lsGet('planhh')) || 52)));
  const H = (END_H - START_H) * HH;
  const hhRef = useRef(HH);
  hhRef.current = HH;
  const anchor = useRef<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  // Zooming out stops where the whole day fits the visible area.
  const minHH = () => {
    const sc = wrapRef.current?.closest('[data-scroll]') as HTMLElement | null;
    const room = sc ? sc.clientHeight - (headRef.current?.offsetHeight ?? 0) - 6 : 0;
    return Math.max(MIN_HH, room / 24);
  };
  const todayKey = dateKey(Date.now());
  const [date, setDate] = useState(todayKey);
  const { armed, setArmed } = useUi();
  const [sel, setSel] = useState<{ kind: Item['kind']; id: Id } | null>(null);
  const [events, setEvents] = useState<G.CalEvent[]>([]);
  const [err, setErr] = useState('');
  const [lift, setLift] = useState<Id | null>(null);
  const [drag, setDrag] = useState<{ kind: 'box' | 'event' | 'entry'; id: Id; start: number; end: number } | null>(null);
  const now = useNow(30000, date === todayKey);
  const gridRef = useRef<HTMLDivElement>(null);
  const a = dayStart(date), b = dayEnd(date);
  const connected = !demo && G.wasConnected() && !!G.clientId();
  const calKey = settings.cals.join(',');

  useEffect(() => {
    if (demo) {
      const ev = (id: string, title: string, a1: string, b1: string) => ({ id, cal: 'demo', title, start: withTime(date, a1), end: withTime(date, b1), allDay: false });
      setEvents([ev('d0', 'Team stand-up', '08:30', '08:45'), ev('d3', 'Design review', '10:00', '11:00'), ev('d4', 'Lunch with Sam', '12:15', '13:00'), ev('d1', 'Planning meeting', '13:00', '14:00'), ev('d2', 'Customer call', '15:30', '16:30'), ev('d5', 'Gym', '18:00', '19:00')]);
      return;
    }
    if (!connected) { setEvents([]); return; }
    let live = true;
    const cals = settings.cals.length ? settings.cals : ['primary'];
    const keyOf = (d: string) => `${cals.join(',')}:${d}`;
    // Show what was fetched before at once, then refresh quietly. Neighbouring days are fetched ahead so paging is instant.
    setEvents(evCache.get(keyOf(date)) ?? []);
    void evReady.then(() => { if (live && evCache.has(keyOf(date))) setEvents((cur) => (cur.length ? cur : evCache.get(keyOf(date))!)); });
    const load = async (d: string) => {
      const r = (await Promise.all(cals.map((c) => G.listEvents(c, dayStart(d), dayEnd(d))))).flat();
      evCache.set(keyOf(d), r);
      persist();
      return r;
    };
    load(date).then((r) => { if (live) { setEvents(r); setErr(''); } }).catch((e) => live && setErr(e instanceof Error ? e.message : String(e)));
    for (const d of [addDays(date, -1), addDays(date, 1)]) if (!evCache.has(keyOf(d))) void load(d).catch(() => {});
    return () => { live = false; };
  }, [demo, date, connected, a, b, calKey]);

  useEffect(() => {
    const y = date === todayKey ? ((Date.now() - a) / 3600000) * HH - 200 : workA * HH - 10;
    const sc = gridRef.current?.closest('[data-scroll]');
    const top = Math.max(0, (gridRef.current?.offsetTop ?? 0) + y);
    if (sc && sc !== document.body) (sc as HTMLElement).scrollTo({ top }); else window.scrollTo({ top });
  }, [date, todayKey, a]);

  // ---- mirroring timeboxes to Google Calendar (one way, only when switched on) ----
  const calId = settings.mirrorCal || settings.cals[0] || 'primary';
  const mirror = async (box: Box, title: string) => {
    if (!connected || !settings.mirror || box.local) return;
    try {
      if (box.deleted) { if (box.gcal) await G.deleteEvent(box.gcal.cal, box.gcal.id); }
      else if (box.gcal) await G.patchEvent(box.gcal.cal, box.gcal.id, title, box.start, box.end);
      else { const r = await G.insertEvent(calId, title, box.start, box.end, box.id); put('boxes', { id: box.id, gcal: { cal: calId, id: r.id } }); }
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };
  const taskTitle = (id: Id) => s.tasks[id]?.title ?? '(task)';
  const saveBox = (id: Id, p: Partial<Box>) => {
    put('boxes', { id, ...p });
    const box = { ...s.boxes[id]!, ...p } as Box;
    void mirror(box, taskTitle(box.task));
  };
  const dropBox = (id: Id) => {
    const box = s.boxes[id]!;
    remove('boxes', id);
    void mirror({ ...box, deleted: true }, '');
    setSel(null);
  };

  // ---- data for this day ----
  const boxes = liveList(s.boxes).filter((x) => x.end > a && x.start < b);
  const entries = liveList(s.entries).filter((x) => x.end > a && x.start < b);
  const run = s.running.value;
  const clip = (x: number) => Math.min(b, Math.max(a, x));
  const planItems: Item[] = boxes.map((x) => {
    const d = x;
    const t = s.tasks[x.task];
    return { key: x.id, id: x.id, kind: 'box', start: d.start, end: d.end, label: t?.title ?? '(task)', sub: t?.project ? s.projects[t.project]?.name : undefined, color: cvar(projColor(s, t?.project)) };
  });
  const evKey = (e: G.CalEvent) => `${e.cal}:${e.id}`;
  // A project given to an event also applies to every event with the same title (a rule kept under title:<name>).
  const evProject = (e: G.CalEvent) => { const v = s.evmeta[evKey(e)] ?? s.evmeta[`title:${normTitle(e.title)}`]; return v && !v.deleted ? v.project : undefined; };
  const setEvProject = (e: G.CalEvent, project: Id | undefined) => { put('evmeta', { id: evKey(e), project }); put('evmeta', { id: `title:${normTitle(e.title)}`, project }); };
  const evItems: Item[] = events.filter((e) => !e.allDay && !e.planhd).map((e) => {
    const k = evKey(e);
    const d = e;
    const pr = evProject(e);
    return { key: k, id: k, kind: 'event', start: d.start, end: d.end, label: e.title, color: pr ? cvar(projColor(s, pr)) : undefined };
  });
  const trItems: Item[] = entries.map((e) => { return ({ key: e.id, id: e.id, kind: 'entry' as const, start: e.start, end: e.end, label: e.desc || (e.task ? taskTitle(e.task) : '(no description)'), sub: e.project ? s.projects[e.project]?.name : undefined, color: cvar(projColor(s, e.project)) }); });
  if (run && run.start < b && now > a) trItems.push({ key: 'run', id: 'run', kind: 'run', start: run.start, end: Math.max(now, run.start + 60000), label: run.desc || (run.task ? taskTitle(run.task) : 'Running'), sub: 'running', color: cvar(projColor(s, run.project)) });
  const allDay = events.filter((e) => e.allDay);

  const sum = (xs: { start: number; end: number }[]) => xs.reduce((t, x) => t + Math.max(0, clip(x.end) - clip(x.start)), 0);
  const planned = sum(boxes), tracked = sum(trItems), busy = sum(evItems);

  // tray: tasks flagged for this day without a timebox
  const planned_ids = new Set(boxes.map((x) => x.task));
  const open = liveList(s.tasks).filter((t) => !t.done && !t.parent);
  const tray = open.filter((t) => !planned_ids.has(t.id) && t.today && (date === todayKey ? t.today <= date : t.today === date));

  const y = (ts: number) => ((clip(ts) - a) / 3600000 - START_H) * HH;
  const yClamp = (ts: number) => Math.min(H, Math.max(0, y(ts)));

  const placeAt = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!armed || e.target !== e.currentTarget) return;
    const r = e.currentTarget.getBoundingClientRect();
    const ms = a + (START_H * 3600000) + ((e.clientY - r.top) / HH) * 3600000;
    const st = Math.min(snap(ms), b - 15 * 60000);
    const t = s.tasks[armed]!;
    const id = put('boxes', { task: armed, start: st, end: st + (t.est ?? 60) * 60000 });
    put('tasks', { id: armed, today: t.today && t.today <= date ? t.today : date });
    void mirror({ id, task: armed, start: st, end: st + (t.est ?? 60) * 60000, updatedAt: 0 }, t.title);
    setArmed(null);
    setSel({ kind: 'box', id });
  };

  // Mouse: drag at once. Touch: press and hold for a moment, then drag (so scrolling never moves a block). Hold and release
  // without moving opens the editor, like a tap.
  const beginDrag = (e: RPE<HTMLElement>, cur: { start: number; end: number }, mode: 'move' | 'resize', tag: { kind: 'box' | 'event' | 'entry'; id: Id }, commit: (v: { start: number; end: number }) => void, tap: () => void) => {
    e.stopPropagation();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = e.currentTarget;
    const pid = e.pointerId;
    const touch = e.pointerType !== 'mouse';
    const y0 = e.clientY, x0 = e.clientX;
    let active = !touch, moved = false, dead = false;
    let last = { start: cur.start, end: cur.end };
    const noScroll = (ev: TouchEvent) => { if (ev.cancelable) ev.preventDefault(); };
    const done = () => {
      clearTimeout(timer);
      el.removeEventListener('pointermove', mv);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancel);
      document.removeEventListener('touchmove', noScroll);
      setLift(null);
      setDrag(null);
    };
    const timer = window.setTimeout(() => {
      if (!touch) return;
      active = true;
      setLift(tag.id);
      navigator.vibrate?.(12);
      document.addEventListener('touchmove', noScroll, { passive: false });
      try { el.setPointerCapture(pid); } catch { /* pointer already gone */ }
    }, 350);
    if (!touch) { clearTimeout(timer); try { el.setPointerCapture(pid); } catch { /* ignore */ } }
    function mv(ev: PointerEvent) {
      if (ev.pointerId !== pid) return;
      const dy = ev.clientY - y0, dx = ev.clientX - x0;
      if (!active) { if (Math.hypot(dx, dy) > 8) { dead = true; done(); } return; }
      if (Math.abs(dy) > 4) moved = true;
      const dms = snap((dy / HH) * 3600000);
      if (mode === 'move') {
        const shift = Math.min(b - cur.end, Math.max(a - cur.start, dms));
        last = { start: cur.start + shift, end: cur.end + shift };
      } else last = { start: cur.start, end: Math.min(b, Math.max(cur.start + SNAP * 60000, cur.end + dms)) };
      if (moved) setDrag({ ...tag, ...last });
    }
    function up(ev: PointerEvent) {
      if (ev.pointerId !== pid || dead) return;
      done();
      if (moved) commit(last); else tap();
    }
    function cancel(ev: PointerEvent) { if (ev.pointerId === pid) { dead = true; done(); } }
    el.addEventListener('pointermove', mv);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', cancel);
  };

  const saveEvent = async (ev: G.CalEvent, v: { start: number; end: number }) => {
    const same = (x: G.CalEvent) => evKey(x) === evKey(ev);
    setEvents((xs) => xs.map((x) => (same(x) ? { ...x, ...v } : x)));
    for (const [k, xs] of evCache) evCache.set(k, xs.map((x) => (same(x) ? { ...x, ...v } : x)));
    if (demo) return;
    try { await G.patchEvent(ev.cal, ev.id, ev.title, v.start, v.end); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); setEvents((xs) => xs.map((x) => (same(x) ? ev : x))); }
  };

  const winA = a, winB = b;
  const lane = (items: Item[], kind: 'plan' | 'track' | 'cal') => layout(items.filter((i) => i.end > winA && i.start < winB)).map((it) => {
    const o = drag && drag.kind === it.kind && drag.id === it.id ? drag : it;
    const top = yClamp(o.start), h = Math.max(16, yClamp(o.end) - top);
    const style: CSSProperties & Record<string, string | number> = { top, height: h, left: `calc(${(it.col / it.cols) * 100}% + 3px)`, width: `calc(${100 / it.cols}% - 6px)`, right: 'auto', '--c': it.color ?? 'var(--base)' };
    const selected = sel?.kind === it.kind && sel.id === it.id;
    const text = <><b>{it.label}</b>{h > 34 && <><br />{hm(o.start)}–{hm(o.end)}</>}</>;
    if (it.kind === 'box') {
      const bx = s.boxes[it.id]!;
      const tag = { kind: 'box' as const, id: it.id };
      const tap = () => setSel({ kind: 'box', id: it.id });
      return (
        <div key={it.key} role="button" tabIndex={0} aria-label={`Timebox ${it.label} ${hm(it.start)} to ${hm(it.end)}`} className={`blk${selected ? ' sel' : ''}${lift === it.id ? ' lifted' : ''}`} style={style} onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => beginDrag(e, bx, 'move', tag, (v) => saveBox(bx.id, v), tap)} onKeyDown={(e) => e.key === 'Enter' && tap()}>
          {text}
          <span className="rs" onPointerDown={(e) => beginDrag(e, bx, 'resize', tag, (v) => saveBox(bx.id, v), tap)} />
        </div>
      );
    }
    if (it.kind === 'event') {
      const ev = events.find((x) => evKey(x) === it.id)!;
      const tag = { kind: 'event' as const, id: it.id };
      const tap = () => setSel({ kind: 'event', id: it.id });
      return (
        <div key={it.key} role="button" tabIndex={0} aria-label={`Event ${it.label} ${hm(it.start)} to ${hm(it.end)}`} className={`blk event${it.color ? ' has' : ''}${selected ? ' sel' : ''}${lift === it.id ? ' lifted' : ''}`} style={style} onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => beginDrag(e, ev, 'move', tag, (v) => void saveEvent(ev, v), tap)} onKeyDown={(e) => e.key === 'Enter' && tap()}>
          {text}
          <span className="rs" onPointerDown={(e) => beginDrag(e, ev, 'resize', tag, (v) => void saveEvent(ev, v), tap)} />
        </div>
      );
    }
    if (it.kind === 'entry') {
      const en = s.entries[it.id]!;
      const tag = { kind: 'entry' as const, id: it.id };
      const tap = () => setSel({ kind: 'entry', id: it.id });
      return (
        <div key={it.key} role="button" tabIndex={0} aria-label={`Tracked ${it.label} ${hm(it.start)} to ${hm(it.end)}`} className={`blk tracked${selected ? ' sel' : ''}${lift === it.id ? ' lifted' : ''}`} style={style} onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => beginDrag(e, en, 'move', tag, (v) => put('entries', { id: en.id, ...v }), tap)} onKeyDown={(e) => e.key === 'Enter' && tap()}>
          {text}
          <span className="rs" onPointerDown={(e) => beginDrag(e, en, 'resize', tag, (v) => put('entries', { id: en.id, ...v }), tap)} />
        </div>
      );
    }
    return (
      <button key={it.key} className={`blk ${kind === 'track' ? 'tracked' : 'event'}${selected ? ' sel' : ''}`} style={style} onClick={() => setSel({ kind: it.kind, id: it.id })}>{text}</button>
    );
  });

  // Pinch (two fingers) or ctrl + wheel changes the hour height, keeping the middle of the screen in place.
  const zoomTo = (next: number) => {
    const el = wrapRef.current;
    const sc = el?.closest('[data-scroll]') as HTMLElement | null;
    const clamped = Math.min(MAX_HH, Math.max(minHH(), next));
    if (!el || !sc || clamped === hhRef.current) return;
    const gridTop = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
    anchor.current = (sc.scrollTop + sc.clientHeight / 2 - gridTop) / hhRef.current;
    hhRef.current = clamped;
    setHh(clamped);
  };
  useLayoutEffect(() => {
    const el = wrapRef.current;
    const sc = el?.closest('[data-scroll]') as HTMLElement | null;
    if (el && sc && anchor.current !== null) {
      const gridTop = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
      sc.scrollTop = gridTop + anchor.current * HH - sc.clientHeight / 2;
      anchor.current = null;
    }
  }, [HH]);
  useEffect(() => {
    const fit = () => { if (hhRef.current < minHH()) { hhRef.current = minHH(); setHh(minHH()); } };
    fit();
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    let d0 = 0, h0 = 0;
    const dist = (t: TouchList) => Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY);
    const ts = (e: TouchEvent) => { if (e.touches.length === 2) { d0 = dist(e.touches); h0 = hhRef.current; } };
    const tm = (e: TouchEvent) => { if (e.touches.length === 2 && d0) { if (e.cancelable) e.preventDefault(); zoomTo(h0 * (dist(e.touches) / d0)); } };
    const te = () => { if (d0) { d0 = 0; lsSet('planhh', String(Math.round(hhRef.current))); } };
    const wh = (e: WheelEvent) => { if (e.ctrlKey) { e.preventDefault(); zoomTo(hhRef.current * Math.exp(-e.deltaY / 400)); lsSet('planhh', String(Math.round(hhRef.current))); } };
    el.addEventListener('touchstart', ts, { passive: true });
    el.addEventListener('touchmove', tm, { passive: false });
    el.addEventListener('touchend', te);
    el.addEventListener('touchcancel', te);
    el.addEventListener('wheel', wh, { passive: false });
    return () => { el.removeEventListener('touchstart', ts); el.removeEventListener('touchmove', tm); el.removeEventListener('touchend', te); el.removeEventListener('touchcancel', te); el.removeEventListener('wheel', wh); };
  }, []);

  const hours = Array.from({ length: END_H - START_H }, (_, i) => START_H + i);
  const nowRaw = date === todayKey ? ((now - a) / 3600000 - START_H) * HH : -1;
  const nowY = nowRaw >= 0 && nowRaw <= H ? nowRaw : -1;
  const selBox = sel?.kind === 'box' ? s.boxes[sel.id] : undefined;
  const selEntry = sel?.kind === 'entry' ? s.entries[sel.id] : undefined;
  const selEvent = sel?.kind === 'event' ? events.find((e) => evKey(e) === sel.id) : undefined;
  const shade = (<><div className="shade" style={{ top: 0, height: workA * HH }} /><div className="shade" style={{ top: workB * HH, height: (24 - workB) * HH }} /></>);
  const laneVars = { '--hh': `${HH}px`, height: H } as CSSProperties;

  const addEntry = () => {
    const st = date === todayKey ? snap(Math.min(now, b - 3600000) - 3600000) : withTime(date, '09:00');
    const id = put('entries', { start: st, end: st + 3600000, desc: '' });
    setSel({ kind: 'entry', id });
  };
  // Calendar events and plan items often are real work (TA hours, meetings): copy their time into tracked time.
  // A calendar entry is often a block of real hours (a seminar, teaching, a meeting): copy it into the plan as a task with a planned block at the
  // same time. It is not mirrored back to Google Calendar, which already has the event.
  const copyToPlan = (e: G.CalEvent) => {
    const dup = liveList(s.boxes).find((x) => x.start === e.start && x.end === e.end && s.tasks[x.task]?.title === e.title);
    if (dup) { setSel({ kind: 'box', id: dup.id }); return; }
    batch(() => {
      const task = put('tasks', { title: e.title, prio: 0, project: evProject(e), est: Math.max(5, Math.round((e.end - e.start) / 60000)), today: date });
      setSel({ kind: 'box', id: put('boxes', { task, start: e.start, end: e.end, local: true }) });
    });
  };
  const copyToTracked = (v: { start: number; end: number; desc: string; task?: Id; project?: Id }) => {
    const id = put('entries', v);
    setSel({ kind: 'entry', id });
  };

  const dayLabel = date === todayKey ? 'Today' : keyToDate(date).toLocaleDateString(undefined, { weekday: 'long' });
  const close = () => setSel(null);
  const times = (st: number, en: number, onStart: (t: number) => void, onEnd: (t: number) => void, extra?: React.ReactNode) => (
    <div className={`fgrid${extra ? ' with' : ''}`}>
      <label className="f">Start<input type="time" value={hm(st)} onChange={(e) => e.target.value && onStart(withTime(dateKey(st), e.target.value))} /></label>
      <label className="f">End<input type="time" value={hm(en)} onChange={(e) => e.target.value && onEnd(withTime(dateKey(st), e.target.value))} /></label>
      {extra}
    </div>
  );
  return (
    <div>
      <Tip id="day">Press and hold a block, then drag to move it; pull its bottom edge to resize. Tap a block to edit it, copy it into tracked time or continue it. Pinch to zoom.</Tip>
      <div className="planhead" ref={headRef}>
        <div className="dayhead">
          <div className="dh-l">{date !== todayKey && <IconBtn n="today" label="Back to today" onClick={() => setDate(todayKey)} />}</div>
          <div className="dh-c">
            <IconBtn n="chevl" label="Previous day" onClick={() => setDate(addDays(date, -1))} />
            <h2 className="ttl" style={{ textTransform: 'none', letterSpacing: '-.01em', fontSize: 19, color: 'var(--tx)', margin: 0 }}>{dayLabel}<span className="muted" style={{ fontWeight: 400, fontSize: 14 }}> · {keyToDate(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span></h2>
            <IconBtn n="chevr" label="Next day" onClick={() => setDate(addDays(date, 1))} />
          </div>
          <div className="dh-r"><IconBtn n="plus" label="Add a time entry" onClick={addEntry} /></div>
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        {allDay.length > 0 && <div className="allday">All day: {allDay.map((e) => e.title).join(' · ')}</div>}
        {(tray.length > 0 || (armed && s.tasks[armed])) && (
          <div className="chips" aria-label="To plan">
            {tray.map((t) => <button key={t.id} className="chip" aria-pressed={armed === t.id} onClick={() => setArmed(armed === t.id ? null : t.id)}>{t.title}{t.est ? ` · ${durShort(t.est * 60000)}` : ''}</button>)}
            {armed && !tray.some((t) => t.id === armed) && s.tasks[armed] && <button className="chip" aria-pressed onClick={() => setArmed(null)}>{s.tasks[armed]!.title}</button>}
          </div>
        )}
        <div className="colhead"><span /><span title="Calendar: time on your calendar"><Ic n="calendar" size={16} /><b className="num">{busy ? durShort(busy) : '–'}</b></span><span title="Plan: time planned"><Ic n="calplus" size={16} /><b className="num">{planned ? durShort(planned) : '–'}</b></span><span title="Tracked: time tracked"><Ic n="clock" size={16} /><b className="num">{tracked ? durShort(tracked) : '–'}</b></span></div>
      </div>

      {selBox && (
        <Sheet title="Timebox" onClose={close}>
          <div className="row"><ProjectPick s={s} value={s.tasks[selBox.task]?.project} onChange={(project) => put('tasks', { id: selBox.task, project })} /><b style={{ flex: 1 }}>{taskTitle(selBox.task)}</b><IconBtn n="x" label="Close" onClick={close} /></div>
          {times(selBox.start, selBox.end, (t) => saveBox(selBox.id, { start: t, end: Math.max(selBox.end - selBox.start + t, t + 15 * 60000) }), (t) => { if (t > selBox.start) saveBox(selBox.id, { end: t }); },
            <button className="ib big rec" aria-label="Track now" title="Track now" onClick={() => { start({ task: selBox.task, project: s.tasks[selBox.task]?.project, desc: taskTitle(selBox.task) }); close(); }}><Ic n="play" size={20} /></button>)}
          <div className="actgrid">
            <m-button variant="outlined" icon={icon('more_time')} onClick={() => copyToTracked({ start: selBox.start, end: selBox.end, desc: taskTitle(selBox.task), task: selBox.task, project: s.tasks[selBox.task]?.project })}>Copy to tracked</m-button>
            <m-button variant="outlined" icon={icon('check')} onClick={() => { put('tasks', { id: selBox.task, done: Date.now() }); close(); }}>Mark done</m-button>
            <m-button variant="outlined" class="danger" icon={icon('delete')} onClick={() => dropBox(selBox.id)}>Remove</m-button>
          </div>
        </Sheet>
      )}
      {selEntry && (
        <Sheet title="Tracked time" onClose={close}>
          <div className="row">
            <ProjectPick s={s} value={selEntry.project} onChange={(project) => put('entries', { id: selEntry.id, project })} />
            <input autoComplete="off" autoCorrect="off" data-lpignore="true" data-1p-ignore aria-label="Description" placeholder="What was it?" style={{ flex: 1, minWidth: 0 }} value={selEntry.desc} onChange={(e) => put('entries', { id: selEntry.id, desc: e.target.value })} />
            <IconBtn n="x" label="Close" onClick={close} />
          </div>
          <div className="fgrid one">
            <label className="f">Start<input type="datetime-local" value={toLocalInput(selEntry.start)} onChange={(e) => { const t = fromLocalInput(e.target.value); if (!Number.isNaN(t)) put('entries', { id: selEntry.id, start: t, end: Math.max(selEntry.end - selEntry.start + t, t + 60000) } as Partial<Entry>); }} /></label>
            <label className="f">End<input type="datetime-local" value={toLocalInput(selEntry.end)} onChange={(e) => { const t = fromLocalInput(e.target.value); if (t > selEntry.start) put('entries', { id: selEntry.id, end: t } as Partial<Entry>); }} /></label>
          </div>
          <p className="muted num" style={{ margin: '0 0 2px', fontSize: 13 }}>{dur(selEntry.end - selEntry.start)}</p>
          <div className="actgrid">
            <m-button variant="filled" class="rec wide" icon={svgOf('play', 18)} onClick={() => { start({ desc: selEntry.desc, project: selEntry.project, task: selEntry.task }); close(); }}>Continue this</m-button>
            <m-button variant="outlined" class="danger wide" icon={icon('delete')} onClick={() => { remove('entries', selEntry.id); close(); }}>Delete entry</m-button>
          </div>
        </Sheet>
      )}
      {sel?.kind === 'run' && run && (
        <Sheet title="Running timer" onClose={close}>
          <div className="row"><b style={{ flex: 1 }}>{run.desc || 'Running'}</b><span className="muted num">{dur(now - run.start)}</span><IconBtn n="x" label="Close" onClick={close} /></div>
          <div className="actgrid"><m-button variant="outlined" class="danger wide" icon={svgOf('stop', 18)} onClick={() => { stop(); close(); }}>Stop timer</m-button></div>
        </Sheet>
      )}
      {selEvent && (
        <Sheet title="Calendar event" onClose={close}>
          <div className="row"><ProjectPick s={s} value={evProject(selEvent)} onChange={(project) => setEvProject(selEvent, project)} /><b style={{ flex: 1 }}>{selEvent.title}</b><IconBtn n="x" label="Close" onClick={close} /></div>
          {times(selEvent.start, selEvent.end, (t) => { if (t < selEvent.end) void saveEvent(selEvent, { start: t, end: selEvent.end }); }, (t) => { if (t > selEvent.start) void saveEvent(selEvent, { start: selEvent.start, end: t }); },
            <button className="ib big rec" aria-label="Track now" title="Track now" onClick={() => { start({ project: evProject(selEvent), desc: selEvent.title }); close(); }}><Ic n="play" size={20} /></button>)}
          <p className="muted" style={{ margin: '0 0 2px', fontSize: 12.5 }}>The project also applies to future events with this name.</p>
          <div className="actgrid">
            <m-button variant="outlined" icon={icon('calendar_add_on')} onClick={() => copyToPlan(selEvent)}>Copy to plan</m-button>
            <m-button variant="outlined" icon={icon('more_time')} onClick={() => copyToTracked({ start: selEvent.start, end: selEvent.end, desc: selEvent.title, project: evProject(selEvent) })}>Copy to tracked</m-button>
          </div>
        </Sheet>
      )}

      <div className="pinch" ref={wrapRef}>
        <div className="grid" ref={gridRef}>
          <div className="hours" style={laneVars}>{hours.map((h) => <span key={h} style={{ top: (h - START_H) * HH }}>{h === START_H ? '' : String(h).padStart(2, '0')}</span>)}</div>
          <div className="lane" style={laneVars}>{shade}{lane(evItems, 'cal')}{nowY >= 0 && <div className="nowline" style={{ top: nowY }} />}</div>
          <div className={`lane plan${armed ? ' armed' : ''}`} style={laneVars} onClick={placeAt}>{shade}{lane(planItems, 'plan')}{nowY >= 0 && <div className="nowline" style={{ top: nowY }} />}</div>
          <div className="lane" style={laneVars}>{shade}{lane(trItems, 'track')}{nowY >= 0 && <div className="nowline" style={{ top: nowY }} />}</div>
        </div>
      </div>
      {!connected && !demo && <p className="muted" style={{ fontSize: 13 }}>Connect Google Calendar in Settings to see your events in the calendar column.</p>}
    </div>
  );
}
