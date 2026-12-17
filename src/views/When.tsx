import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Ic } from '../icons';
import { Sheet } from '../controls';
import { REPEAT_UNITS, addDays, dateKey, describeRepeat, keyToDate, type Repeat, type RepeatUnit } from '../model';

export interface When { due?: string; repeat?: Repeat }

const short = (k: string) => keyToDate(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const p2 = (n: number) => String(n).padStart(2, '0');
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ROW = 44;   // height of one wheel row, in px

// A column you scroll: the row in the middle is the choice.
function Wheel<T extends string | number>({ items, value, onChange, label }: { items: { value: T; label: string }[]; value: T; onChange(v: T): void; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const idx = Math.max(0, items.findIndex((i) => i.value === value));
  useLayoutEffect(() => { if (box.current) box.current.scrollTop = idx * ROW; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (box.current && Math.abs(box.current.scrollTop - idx * ROW) > 2) box.current.scrollTo({ top: idx * ROW, behavior: 'smooth' }); }, [idx]);
  const settle = () => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const i = Math.max(0, Math.min(items.length - 1, Math.round((box.current?.scrollTop ?? 0) / ROW)));
      if (items[i] && items[i]!.value !== value) onChange(items[i]!.value);
    }, 90);
  };
  return (
    <div className="wheel" role="listbox" aria-label={label}>
      <div className="wheel-band" aria-hidden />
      <div className="wheel-col" ref={box} onScroll={settle}>
        {items.map((it, i) => <button key={String(it.value)} type="button" role="option" aria-selected={i === idx} className={i === idx ? 'on' : ''} onClick={() => onChange(it.value)}>{it.label}</button>)}
      </div>
    </div>
  );
}

// Pick a date on a month calendar (today is ringed), and optionally "every N days, weeks, months or years".
function WhenSheet({ initial, onSet, onClose }: { initial: When; onSet(w: When): void; onClose(): void }) {
  const today = dateKey(Date.now());
  const [due, setDue] = useState(initial.due);
  const [rep, setRep] = useState<Repeat | undefined>(initial.repeat);
  const [view, setView] = useState((initial.due ?? today).slice(0, 7));
  const [y, m] = view.split('-').map(Number) as [number, number];
  const first = new Date(y, m - 1, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(y, m, 0).getDate();
  const go = (n: number) => { const d = new Date(y, m - 1 + n, 1); setView(`${d.getFullYear()}-${p2(d.getMonth() + 1)}`); };
  const pick = (k: string | undefined) => { setDue(k); if (k) setView(k.slice(0, 7)); };
  const nextMonday = () => { let k = addDays(today, 1); while (keyToDate(k).getDay() !== 1) k = addDays(k, 1); return k; };
  const n = rep?.every ?? 1;
  const unitLabel = (u: RepeatUnit) => u[0]!.toUpperCase() + u.slice(1) + (n === 1 ? '' : 's');
  return (
    <Sheet title="Date and repeat" onClose={onClose}>
      <div className="when">
        <div className="quick">
          <button onClick={() => pick(today)}>Today</button>
          <button onClick={() => pick(addDays(today, 1))}>Tomorrow</button>
          <button onClick={() => pick(nextMonday())}>Next Monday</button>
          <button onClick={() => { pick(undefined); setRep(undefined); }}>No date</button>
        </div>
        <div className="cal">
          <div className="calhead">
            <button type="button" aria-label="Previous month" onClick={() => go(-1)}><Ic n="chevl" size={18} /></button>
            <b>{first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b>
            <button type="button" aria-label="Next month" onClick={() => go(1)}><Ic n="chevr" size={18} /></button>
          </div>
          <div className="calgrid">
            {DAYS.map((d) => <span key={d} className="dow">{d}</span>)}
            {Array.from({ length: lead }, (_, i) => <span key={`l${i}`} />)}
            {Array.from({ length: days }, (_, i) => {
              const k = `${view}-${p2(i + 1)}`;
              return <button key={k} type="button" className={`day${k === today ? ' today' : ''}${k === due ? ' sel' : ''}`} aria-pressed={k === due} aria-label={k} onClick={() => pick(k)}>{i + 1}</button>;
            })}
          </div>
        </div>
        <label className="repeat-row">
          <span><Ic n="refresh" size={18} /> Repeat</span>
          <input type="checkbox" checked={!!rep} onChange={(e) => { if (e.target.checked) { setRep({ every: 1, unit: 'week' }); if (!due) pick(today); } else setRep(undefined); }} />
        </label>
        {rep && (
          <>
            <div className="wheels">
              <span className="every">Every</span>
              <Wheel label="How many" items={Array.from({ length: 99 }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} value={rep.every} onChange={(every) => setRep({ ...rep, every })} />
              <Wheel label="Unit" items={REPEAT_UNITS.map((u) => ({ value: u, label: unitLabel(u) }))} value={rep.unit} onChange={(unit) => setRep({ ...rep, unit })} />
            </div>
            <p className="muted sumline">{describeRepeat(rep)}, counting from the due date{due ? ` (${short(due)})` : ''}.</p>
          </>
        )}
        <div className="whenbtns">
          <m-button variant="text" onClick={() => onSet({})}>Clear</m-button>
          <span className="sp" />
          <m-button variant="text" onClick={onClose}>Cancel</m-button>
          <m-button variant="filled" onClick={() => onSet({ due: due ?? (rep ? today : undefined), repeat: rep })}>Set</m-button>
        </div>
      </div>
    </Sheet>
  );
}

// The date button: shows the due date (and a repeat mark); opens the calendar sheet.
export function WhenPick({ due, repeat, onChange }: { due?: string; repeat?: Repeat; onChange(w: When): void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="ib wide" title={repeat ? `${describeRepeat(repeat)}` : 'Due date'} aria-label="Date and repeat" onClick={() => setOpen(true)}>
        <Ic n="calendar" size={18} />{due && <span>{short(due)}</span>}{repeat && <Ic n="refresh" size={13} />}
      </button>
      {open && <WhenSheet initial={{ due, repeat }} onSet={(w) => { onChange(w); setOpen(false); }} onClose={() => setOpen(false)} />}
    </>
  );
}
