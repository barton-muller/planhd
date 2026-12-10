import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPE } from 'react';
import { useStore } from '../store';
import { addDays, dateKey, dayEnd, dayStart, dur, durShort, hm, keyToDate, liveList, withTime, type Box, type Entry, type Id } from '../model';
import { Play, ProjectDot, ProjectSelect, cvar, projColor, useNow } from '../ui';
import * as G from '../google';

const START_H = 6, END_H = 24, HH = 52, SNAP = 15;
const H = (END_H - START_H) * HH;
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
  const todayKey = dateKey(Date.now());
  const [date, setDate] = useState(todayKey);
  const [armed, setArmed] = useState<Id | null>(null);
  const [sel, setSel] = useState<{ kind: Item['kind']; id: Id } | null>(null);
  const [events, setEvents] = useState<G.CalEvent[]>([]);
  const [err, setErr] = useState('');
  const [drag, setDrag] = useState<{ id: Id; start: number; end: number } | null>(null);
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
    setErr('');
    Promise.all((settings.cals.length ? settings.cals : ['primary']).map((c) => G.listEvents(c, a, b)))
      .then((r) => live && setEvents(r.flat()))
      .catch((e) => live && setErr(e instanceof Error ? e.message : String(e)));
    return () => { live = false; };
  }, [demo, date, connected, a, b, calKey]);

  useEffect(() => {
    const y = date === todayKey ? ((Date.now() - a) / 3600000 - START_H) * HH : 2 * HH;
    window.scrollTo({ top: Math.max(0, (gridRef.current?.offsetTop ?? 0) + y - 220) });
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
    const d = drag?.id === x.id ? drag : x;
    const t = s.tasks[x.task];
    return { key: x.id, id: x.id, kind: 'box', start: d.start, end: d.end, label: t?.title ?? '(task)', sub: t?.project ? s.projects[t.project]?.name : undefined, color: cvar(projColor(s, t?.project)) };
  });
  const evItems: Item[] = events.filter((e) => !e.allDay && !e.planhd).map((e) => ({ key: e.cal + e.id, id: e.id, kind: 'event', start: e.start, end: e.end, label: e.title }));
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

  const beginDrag = (e: RPE<HTMLElement>, bx: Box, mode: 'move' | 'resize') => {
    e.stopPropagation();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const y0 = e.clientY;
    let last = { start: bx.start, end: bx.end };
    let moved = false;
    const mv = (ev: PointerEvent) => {
      const dy = ev.clientY - y0;
      if (Math.abs(dy) > 4) moved = true;
      const dms = snap((dy / HH) * 3600000);
      last = mode === 'move'
        ? { start: bx.start + dms, end: bx.end + dms }
        : { start: bx.start, end: Math.max(bx.start + SNAP * 60000, bx.end + dms) };
      if (moved) setDrag({ id: bx.id, ...last });
    };
    const up = () => {
      el.removeEventListener('pointermove', mv);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      setDrag(null);
      if (moved) saveBox(bx.id, last);
      else setSel({ kind: 'box', id: bx.id });
    };
    el.addEventListener('pointermove', mv);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const lane = (items: Item[], kind: 'plan' | 'track' | 'cal') => layout(items).map((it) => {
    const top = yClamp(it.start), h = Math.max(16, yClamp(it.end) - top);
    const style: CSSProperties & Record<string, string | number> = { top, height: h, left: `calc(${(it.col / it.cols) * 100}% + 3px)`, width: `calc(${100 / it.cols}% - 6px)`, right: 'auto', '--c': it.color ?? 'var(--base)' };
    const selected = sel?.kind === it.kind && sel.id === it.id;
    const text = <><b>{it.label}</b>{h > 34 && <><br />{hm(it.start)}–{hm(it.end)}</>}</>;
    if (it.kind === 'box') {
      const bx = s.boxes[it.id]!;
      return (
        <div key={it.key} role="button" tabIndex={0} aria-label={`Timebox ${it.label} ${hm(it.start)} to ${hm(it.end)}`} className={`blk${selected ? ' sel' : ''}`} style={style}
          onPointerDown={(e) => beginDrag(e, bx, 'move')} onKeyDown={(e) => e.key === 'Enter' && setSel({ kind: 'box', id: it.id })}>
          {text}
          <span className="rs" onPointerDown={(e) => beginDrag(e, bx, 'resize')} />
        </div>
      );
    }
    return (
      <button key={it.key} className={`blk ${kind === 'track' ? 'tracked' : 'event'}${selected ? ' sel' : ''}`} style={style} onClick={() => setSel({ kind: it.kind, id: it.id })}>{text}</button>
    );
  });

  const hours = Array.from({ length: END_H - START_H }, (_, i) => START_H + i);
  const nowY = date === todayKey ? ((now - a) / 3600000 - START_H) * HH : -1;
  const selBox = sel?.kind === 'box' ? s.boxes[sel.id] : undefined;
  const selEntry = sel?.kind === 'entry' ? s.entries[sel.id] : undefined;
  const selEvent = sel?.kind === 'event' ? events.find((e) => e.id === sel.id) : undefined;
  const laneVars = { '--hh': `${HH}px`, height: H } as CSSProperties;

  const addEntry = () => {
    const st = date === todayKey ? snap(Math.min(now, b - 3600000) - 3600000) : withTime(date, '09:00');
    const id = put('entries', { start: st, end: st + 3600000, desc: '' });
    setSel({ kind: 'entry', id });
  };

  return (
    <div>
      <div className="dayhead">
        <button className="btn" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}>‹</button>
        <span className="ttl">{date === todayKey ? 'Today' : keyToDate(date).toLocaleDateString(undefined, { weekday: 'long' })}<span className="muted" style={{ fontWeight: 400, fontSize: 14 }}> · {keyToDate(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span></span>
        <button className="btn" aria-label="Next day" onClick={() => setDate(addDays(date, 1))}>›</button>
        {date !== todayKey && <button className="btn sm" onClick={() => setDate(todayKey)}>Today</button>}
        <span className="sum num">Planned {durShort(planned)} · Tracked {durShort(tracked)}{busy > 0 && <> · Calendar {durShort(busy)}</>}</span>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      {allDay.length > 0 && <div className="allday">All day: {allDay.map((e) => e.title).join(' · ')}</div>}

      <div className="chips" aria-label="To plan">
        {tray.map((t) => <button key={t.id} className="chip" aria-pressed={armed === t.id} onClick={() => setArmed(armed === t.id ? null : t.id)}>{t.title}{t.est ? ` · ${durShort(t.est * 60000)}` : ''}</button>)}
        <select aria-label="Add a task to this day" value="" onChange={(e) => { if (e.target.value) { put('tasks', { id: e.target.value, today: date }); setArmed(e.target.value); } }}>
          <option value="">+ Add task to day…</option>
          {others.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
        <button className="btn sm" onClick={addEntry}>+ Manual entry</button>
      </div>
      <p className="muted" style={{ fontSize: 13, margin: '4px 0 8px' }}>{armed ? `Tap a free spot in the Plan column to place “${taskTitle(armed)}”.` : 'Pick a task above, then tap the Plan column. Drag boxes to move, pull the bottom edge to resize. Solid = tracked.'}</p>

      {selBox && (
        <div className="card detail">
          <div className="row"><b>{taskTitle(selBox.task)}</b><span className="muted"><ProjectDot s={s} id={s.tasks[selBox.task]?.project} /></span></div>
          <div className="row" style={{ marginTop: 8 }}>
            <input type="time" aria-label="Start" value={hm(selBox.start)} onChange={(e) => { const t = withTime(dateKey(selBox.start), e.target.value); saveBox(selBox.id, { start: t, end: Math.max(selBox.end - selBox.start + t, t + 15 * 60000) }); }} />
            <span>to</span>
            <input type="time" aria-label="End" value={hm(selBox.end)} onChange={(e) => { const t = withTime(dateKey(selBox.start), e.target.value); if (t > selBox.start) saveBox(selBox.id, { end: t }); }} />
            <button className="btn sm rec" onClick={() => start({ task: selBox.task, project: s.tasks[selBox.task]?.project, desc: taskTitle(selBox.task) })}><Play /> Start</button>
            <button className="btn sm" onClick={() => put('tasks', { id: selBox.task, done: Date.now() })}>Done</button>
            <button className="btn sm" onClick={() => dropBox(selBox.id)}>Remove box</button>
            <button className="btn sm ghost" onClick={() => setSel(null)}>Close</button>
          </div>
        </div>
      )}
      {selEntry && (
        <div className="card detail"><div className="row">
          <input aria-label="Description" style={{ flex: 1, minWidth: 140 }} placeholder="Description" value={selEntry.desc} onChange={(e) => put('entries', { id: selEntry.id, desc: e.target.value })} />
          <ProjectSelect s={s} value={selEntry.project} onChange={(project) => put('entries', { id: selEntry.id, project })} />
          <input type="datetime-local" aria-label="Start" defaultValue={toLocalInput(selEntry.start)} key={`s${selEntry.id}`} onBlur={(e) => { const t = fromLocalInput(e.target.value); if (t < selEntry.end) put('entries', { id: selEntry.id, start: t } as Partial<Entry>); }} />
          <input type="datetime-local" aria-label="End" defaultValue={toLocalInput(selEntry.end)} key={`e${selEntry.id}`} onBlur={(e) => { const t = fromLocalInput(e.target.value); if (t > selEntry.start) put('entries', { id: selEntry.id, end: t } as Partial<Entry>); }} />
          <span className="muted num">{dur(selEntry.end - selEntry.start)}</span>
          <button className="btn sm" onClick={() => { remove('entries', selEntry.id); setSel(null); }}>Delete</button>
          <button className="btn sm ghost" onClick={() => setSel(null)}>Close</button>
        </div></div>
      )}
      {sel?.kind === 'run' && run && (
        <div className="card detail row"><b>{run.desc || 'Running'}</b><span className="muted num">{dur(now - run.start)}</span><button className="btn sm rec" onClick={() => { stop(); setSel(null); }}>Stop</button><button className="btn sm ghost" onClick={() => setSel(null)}>Close</button></div>
      )}
      {selEvent && <div className="card detail row"><b>{selEvent.title}</b><span className="muted">{hm(selEvent.start)}–{hm(selEvent.end)} · Google Calendar</span><button className="btn sm ghost" onClick={() => setSel(null)}>Close</button></div>}

      <div className="grid" ref={gridRef}>
        <div className="lh" />
        <div className="lh">Calendar</div><div className="lh">Plan</div><div className="lh">Tracked</div>
        <div className="hours" style={laneVars}>{hours.map((h) => <span key={h} style={{ top: (h - START_H) * HH }}>{h === START_H ? '' : String(h).padStart(2, '0')}</span>)}</div>
        <div className="lane" style={laneVars}>{lane(evItems, 'cal')}{nowY >= 0 && <div className="nowline" style={{ top: nowY }} />}</div>
        <div className={`lane plan${armed ? ' armed' : ''}`} style={laneVars} onClick={placeAt}>{lane(planItems, 'plan')}{nowY >= 0 && <div className="nowline" style={{ top: nowY }} />}</div>
        <div className="lane" style={laneVars}>{lane(trItems, 'track')}{nowY >= 0 && <div className="nowline" style={{ top: nowY }} />}</div>
      </div>
      {!connected && !demo && <p className="muted" style={{ fontSize: 13 }}>Connect Google Calendar in Settings to see your events in the Calendar column.</p>}
    </div>
  );
}
