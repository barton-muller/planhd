import { useState } from 'react';
import { useStore } from '../store';
import { addDays, dailyStats, dateKey, durShort, keyToDate, liveList } from '../model';
import { cvar, useNow } from '../ui';

const hours = (ms: number) => {
  const m = Math.round(ms / 60000);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
};
const niceMax = (h: number) => { const steps = [1, 2, 4, 6, 8, 10, 12, 16, 24]; return steps.find((x) => x >= h) ?? Math.ceil(h); };

export function Stats() {
  const { s } = useStore();
  const now = useNow(60000);
  const today = dateKey(now);
  const [to, setTo] = useState(today);
  const [from, setFrom] = useState(addDays(today, -13));
  const preset = (n: number) => { setTo(today); setFrom(addDays(today, -(n - 1))); };
  const st = dailyStats(s, from <= to ? from : to, to, now);
  const projects = liveList(s.projects);
  const ids = [...projects.map((p) => p.id), ''];
  const tot: Record<string, number> = {};
  for (const d of st.days) for (const [k, v] of Object.entries(st.byDay[d] ?? {})) tot[k] = (tot[k] ?? 0) + v;
  const max = niceMax(Math.max(1, ...st.days.map((d) => Object.values(st.byDay[d] ?? {}).reduce((a, b) => a + b, 0) / 3600000)));
  const W = 640, Ht = 240, L = 34, B = 26, T = 8;
  const bw = (W - L) / st.days.length;
  const y = (h: number) => T + (Ht - T - B) * (1 - h / max);
  const every = Math.max(1, Math.ceil(st.days.length / 12));
  const name = (id: string) => (id ? s.projects[id]?.name ?? '' : 'No project');
  const color = (id: string) => cvar(id ? s.projects[id]?.color : 'base');
  const rows = ids.filter((id) => tot[id]).sort((a, b) => tot[b]! - tot[a]!);
  const active = st.days.filter((d) => st.byDay[d]).length;

  return (
    <div className="stats">
      <div className="row" style={{ margin: '14px 0' }}>
        {[7, 14, 30, 90].map((n) => <button key={n} className="chip" aria-pressed={from === addDays(today, -(n - 1)) && to === today} onClick={() => preset(n)}>{n} days</button>)}
        <input type="date" aria-label="From" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        <span>to</span>
        <input type="date" aria-label="To" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} />
      </div>
      <div className="row" style={{ gap: 28, margin: '8px 0 12px' }}>
        <div><div className="muted" style={{ fontSize: 12 }}>Total</div><b className="num" style={{ fontSize: 24 }}>{hours(st.total)}</b></div>
        <div><div className="muted" style={{ fontSize: 12 }}>Average per day</div><b className="num" style={{ fontSize: 24 }}>{hours(st.total / st.days.length)}</b></div>
        <div><div className="muted" style={{ fontSize: 12 }}>Days tracked</div><b className="num" style={{ fontSize: 24 }}>{active}/{st.days.length}</b></div>
      </div>
      <div className="card">
        <svg viewBox={`0 0 ${W} ${Ht}`} role="img" aria-label={`Hours tracked per day, ${from} to ${to}, ${hours(st.total)} in total`}>
          {[0, 1, 2, 3, 4].map((i) => { const h = (max / 4) * i; return <g key={i}><line className="gridl" x1={L} x2={W} y1={y(h)} y2={y(h)} /><text x={L - 6} y={y(h) + 4} textAnchor="end">{Number.isInteger(h) ? h : h.toFixed(1)}h</text></g>; })}
          {st.days.map((d, i) => {
            let acc = 0;
            return (
              <g key={d}>
                {ids.map((id) => {
                  const h = (st.byDay[d]?.[id] ?? 0) / 3600000;
                  if (!h) return null;
                  const r = <rect key={id} x={L + i * bw + bw * 0.14} width={bw * 0.72} y={y(acc + h)} height={y(acc) - y(acc + h)} fill={color(id)}><title>{`${d} · ${name(id)} · ${durShort(h * 3600000)}`}</title></rect>;
                  acc += h;
                  return r;
                })}
                {i % every === 0 && <text x={L + i * bw + bw / 2} y={Ht - 8} textAnchor="middle">{keyToDate(d).getDate()}{keyToDate(d).getDate() === 1 || i === 0 ? ` ${keyToDate(d).toLocaleDateString(undefined, { month: 'short' })}` : ''}</text>}
              </g>
            );
          })}
        </svg>
      </div>
      <h2>By project</h2>
      <table>
        <thead><tr><th>Project</th><th className="r">Hours</th><th className="r">Share</th></tr></thead>
        <tbody>
          {rows.map((id) => <tr key={id}><td><span className="dot" style={{ background: color(id) }} />{name(id)}</td><td className="r num">{hours(tot[id]!)}</td><td className="r num">{Math.round((tot[id]! / st.total) * 100)}%</td></tr>)}
          {!rows.length && <tr><td colSpan={3} className="muted">Nothing tracked in this range.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
