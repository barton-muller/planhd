import { useRef, useState, type ReactNode } from 'react';
import { Ic, type IconName } from '../icons';

export interface Block { n: IconName; label: string; color: string; onClick(): void }

const BW = 72;      // width of each action block
const ARM = 100;    // how far to swipe right before the read action starts to arm
const HOLD = 450;   // how long to keep it there before it counts
const MAX_RIGHT = 150;
const FLICK = 0.45; // px per ms: a quick flick opens or closes the row however short it was

// A list row with swipe actions. Swipe left to reveal full-height colour blocks (tap one to act). Swipe right and hold to run
// `read`: the colour fills when it is armed, and letting go early cancels. Vertical scrolling keeps working: a swipe only starts
// when the move is clearly sideways.
export function SwipeRow({ id, openId, setOpenId, read, blocks, onTap, peek, children }: {
  id: string; peek?: boolean; openId: string | null; setOpenId(id: string | null): void;
  read?: Block; blocks: Block[]; onTap?: () => void; children: ReactNode;
}) {
  const W = blocks.length * BW;
  const [dx, setDx] = useState<number | null>(null);
  const [armed, setArmed] = useState(false);
  const st = useRef({ x0: 0, y0: 0, base: 0, mode: 'idle' as 'idle' | 'swipe' | 'scroll', pid: -1, swiped: false, t: 0, lastX: 0, v: 0 });
  const dxRef = useRef(0);
  const armedRef = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const open = openId === id;
  const pos = dx ?? (open ? -W : 0);

  const disarm = () => { clearTimeout(timer.current); timer.current = undefined; armedRef.current = false; setArmed(false); };
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    st.current = { x0: e.clientX, y0: e.clientY, base: open ? -W : 0, mode: 'idle', pid: e.pointerId, swiped: false, t: e.timeStamp, lastX: e.clientX, v: 0 };
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = st.current;
    if (s.pid !== e.pointerId) return;
    const ddx = e.clientX - s.x0, ddy = e.clientY - s.y0;
    if (s.mode === 'idle') {
      if (Math.abs(ddx) > 10 && Math.abs(ddx) > Math.abs(ddy) * 1.4) { s.mode = 'swipe'; s.swiped = true; e.currentTarget.setPointerCapture(e.pointerId); }
      else if (Math.abs(ddy) > 10) s.mode = 'scroll';
    }
    const dt = e.timeStamp - s.t;
    if (dt > 0) s.v = 0.6 * s.v + 0.4 * ((e.clientX - s.lastX) / dt);
    s.t = e.timeStamp; s.lastX = e.clientX;
    if (s.mode !== 'swipe') return;
    const v = Math.max(-W, Math.min(read ? MAX_RIGHT : 0, s.base + ddx));
    dxRef.current = v;
    setDx(v);
    if (read && v >= ARM) {
      if (!armedRef.current && timer.current === undefined) {
        timer.current = window.setTimeout(() => { armedRef.current = true; setArmed(true); navigator.vibrate?.(12); }, HOLD);
      }
    } else disarm();
  };
  const end = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = st.current;
    if (s.pid !== e.pointerId) return;
    s.pid = -1;
    const wasArmed = armedRef.current;
    disarm();
    if (s.mode !== 'swipe') return;
    const v = dxRef.current;
    setDx(null);
    if (wasArmed && read) { setOpenId(null); read.onClick(); }
    else setOpenId(s.v < -FLICK ? id : s.v > FLICK ? null : v < -W * 0.3 ? id : null);
  };
  const click = (e: React.MouseEvent<HTMLDivElement>) => {
    if (st.current.swiped) { st.current.swiped = false; return; }
    if ((e.target as Element).closest('button,a,input,[data-notap]')) return;
    if (open) setOpenId(null); else onTap?.();
  };

  // Once per device, the first row nudges sideways to show that it can be swiped.
  const [peeking, setPeeking] = useState(() => !!peek && localStorage.getItem('planhd:peeked') !== '1');
  const reading = dx !== null && dx > 8;
  return (
    <div className="swipe">
      <div className="swipe-bg" aria-hidden={!open}>
        {read && (
          <div className={`sw-read${armed ? ' armed' : ''}`} style={{ background: `var(--${read.color})`, opacity: reading ? (armed ? 1 : 0.45) : 0 }}>
            <Ic n={read.n} size={armed ? 28 : 22} />
          </div>
        )}
        <div className="sw-blocks" style={{ width: W }}>
          {blocks.map((b) => (
            <button key={b.label} className="sw-block" style={{ background: `var(--${b.color})` }} aria-label={b.label} title={b.label} tabIndex={open ? 0 : -1} onClick={() => { setOpenId(null); b.onClick(); }}><Ic n={b.n} size={22} /></button>
          ))}
        </div>
      </div>
      <div style={{ transform: `translateX(${pos}px)`, transition: dx === null ? 'transform .18s ease' : 'none' }}
        className={`swipe-fg${peeking && dx === null && !open ? ' peek' : ''}`} onAnimationEnd={() => { setPeeking(false); try { localStorage.setItem('planhd:peeked', '1'); } catch { /* ignore */ } }}
        onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onClick={click}>
        {children}
      </div>
    </div>
  );
}
