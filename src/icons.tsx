import type { ReactNode } from 'react';

// Stroke icons on a 24px grid, drawn for this app.
const P = {
  inbox: <><g transform="scale(.5)" strokeWidth="3.6"><rect x="5" y="9" width="38" height="29" rx="3" /><path d="M6 11 L24 27 L42 11" /><circle cx="17.5" cy="15" r="2.5" fill="currentColor" stroke="none" /><circle cx="30.5" cy="15" r="2.5" fill="currentColor" stroke="none" /><path d="M18.5 21.8 L29.5 21.8 L24 28.5 Z" fill="currentColor" stroke="none" /></g></>,
  tasks: <><g transform="scale(.5)" strokeWidth="3.6"><path d="M6.4 25.6 L18 38 L42.5 11.7" /><circle cx="14.2" cy="26.2" r="2.5" fill="currentColor" stroke="none" /><circle cx="21.8" cy="26.2" r="2.5" fill="currentColor" stroke="none" /><path d="M13.6 33 L22.4 33 L18 39.8 Z" fill="currentColor" stroke="none" /></g></>,
  calendar: <><g transform="scale(.5)" strokeWidth="3.6"><rect x="7" y="9" width="34" height="32" rx="4" /><path d="M16 5 V13 M32 5 V13 M7 18 H41" /><circle cx="19" cy="27" r="2.5" fill="currentColor" stroke="none" /><circle cx="29" cy="27" r="2.5" fill="currentColor" stroke="none" /><path d="M41 31 V41 H31 Z" fill="currentColor" stroke="none" /></g></>,
  calplus: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18M12 13v6M9 16h6" /></>,
  chart: <><g transform="scale(.5)" strokeWidth="3.6"><path d="M24 27 L12.7 15.7 A16 16 0 1 0 35.3 15.7 Z" /><circle cx="19" cy="13.8" r="2.6" fill="currentColor" stroke="none" /><circle cx="29" cy="13.8" r="2.6" fill="currentColor" stroke="none" /><path d="M19.4 22 L28.6 22 L24 27 Z" fill="currentColor" stroke="none" /></g></>,
  sliders: <><g transform="scale(.5)" strokeWidth="3.6"><path d="M5 12 H43 M5 23 H43 M5 34 H43" /><circle cx="31" cy="12" r="4.6" fill="currentColor" stroke="none" /><circle cx="16" cy="23" r="4.6" fill="currentColor" stroke="none" /><path d="M16 28.5 L32 28.5 L24 40.5 Z" fill="currentColor" stroke="none" /></g></>,
  work: <><rect x="3" y="3" width="6.5" height="18" rx="1.6" /><rect x="13" y="3" width="8" height="8" rx="1.6" /><rect x="13" y="14" width="8" height="7" rx="1.6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></>,
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />,
  monitor: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>,
  flag: <path d="M5 21V4M5 4h12l-2.5 4L17 12H5" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  archive: <><rect x="3" y="4" width="18" height="4.5" rx="1" /><path d="M5 8.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.5M10 12.5h4" /></>,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  chevl: <path d="m15 6-6 6 6 6" />,
  chevr: <path d="m9 6 6 6-6 6" />,
  chevd: <path d="m6 9 6 6 6-6" />,
  mail: <><g transform="scale(.5)" strokeWidth="3.6"><rect x="5" y="9" width="38" height="29" rx="3" /><path d="M6 11 L24 27 L42 11" /><circle cx="17.5" cy="15" r="2.5" fill="currentColor" stroke="none" /><circle cx="30.5" cy="15" r="2.5" fill="currentColor" stroke="none" /><path d="M18.5 21.8 L29.5 21.8 L24 28.5 Z" fill="currentColor" stroke="none" /></g></>,
  pr: <><circle cx="6" cy="6" r="2.2" /><circle cx="6" cy="18" r="2.2" /><circle cx="18" cy="18" r="2.2" /><path d="M6 8.2v7.6M18 15.8V10a3 3 0 0 0-3-3h-3" /></>,
  undo: <><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>,
  redo: <><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></>,
  refresh: <><path d="M20 11a8 8 0 0 0-14-4L4 9" /><path d="M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2" /><path d="M20 20v-5h-5" /></>,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5V13M12 16.5h.01" /></>,
  cloud: <path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5a4.2 4.2 0 0 1-.5 8.5z" />,
  sync: <path d="M21 12a9 9 0 0 1-15.5 6.2M3 12A9 9 0 0 1 18.5 5.8M18.5 2v4h-4M5.5 22v-4h4" />,
  signout: <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3" />,
  copy: <path d="M9 9h11v11H9zM5 15H4V4h11v1" />,
  send: <path d="M21.5 2.5 10.5 13.5M21.5 2.5l-7 19-4-8.5-8.5-4z" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  mailopen: <><g transform="scale(.5)" strokeWidth="3.6"><path d="M5 20 L24 5 L43 20 V37 a3 3 0 0 1 -3 3 H8 a3 3 0 0 1 -3 -3 Z" /><path d="M5 20 H43" /><circle cx="17.5" cy="27" r="2.5" fill="currentColor" stroke="none" /><circle cx="30.5" cy="27" r="2.5" fill="currentColor" stroke="none" /><path d="M19 32.5 L29 32.5 L24 37.5 Z" fill="currentColor" stroke="none" /></g></>,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  download: <path d="M12 4v11M7 11l5 5 5-5M4 20h16" />,
  upload: <path d="M12 16V5M7 9l5-5 5 5M4 20h16" />,
  clockplus: <><circle cx="10" cy="12" r="8" /><path d="M10 8v4l3 2M19 16v6M16 19h6" /></>,
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof P | 'play' | 'stop' | 'today';

// A calendar page showing today's day of the month, with the mascot's nose (and eyes, when large enough).
function Today({ size }: { size: number }) {
  const big = size >= 20;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="16" rx="2" /><path d="M8 2.5v4M16 2.5v4M3.5 9h17" />
      <text x={big ? 8.8 : 10.5} y="17.6" textAnchor="middle" fontSize={big ? 6.6 : 7.4} fontWeight="700" fontFamily="ui-sans-serif,system-ui,sans-serif" fill="currentColor" stroke="none">{new Date().getDate()}</text>
      {big && <><circle cx="14.6" cy="13" r="1.1" fill="currentColor" stroke="none" /><circle cx="18" cy="13" r="1.1" fill="currentColor" stroke="none" /></>}
      <path d="M20.5 15.5 V20.5 H15.5 Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function Ic({ n, size = 20, tint = false }: { n: IconName; size?: number; tint?: boolean }) {
  if (n === 'today') return <Today size={size} />;
  if (n === 'play') return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg>;
  if (n === 'stop') return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={tint ? 'currentColor' : 'none'} fillOpacity={tint ? 0.28 : undefined} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[n]}
    </svg>
  );
}

export function GithubMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export function GoogleMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

// Two folders with equilibrium arrows between them: "change repo". Wider than the 24px icons.
export function SwapIcon({ height = 26 }: { height?: number }) {
  return (
    <svg viewBox="0 0 48 24" height={height} width={(height * 48) / 24} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 7.5a1 1 0 0 1 1-1h3.5l1.5 1.8H11a1 1 0 0 1 1 1V17H1zM36 7.5a1 1 0 0 1 1-1h3.5l1.5 1.8H46a1 1 0 0 1 1 1V17H36zM18 10h12M30 10l-3-3M30 15H18M18 15l3 3" />
    </svg>
  );
}
