import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPE } from 'react';
import { useStore } from '../store';
import { addDays, dateKey, dayEnd, dayStart, dur, durShort, hm, keyToDate, liveList, withTime, type Box, type Entry, type Id } from '../model';
import { Ic } from '../icons';
import { IconBtn, Pop, ProjectPick, cvar, projColor, useNow, useUi } from '../ui';
import * as G from '../google';
import { get, lsGet, lsSet, set } from '../storage';

// Events by calendars and day, kept on this device so the day opens without waiting for Google.
const evCache = new Map<string, G.CalEvent[]>();
const evReady = get<Record<string, G.CalEvent[]>>('evcache').then((o) => { for (const [k, v] of Object.entries(o ?? {})) if (!evCache.has(k)) evCache.set(k, v); }).catch(() => {});
const persist = () => void set('evcache', Object.fromEntries([...evCache].slice(-24)));

const SNAP = 15, MIN_HH = 24, MAX_HH = 160;
const snap = (ms: number) => Math.round(ms / (SNAP * 60000)) * SNAP * 60000;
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
  const { s, put, remove, start, stop, settings, demo } = useStore();
  const START_H = settings.dayStart, END_H = settings.dayEnd;
  const [HH, setHh] = useState(() => Math.min(MAX_HH, Math.max(MIN_HH, Number(lsGet('planhh')) || 52)));
  const H = (END_H - START_H) * HH;
  const hhRef = useRef(HH);
  hhRef.current = HH;
  const anchor = useRef<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const todayKey = dateKey(Date.now());
  const [date, setDate] = useState(todayKey);
  const { armed, setArmed } = useUi();
  const [sel, setSel] = useState<{ kind: Item['kind']; id: Id } | null>(null);
  const [events, setEvents] = useState<G.CalEvent[]>([]);
  const [err, setErr] = useState('');
  const [drag, setDrag] = useState<{ kind: 'box' | 'event'; id: Id; start: number; end: number } | null>(null);
  const now = useNow(30000, date === todayKey);
  const gridRef = useRef<HTMLDivElement>(null);
  const a = dayStart(date), b = dayEnd(date);
  const connected = !demo && G.wasConnected() && !!G.clientId();
  const calKey = settings.cals.join(',');

  useEffect(() => {
    if (demo) {
      const ev = (id: string, title: string, a1: string, b1: string) => ({ id, cal: 'demo', title, start: withTime(date, a1), end: withTime(date, b1), allDay: false });
      setEvents([ev('d1', 'Lab meeting', '13:00', '14:00'), ev('d2', 'Seminar: Dr Lemma', '15:30', '17:00')]);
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
    const y = date === todayKey ? ((Date.now() - a) / 3600000 - START_H) * HH : 2 * HH;
    const sc = gridRef.current?.closest('[data-scroll]');
    const top = Math.max(0, (gridRef.current?.offsetTop ?? 0) + y - 200);
    if (sc && sc !== document.body) (sc as HTMLElement).scrollTo({ top }); else window.scrollTo({ top });
  }, [date, todayKey, a]);

  // ---- mirroring timeboxes to Google Calendar (one way, only when switched on) ----
  const calId = settings.cals[0] ?? 'primary';
  const mirror = async (box: Box, title: string) => {
    if (!connected || !settings.mirror) return;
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
    const d = drag?.kind === 'box' && drag.id === x.id ? drag : x;
    const t = s.tasks[x.task];
    return { key: x.id, id: x.id, kind: 'box', start: d.start, end: d.end, label: t?.title ?? '(task)', sub: t?.project ? s.projects[t.project]?.name : undefined, color: cvar(projColor(s, t?.project)) };
  });
  const evKey = (e: G.CalEvent) => `${e.cal}:${e.id}`;
  const evItems: Item[] = events.filter((e) => !e.allDay && !e.planhd).map((e) => {
    const k = evKey(e);
    const d = drag?.kind === 'event' && drag.id === k ? drag : e;
    const pr = s.evmeta[k]?.project;
    return { key: k, id: k, kind: 'event', start: d.start, end: d.end, label: e.title, color: pr ? cvar(projColor(s, pr)) : undefined };
  });
  const trItems: Item[] = entries.map((e) => ({ key: e.id, id: e.id, kind: 'entry', start: e.start, end: e.end, label: e.desc || (e.task ? taskTitle(e.task) : '(no description)'), sub: e.project ? s.projects[e.project]?.name : undefined, color: cvar(projColor(s, e.project)) }));
  if (run && run.start < b && now > a) trItems.push({ key: 'run', id: 'run', kind: 'run', start: run.start, end: Math.max(now, run.start + 60000), label: run.desc || (run.task ? taskTitle(run.task) : 'Running'), sub: 'running', color: cvar(projColor(s, run.project)) });
  const allDay = events.filter((e) => e.allDay);

  const sum = (xs: { start: number; end: number }[]) => xs.reduce((t, x) => t + Math.max(0, clip(x.end) - clip(x.start)), 0);
  const planned = sum(boxes), tracked = sum(trItems), busy = sum(evItems);

  // tray: tasks flagged for this day without a timebox
  const planned_ids = new Set(boxes.map((x) => x.task));
  const open = liveList(s.tasks).filter((t) => !t.done && !t.parent);
  const tray = open.filter((t) => !planned_ids.has(t.id) && t.today && (date === todayKey ? t.today <= date : t.today === date));
  const others = open.filter((t) => !tray.includes(t) && !planned_ids.has(t.id)).sort((x, y) => x.title.localeCompare(y.title));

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

  const beginDrag = (e: RPE<HTMLElement>, cur: { start: number; end: number }, mode: 'move' | 'resize', tag: { kind: 'box' | 'event'; id: Id }, commit: (v: { start: number; end: number }) => void, tap: () => void) => {
    e.stopPropagation();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const y0 = e.clientY;
    let last = { start: cur.start, end: cur.end };
    let moved = false;
    const mv = (ev: PointerEvent) => {
      const dy = ev.clientY - y0;
      if (Math.abs(dy) > 4) moved = true;
      const dms = snap((dy / HH) * 3600000);
      last = mode === 'move' ? { start: cur.start + dms, end: cur.end + dms } : { start: cur.start, end: Math.max(cur.start + SNAP * 60000, cur.end + dms) };
      if (moved) setDrag({ ...tag, ...last });
    };
    const up = () => {
      el.removeEventListener('pointermove', mv);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      setDrag(null);
      if (moved) commit(last); else tap();
    };
    el.addEventListener('pointermove', mv);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const saveEvent = async (ev: G.CalEvent, v: { start: number; end: number }) => {
    const same = (x: G.CalEvent) => evKey(x) === evKey(ev);
    setEvents((xs) => xs.map((x) => (same(x) ? { ...x, ...v } : x)));
    for (const [k, xs] of evCache) evCache.set(k, xs.map((x) => (same(x) ? { ...x, ...v } : x)));
    if (demo) return;
    try { await G.patchEvent(ev.cal, ev.id, ev.title, v.start, v.end); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); setEvents((xs) => xs.map((x) => (same(x) ? ev : x))); }
  };

  const winA = a + START_H * 3600000, winB = a + END_H * 3600000;
  const lane = (items: Item[], kind: 'plan' | 'track' | 'cal') => layout(items.filter((i) => i.end > winA && i.start < winB)).map((it) => {
    const top = yClamp(it.start), h = Math.max(16, yClamp(it.end) - top);
    const style: CSSProperties & Record<string, string | number> = { top, height: h, left: `calc(${(it.col / it.cols) * 100}% + 3px)`, width: `calc(${100 / it.cols}% - 6px)`, right: 'auto', '--c': it.color ?? 'var(--base)' };
    const selected = sel?.kind === it.kind && sel.id === it.id;
    const text = <><b>{it.label}</b>{h > 34 && <><br />{hm(it.start)}–{hm(it.end)}</>}</>;
    if (it.kind === 'box') {
      const bx = s.boxes[it.id]!;
      const tag = { kind: 'box' as const, id: it.id };
      const tap = () => setSel({ kind: 'box', id: it.id });
      return (
        <div key={it.key} role="button" tabIndex={0} aria-label={`Timebox ${it.label} ${hm(it.start)} to ${hm(it.end)}`} className={`blk${selected ? ' sel' : ''}`} style={style}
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
        <div key={it.key} role="button" tabIndex={0} aria-label={`Event ${it.label} ${hm(it.start)} to ${hm(it.end)}`} className={`blk event${it.color ? ' has' : ''}${selected ? ' sel' : ''}`} style={style}
          onPointerDown={(e) => beginDrag(e, ev, 'move', tag, (v) => void saveEvent(ev, v), tap)} onKeyDown={(e) => e.key === 'Enter' && tap()}>
          {text}
          <span className="rs" onPointerDown={(e) => beginDrag(e, ev, 'resize', tag, (v) => void saveEvent(ev, v), tap)} />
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
    const clamped = Math.min(MAX_HH, Math.max(MIN_HH, next));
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
  const laneVars = { '--hh': `${HH}px`, height: H } as CSSProperties;

  const addEntry = () => {
    const st = date === todayKey ? snap(Math.min(now, b - 3600000) - 3600000) : withTime(date, '09:00');
    const id = put('entries', { start: st, end: st + 3600000, desc: '' });
    setSel({ kind: 'entry', id });
  };

  const dayLabel = date === todayKey ? 'Today' : keyToDate(date).toLocaleDateString(undefined, { weekday: 'long' });
  return (
    <div>
      <div className="planhead">
      <div className="dayhead">
        <IconBtn n="chevl" label="Previous day" onClick={() => setDate(addDays(date, -1))} />
        <h2 className="ttl" style={{ textTransform: 'none', letterSpacing: '-.01em', fontSize: 18, color: 'var(--tx)', margin: 0 }}>{dayLabel}<span className="muted" style={{ fontWeight: 400, fontSize: 13 }}> · {keyToDate(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span></h2>
        <IconBtn n="chevr" label="Next day" onClick={() => setDate(addDays(date, 1))} />
        {date !== todayKey && <IconBtn n="today" label="Back to today" onClick={() => setDate(todayKey)} />}
        <span className="sp" />
        <IconBtn n="plus" label="Add a time entry" onClick={addEntry} />
      </div>
      <p className="sum num">{durShort(planned)} planned · {durShort(tracked)} tracked{busy > 0 && <> · {durShort(busy)} in meetings</>}</p>
      {err && <p className="err" role="alert">{err}</p>}
      {allDay.length > 0 && <div className="allday">All day: {allDay.map((e) => e.title).join(' · ')}</div>}

      <div className="chips" aria-label="To plan">
        {tray.map((t) => <button key={t.id} className="chip" aria-pressed={armed === t.id} onClick={() => setArmed(armed === t.id ? null : t.id)}>{t.title}{t.est ? ` · ${durShort(t.est * 60000)}` : ''}</button>)}
        {armed && !tray.some((t) => t.id === armed) && s.tasks[armed] && <button className="chip" aria-pressed onClick={() => setArmed(null)}>{s.tasks[armed]!.title}</button>}
        <Pop label="Add a task to this day" trigger={<Ic n="calplus" size={18} />}>
          {(close) => (
            <div className="menu">
              {others.map((t) => <button key={t.id} className="mi" onClick={() => { put('tasks', { id: t.id, today: date }); setArmed(t.id); close(); }}>{t.title}</button>)}
              {!others.length && <span className="muted" style={{ padding: 10 }}>No other open tasks</span>}
            </div>
          )}
        </Pop>
      </div>
      <p className="hint">{armed ? `Tap a free spot in the plan column to place “${taskTitle(armed)}”.` : 'Pick a task, then tap the plan column. Drag to move, pull the bottom edge to resize.'}</p>

      {selBox && (
        <div className="detail">
          <b style={{ flex: 1, minWidth: 120 }}>{taskTitle(selBox.task)}</b>
          <input type="time" aria-label="Start" value={hm(selBox.start)} onChange={(e) => { const t = withTime(dateKey(selBox.start), e.target.value); saveBox(selBox.id, { start: t, end: Math.max(selBox.end - selBox.start + t, t + 15 * 60000) }); }} />
          <input type="time" aria-label="End" value={hm(selBox.end)} onChange={(e) => { const t = withTime(dateKey(selBox.start), e.target.value); if (t > selBox.start) saveBox(selBox.id, { end: t }); }} />
          <IconBtn n="play" size={18} label="Start timer" className="rec" onClick={() => start({ task: selBox.task, project: s.tasks[selBox.task]?.project, desc: taskTitle(selBox.task) })} />
          <IconBtn n="check" label="Mark task done" onClick={() => put('tasks', { id: selBox.task, done: Date.now() })} />
          <IconBtn n="trash" label="Remove timebox" onClick={() => dropBox(selBox.id)} />
          <IconBtn n="x" label="Close" onClick={() => setSel(null)} />
        </div>
      )}
      {selEntry && (
        <div className="detail">
          <input aria-label="Description" style={{ flex: 1, minWidth: 130 }} placeholder="Description" value={selEntry.desc} onChange={(e) => put('entries', { id: selEntry.id, desc: e.target.value })} />
          <ProjectPick s={s} value={selEntry.project} onChange={(project) => put('entries', { id: selEntry.id, project })} />
          <input type="datetime-local" aria-label="Start" defaultValue={toLocalInput(selEntry.start)} key={`s${selEntry.id}`} onBlur={(e) => { const t = fromLocalInput(e.target.value); if (t < selEntry.end) put('entries', { id: selEntry.id, start: t } as Partial<Entry>); }} />
          <input type="datetime-local" aria-label="End" defaultValue={toLocalInput(selEntry.end)} key={`e${selEntry.id}`} onBlur={(e) => { const t = fromLocalInput(e.target.value); if (t > selEntry.start) put('entries', { id: selEntry.id, end: t } as Partial<Entry>); }} />
          <span className="muted num">{dur(selEntry.end - selEntry.start)}</span>
          <IconBtn n="trash" label="Delete entry" onClick={() => { remove('entries', selEntry.id); setSel(null); }} />
          <IconBtn n="x" label="Close" onClick={() => setSel(null)} />
        </div>
      )}
      {sel?.kind === 'run' && run && (
        <div className="detail"><b style={{ flex: 1 }}>{run.desc || 'Running'}</b><span className="muted num">{dur(now - run.start)}</span><IconBtn n="stop" label="Stop timer" className="stop" onClick={() => { stop(); setSel(null); }} /><IconBtn n="x" label="Close" onClick={() => setSel(null)} /></div>
      )}
      {selEvent && (
        <div className="detail">
          <b style={{ flex: 1, minWidth: 120 }}>{selEvent.title}</b>
          <input type="time" aria-label="Start" value={hm(selEvent.start)} onChange={(e) => { const t = withTime(dateKey(selEvent.start), e.target.value); if (t < selEvent.end) void saveEvent(selEvent, { start: t, end: selEvent.end }); }} />
          <input type="time" aria-label="End" value={hm(selEvent.end)} onChange={(e) => { const t = withTime(dateKey(selEvent.start), e.target.value); if (t > selEvent.start) void saveEvent(selEvent, { start: selEvent.start, end: t }); }} />
          <ProjectPick s={s} value={s.evmeta[evKey(selEvent)]?.project} onChange={(project) => put('evmeta', { id: evKey(selEvent), project })} />
          <IconBtn n="play" size={18} label="Track this event" className="rec" onClick={() => start({ project: s.evmeta[evKey(selEvent)]?.project, desc: selEvent.title })} />
          <IconBtn n="x" label="Close" onClick={() => setSel(null)} />
        </div>
      )}

      </div>

      <div className="pinch" ref={wrapRef}>
      <div className="grid" ref={gridRef}>
        <div className="lh" />
        <div className="lh" title="Calendar" aria-label="Calendar column"><Ic n="calendar" size={16} /></div>
        <div className="lh" title="Plan" aria-label="Plan column"><Ic n="calplus" size={16} /></div>
        <div className="lh" title="Tracked" aria-label="Tracked column"><Ic n="clock" size={16} /></div>
        <div className="hours" style={laneVars}>{hours.map((h) => <span key={h} style={{ top: (h - START_H) * HH }}>{h === START_H ? '' : String(h).padStart(2, '0')}</span>)}</div>
        <div className="lane" style={laneVars}>{lane(evItems, 'cal')}{nowY >= 0 && <div className="nowline" style={{ top: nowY }} />}</div>
        <div className={`lane plan${armed ? ' armed' : ''}`} style={laneVars} onClick={placeAt}>{lane(planItems, 'plan')}{nowY >= 0 && <div className="nowline" style={{ top: nowY }} />}</div>
        <div className="lane" style={laneVars}>{lane(trItems, 'track')}{nowY >= 0 && <div className="nowline" style={{ top: nowY }} />}</div>
      </div>
      </div>
      {!connected && !demo && <p className="hint">Connect Google Calendar in Settings to see meetings in the calendar column.</p>}
    </div>
  );
}
