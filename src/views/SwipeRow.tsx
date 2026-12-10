import { useRef, useState, type ReactNode } from 'react';
import { Ic, type IconName } from '../icons';

export interface Block { n: IconName; label: string; color: string; onClick(): void }

const BW = 72;

// A list row with swipe actions. Swipe left past the threshold to run `left` at once; swipe right to reveal full-height
// colour blocks (tap one to act). Vertical scrolling keeps working: a swipe only starts when the move is clearly sideways.
export function SwipeRow({ id, openId, setOpenId, left, blocks, onTap, children }: {
  id: string; openId: string | null; setOpenId(id: string | null): void;
  left?: Block; blocks: Block[]; onTap?: () => void; children: ReactNode;
}) {
  const W = blocks.length * BW;
  const [dx, setDx] = useState<number | null>(null);
  const st = useRef({ x0: 0, y0: 0, base: 0, mode: 'idle' as 'idle' | 'swipe' | 'scroll', pid: -1, swiped: false });
  const dxRef = useRef(0);
  const open = openId === id;
  const pos = dx ?? (open ? W : 0);

  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    st.current = { x0: e.clientX, y0: e.clientY, base: open ? W : 0, mode: 'idle', pid: e.pointerId, swiped: false };
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = st.current;
    if (s.pid !== e.pointerId) return;
    const ddx = e.clientX - s.x0, ddy = e.clientY - s.y0;
    if (s.mode === 'idle') {
      if (Math.abs(ddx) > 10 && Math.abs(ddx) > Math.abs(ddy) * 1.4) { s.mode = 'swipe'; s.swiped = true; e.currentTarget.setPointerCapture(e.pointerId); }
      else if (Math.abs(ddy) > 10) s.mode = 'scroll';
    }
    if (s.mode === 'swipe') {
      dxRef.current = Math.max(left ? -240 : 0, Math.min(W + 36, s.base + ddx));
      setDx(dxRef.current);
    }
  };
  const end = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = st.current;
    if (s.pid !== e.pointerId) return;
    s.pid = -1;
    if (s.mode !== 'swipe') return;
    const v = dxRef.current;
    setDx(null);
    if (left && v < -110) { setOpenId(null); left.onClick(); }
    else setOpenId(v > W * 0.45 ? id : null);
  };
  const click = (e: React.MouseEvent<HTMLDivElement>) => {
    if (st.current.swiped) { st.current.swiped = false; return; }
    if ((e.target as Element).closest('button,a,input,[data-notap]')) return;
    if (open) setOpenId(null); else onTap?.();
  };

  return (
    <div className="swipe">
      <div className="swipe-bg" aria-hidden={!open}>
        {left && <div className="sw-read" style={{ background: `var(--${left.color})` }}><Ic n={left.n} size={24} /></div>}
        <div className="sw-blocks" style={{ width: W }}>
          {blocks.map((b) => (
            <button key={b.label} className="sw-block" style={{ background: `var(--${b.color})` }} aria-label={b.label} title={b.label} tabIndex={open ? 0 : -1} onClick={() => { setOpenId(null); b.onClick(); }}><Ic n={b.n} size={22} /></button>
          ))}
        </div>
      </div>
      <div className="swipe-fg" style={{ transform: `translateX(${pos}px)`, transition: dx === null ? 'transform .18s ease' : 'none' }}
        onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onClick={click}>
        {children}
      </div>
    </div>
  );
}
