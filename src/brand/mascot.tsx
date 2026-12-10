import type { CSSProperties } from 'react';

// The PlanHD mascot, drawn once, painted from CSS variables so a new palette or accent changes it everywhere:
//   --accent (outline, eyes, nose, solid fill), --bg (gap colour and tint base).
// A mortarboard that is also a face: eyes on the board, a flat triangle nose on its front corner, the crown below,
// and a tail out of the base (a tassel for the mouse, a blob for the fox). Edit the numbers here to redraw it.
export type Team = 'mouse' | 'fox';

const BOARD = 'M60 16 L108 48 L60 80 L12 48 Z';
const NOSE = 'M46.5 71 L73.5 71 L60 80 Z';
const tint = 'color-mix(in srgb, var(--accent) 16%, var(--bg))';
const dark = 'color-mix(in srgb, var(--accent) 45%, #100F0F)';
const light = 'color-mix(in srgb, var(--accent) 40%, var(--bg))';

export function Mascot({ team = 'mouse', size = 96, animate = false, className = '', label }: { team?: Team; size?: number; animate?: boolean; className?: string; label?: string }) {
  const outline = team === 'mouse';                 // the mouse is drawn as an outline, the fox solid
  const fill = outline ? tint : 'var(--accent)';
  const feat = outline ? 'var(--accent)' : dark;
  const line: CSSProperties = outline ? { stroke: 'var(--accent)', strokeWidth: 5, strokeLinejoin: 'miter', strokeMiterlimit: 10 } : {};
  const round: CSSProperties = outline ? { stroke: 'var(--accent)', strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' } : {};
  const gap: CSSProperties = { stroke: 'var(--bg)', strokeWidth: 9, paintOrder: 'stroke', strokeLinejoin: 'miter' };
  const body = outline
    ? <path d="M27 56 V90 A33 9 0 0 0 93 90 V56 Z" style={{ fill, ...line }} />
    : <path d="M27 64 L60 86 L93 64 V96 A33 9 0 0 1 27 96 Z" style={{ fill }} />;
  const ears = team === 'mouse'
    ? (
      <>
        <g className="ear-l"><circle cx="30" cy="27" r="11.5" style={{ fill, ...round }} />{!outline && <circle cx="30" cy="27" r="6.2" style={{ fill: light }} />}</g>
        <g className="ear-r"><circle cx="90" cy="27" r="11.5" style={{ fill, ...round }} />{!outline && <circle cx="90" cy="27" r="6.2" style={{ fill: light }} />}</g>
      </>
    )
    : (
      <>
        <path className="ear-l" d="M17 45 L22 14 L48 26 Z" style={{ fill, ...line }} />
        <path className="ear-r" d="M103 45 L98 14 L72 26 Z" style={{ fill, ...line }} />
      </>
    );
  const tail = team === 'mouse'
    ? (
      <g className="tail">
        <path d="M92 85 C108 86 112 94 106 101" fill="none" style={{ stroke: 'var(--accent)', strokeWidth: 3.4, strokeLinecap: 'round' }} />
        <circle cx="106" cy="102" r="3.4" style={{ fill: 'var(--accent)' }} />
        <path d="M103 104 L109 104 L112 112 Q106 114 100 112 Z" style={{ fill: 'var(--accent)' }} />
      </g>
    )
    : <g className="tail"><path d="M92 72 C109 62 120 80 113 92 C107 98 100 92 92 84 Z" style={{ fill, ...round }} /></g>;
  return (
    <svg className={`mascot${animate ? ' anim' : ''} ${className}`} width={size} height={size} viewBox="0 0 120 120" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ overflow: 'visible' }}>
      <g className="all">
        {tail}{body}{ears}
        <path d={BOARD} style={outline ? { fill, ...line } : { fill, ...gap }} />
        <circle className="eye" cx="46" cy="46" r="4" style={{ fill: feat }} />
        <circle className="eye" cx="74" cy="46" r="4" style={{ fill: feat }} />
        <path d={NOSE} style={{ fill: feat }} />
      </g>
    </svg>
  );
}

// "Plan" + "HD": plan, high definition, and a nod to PhD.
export function Wordmark({ size = 20 }: { size?: number }) {
  return <span className="wordmark" style={{ fontSize: size }}>Plan<b>HD</b></span>;
}
