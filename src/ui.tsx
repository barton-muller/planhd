import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { COLORS, PRIO_LABEL, liveList, type Color, type Id, type Prio, type State } from './model';
import { Ic } from './icons';

export const cvar = (c: Color | undefined) => `var(--${c ?? 'base'})`;
export const projColor = (s: State, id?: Id): Color => (id && s.projects[id] && !s.projects[id]!.deleted ? s.projects[id]!.color : 'base');
export const projName = (s: State, id?: Id) => (id && s.projects[id] && !s.projects[id]!.deleted ? s.projects[id]!.name : 'No project');
export const PRIO_COLOR = ['base', 'blue', 'yellow', 'red'] as const;

export function useNow(ms: number, on = true) {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    setT(Date.now());
    const i = setInterval(() => setT(Date.now()), ms);
    return () => clearInterval(i);
  }, [ms, on]);
  return t;
}

const WIDE = '(min-width: 1000px)';
export function useWide() {
  const [w, setW] = useState(() => matchMedia(WIDE).matches);
  useEffect(() => {
    const m = matchMedia(WIDE);
    const f = () => setW(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return w;
}

// Shared between the zones: the task waiting to be placed on the day.
export const UiCtx = createContext<{ armed: Id | null; setArmed(id: Id | null): void; wide: boolean; refreshing: boolean; setRefreshing(b: boolean): void }>({ armed: null, setArmed: () => {}, wide: false, refreshing: false, setRefreshing: () => {} });
export const useUi = () => useContext(UiCtx);

export function IconBtn({ n, label, onClick, on, className = '', size, disabled }: { n: Parameters<typeof Ic>[0]['n']; label: string; onClick?: () => void; on?: boolean; className?: string; size?: number; disabled?: boolean }) {
  return <button type="button" className={`ib ${className}`} aria-label={label} title={label} aria-pressed={on} onClick={onClick} disabled={disabled}><Ic n={n} size={size} /></button>;
}

// A button that opens a small panel; closes on outside tap, Escape or choosing.
export function Pop({ trigger, label, children, side = 'down', align = 'left', className = '' }: { trigger: ReactNode; label: string; children: (close: () => void) => ReactNode; side?: 'down' | 'up'; align?: 'left' | 'right'; className?: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const inside = (n: EventTarget | null) => !!(btn.current?.contains(n as Node) || panel.current?.contains(n as Node));
    const down = (e: PointerEvent) => { if (!inside(e.target)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const scroll = (e: Event) => { if (!inside(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    document.addEventListener('scroll', scroll, true);
    addEventListener('resize', () => setOpen(false), { once: true });
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); document.removeEventListener('scroll', scroll, true); };
  }, [open]);
  // The panel floats above everything (fixed, outside any scrolling parent) and picks the side that has room.
  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const t = btn.current?.getBoundingClientRect(), p = panel.current?.getBoundingClientRect();
    if (!t || !p) return;
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const below = t.bottom + 6, above = t.top - p.height - 6;
    let top = side === 'down' ? below : above;
    if (side === 'down' && below + p.height > innerHeight - 6 && above > 6) top = above;
    if (side === 'up' && above < 6 && below + p.height < innerHeight - 6) top = below;
    setPos({ top: clamp(top, 6, innerHeight - p.height - 6), left: clamp(align === 'left' ? t.left : t.right - p.width, 6, innerWidth - p.width - 6) });
  }, [open, align, side]);
  return (
    <div className="pop">
      <button ref={btn} type="button" className={`ib ${className}`} aria-label={label} title={label} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}>{trigger}</button>
      {open && createPortal(
        <div ref={panel} className="pop-panel" role="dialog" aria-label={label} style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? 'visible' : 'hidden' }}>{children(() => setOpen(false))}</div>,
        document.body,
      )}
    </div>
  );
}

// A bottom sheet on a phone, a dialog on a laptop. Tapping outside closes it.
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [onClose]);
  return createPortal(
    <div className="sheet" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet-card" role="dialog" aria-modal="true" aria-label={title}>{children}</div>
    </div>,
    document.body,
  );
}

export function ProjIcon({ s, id, size = 20 }: { s: State; id?: Id; size?: number }) {
  const has = !!id && !!s.projects[id] && !s.projects[id]!.deleted;
  return <span style={{ color: has ? cvar(projColor(s, id)) : 'var(--tx3)', display: 'inline-flex' }}><Ic n="folder" size={size} tint={has} /></span>;
}

export function ProjectPick({ s, value, onChange, side }: { s: State; value?: Id; onChange: (v: Id | undefined) => void; side?: 'down' | 'up' }) {
  const list = liveList(s.projects).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Pop label={`Project: ${projName(s, value)}`} side={side} trigger={<ProjIcon s={s} id={value} />}>
      {(close) => (
        <div className="menu">
          <button className="mi" onClick={() => { onChange(undefined); close(); }}><ProjIcon s={s} />No project</button>
          {list.map((p) => <button key={p.id} className="mi" aria-current={p.id === value} onClick={() => { onChange(p.id); close(); }}><ProjIcon s={s} id={p.id} />{p.name}</button>)}
        </div>
      )}
    </Pop>
  );
}

export function PrioPick({ value, onChange, side }: { value: Prio; onChange: (v: Prio) => void; side?: 'down' | 'up' }) {
  return (
    <Pop label={`Priority: ${PRIO_LABEL[value]}`} side={side} trigger={<span style={{ color: cvar(PRIO_COLOR[value]), display: 'flex' }}><Ic n="flag" size={18} /></span>}>
      {(close) => (
        <div className="menu">
          {([3, 2, 1, 0] as Prio[]).map((p) => <button key={p} className="mi" aria-current={p === value} onClick={() => { onChange(p); close(); }}><span style={{ color: cvar(PRIO_COLOR[p]), display: 'flex' }}><Ic n="flag" size={18} /></span>{PRIO_LABEL[p]}</button>)}
        </div>
      )}
    </Pop>
  );
}

export function ColorPick({ value, onChange, name }: { value: Color; onChange: (c: Color) => void; name: string }) {
  return (
    <Pop label={`Colour of ${name}`} trigger={<span className="dot xl" style={{ background: cvar(value) }} />}>
      {(close) => (
        <div className="swgrid" role="group" aria-label="Colours">
          {COLORS.map((c) => <button key={c} className="sw" aria-label={c} aria-pressed={c === value} style={{ background: cvar(c) }} onClick={() => { onChange(c); close(); }} />)}
        </div>
      )}
    </Pop>
  );
}

const short = (k: string) => new Date(`${k}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
export function DatePick({ value, onChange, label = 'Due date' }: { value?: string; onChange: (v: string | undefined) => void; label?: string }) {
  return (
    <span className="datepick">
      <label className="ib wide" title={label}>
        <Ic n="calendar" size={18} />{value && <span>{short(value)}</span>}
        <input type="date" aria-label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} onClick={(e) => (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.()} />
      </label>
      {value && <IconBtn n="x" size={14} label={`Clear ${label.toLowerCase()}`} className="tiny" onClick={() => onChange(undefined)} />}
    </span>
  );
}

export const go = (t: string) => { location.hash = `#/${t}${/\bdemo\b/.test(location.search + location.hash) ? '?demo' : ''}`; };

// A small dismissible tip, shown once per id. Dismissed tips are remembered on this device.
export function Tip({ id, children }: { id: string; children: ReactNode }) {
  const [gone, setGone] = useState(() => localStorage.getItem(`planhd:tip:${id}`) === '1');
  if (gone) return null;
  return (
    <div className="tip" role="note">
      <div className="tip-t">{children}</div>
      <IconBtn n="x" size={16} label="Dismiss tip" className="tiny" onClick={() => { try { localStorage.setItem(`planhd:tip:${id}`, '1'); } catch { /* ignore */ } setGone(true); }} />
    </div>
  );
}
export const resetTips = () => { for (const k of Object.keys(localStorage)) if (k.startsWith('planhd:tip:') || k === 'planhd:peeked') localStorage.removeItem(k); };

export function ProjChip({ s, id }: { s: State; id?: Id }) {
  if (!id || !s.projects[id] || s.projects[id]!.deleted) return null;
  return <span className="pp" style={{ '--c': cvar(projColor(s, id)) } as React.CSSProperties}><ProjIcon s={s} id={id} size={14} />{projName(s, id)}</span>;
}

/** A spinner and a message while a slow step runs. Same look in every app that signs in to a git host. */
export function Waiting({ text }: { text: string }) {
  return <div className="wait" role="status"><span className="spinner" aria-hidden="true" />{text}</div>;
}
