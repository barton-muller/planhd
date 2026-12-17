// PlanHD's own artwork: the navigation icons are the mascot's face. Everything else is Material Symbols (src/icons.ts).
// Stroke icons on a 24px grid. The inline style stops the shell's `fill: currentColor` from filling the outlines.
const svg = (body: string) => `<svg viewBox="0 0 24 24" width="24" height="24" style="fill:none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

// A calendar page showing today's day of the month, with the mascot's nose and eyes.
const today = () => svg(`<rect x="3.5" y="4.5" width="17" height="16" rx="2" /><path d="M8 2.5v4M16 2.5v4M3.5 9h17" /><text x="8.8" y="17.6" text-anchor="middle" font-size="6.6" font-weight="700" font-family="ui-sans-serif,system-ui,sans-serif" fill="currentColor" stroke="none">${new Date().getDate()}</text><circle cx="14.6" cy="13" r="1.1" fill="currentColor" stroke="none" /><circle cx="18" cy="13" r="1.1" fill="currentColor" stroke="none" /><path d="M20.5 15.5 V20.5 H15.5 Z" fill="currentColor" stroke="none" />`);

const BODY = {
  inbox: '<g transform="scale(.5)" stroke-width="3.6"><rect x="5" y="9" width="38" height="29" rx="3" /><path d="M6 11 L24 27 L42 11" /><circle cx="17.5" cy="15" r="2.5" fill="currentColor" stroke="none" /><circle cx="30.5" cy="15" r="2.5" fill="currentColor" stroke="none" /><path d="M18.5 21.8 L29.5 21.8 L24 28.5 Z" fill="currentColor" stroke="none" /></g>',
  tasks: '<g transform="scale(.5)" stroke-width="3.6"><path d="M6.4 25.6 L18 38 L42.5 11.7" /><circle cx="14.2" cy="26.2" r="2.5" fill="currentColor" stroke="none" /><circle cx="21.8" cy="26.2" r="2.5" fill="currentColor" stroke="none" /><path d="M13.6 33 L22.4 33 L18 39.8 Z" fill="currentColor" stroke="none" /></g>',
  chart: '<g transform="scale(.5)" stroke-width="3.6"><path d="M24 27 L12.7 15.7 A16 16 0 1 0 35.3 15.7 Z" /><circle cx="19" cy="13.8" r="2.6" fill="currentColor" stroke="none" /><circle cx="29" cy="13.8" r="2.6" fill="currentColor" stroke="none" /><path d="M19.4 22 L28.6 22 L24 27 Z" fill="currentColor" stroke="none" /></g>',
  sliders: '<g transform="scale(.5)" stroke-width="3.6"><path d="M5 12 H43 M5 23 H43 M5 34 H43" /><circle cx="31" cy="12" r="4.6" fill="currentColor" stroke="none" /><circle cx="16" cy="23" r="4.6" fill="currentColor" stroke="none" /><path d="M16 28.5 L32 28.5 L24 40.5 Z" fill="currentColor" stroke="none" /></g>',
  work: '<rect x="3" y="3" width="6.5" height="18" rx="1.6" /><rect x="13" y="3" width="8" height="8" rx="1.6" /><rect x="13" y="14" width="8" height="7" rx="1.6" />',
};

export type FaceName = keyof typeof BODY | 'today';
export const face = (n: FaceName) => (n === 'today' ? today() : svg(BODY[n]));
