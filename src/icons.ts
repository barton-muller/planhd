// Inline SVG icons. Material Symbols (outlined, 400); only the files listed here are bundled. The navigation faces are in brand/faces.ts.
import { createElement } from 'react';
import { face, type FaceName } from './brand/faces';

const files = import.meta.glob('../node_modules/@material-symbols/svg-400/outlined/{add,archive,calendar_add_on,calendar_today,check,chevron_left,chevron_right,close,cloud,cloud_done,cloud_off,content_copy,delete,download,drafts,edit,error,flag,folder,folder-fill,folder_open,key,keyboard_arrow_down,logout,mail,merge,more_time,play_arrow-fill,redo,refresh,schedule,send,stop-fill,sync,sync_problem,undo,upload,visibility}.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const raw = (n: string) => files[`../node_modules/@material-symbols/svg-400/outlined/${n}.svg`] ?? '';
const sized = (svg: string, size: number) => svg.replace('width="48" height="48"', `width="${size}" height="${size}" fill="currentColor" aria-hidden="true"`);

/** A Material Symbol as an SVG string, for mtrl elements' `icon` attribute and the managed starter files. */
export const icon = (n: string) => sized(raw(n), 24);

// The short names the views use.
const NAMES = {
  plus: 'add', check: 'check', x: 'close', flag: 'flag', clock: 'schedule', archive: 'archive', trash: 'delete', chevl: 'chevron_left', chevr: 'chevron_right', chevd: 'keyboard_arrow_down', mail: 'mail', mailopen: 'drafts', pr: 'merge', undo: 'undo', redo: 'redo', refresh: 'refresh', alert: 'error', cloud: 'cloud', sync: 'sync', signout: 'logout', copy: 'content_copy', send: 'send', edit: 'edit', eye: 'visibility', download: 'download', upload: 'upload', clockplus: 'more_time', folder: 'folder', calendar: 'calendar_today', calplus: 'calendar_add_on', play: 'play_arrow-fill', stop: 'stop-fill',
} as const;
const FACES = { inbox: 'inbox', tasks: 'tasks', chart: 'chart', sliders: 'sliders', work: 'work', today: 'today' } as const;
export type IconName = keyof typeof NAMES | keyof typeof FACES;

/** The SVG string of a view icon or a Material Symbol by its short name. */
export const svgOf = (n: IconName, size = 20, tint = false): string =>
  n in FACES
    ? face(n as FaceName).replace('width="24" height="24"', `width="${size}" height="${size}"`)
    : tint && n === 'folder'
      // the outline over a light fill of the same shape
      ? sized(raw('folder'), size).replace('<path', `<path fill-opacity=".3" d="${raw('folder-fill').match(/ d="([^"]+)"/)?.[1] ?? ''}"/><path`)
      : sized(raw(NAMES[n as keyof typeof NAMES]), size);

const span = (html: string, className = 'ic') => createElement('span', { className, 'aria-hidden': true, dangerouslySetInnerHTML: { __html: html } });
export const Ic = ({ n, size = 20, tint = false }: { n: IconName; size?: number; tint?: boolean }) => span(svgOf(n, size, tint));

const GOOGLE = '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />';
export const GoogleMark = ({ size = 20 }: { size?: number }) => span(`<svg width="${size}" height="${size}" viewBox="0 0 48 48">${GOOGLE}</svg>`);
export const googleSvg = `<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">${GOOGLE}</svg>`;

// The marks of the git hosts (simple-icons, CC0), for lists of accounts. `git` is the generic one, used for tokens on any server.
const HOST_PATHS: Record<string, string> = {
  github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  gitlab: 'm23.6004 9.5927-.0337-.0862L20.3.9814a.851.851 0 0 0-.3362-.405.8748.8748 0 0 0-.9997.0539.8748.8748 0 0 0-.29.4399l-2.2055 6.748H7.5375l-2.2057-6.748a.8573.8573 0 0 0-.29-.4412.8748.8748 0 0 0-.9997-.0537.8585.8585 0 0 0-.3362.4049L.4332 9.5015l-.0325.0862a6.0657 6.0657 0 0 0 2.0119 7.0105l.0113.0087.03.0213 4.976 3.7264 2.462 1.8633 1.4995 1.1321a1.0085 1.0085 0 0 0 1.2197 0l1.4995-1.1321 2.4619-1.8633 5.006-3.7489.0125-.01a6.0682 6.0682 0 0 0 2.0094-7.003z',
  git: 'M13.09 23.549a1.54 1.54 0 0 1-2.18 0L.451 13.089a1.54 1.54 0 0 1 0-2.179l7.191-7.19 2.733 2.733a1.85 1.85 0 0 0 .964 2.326v6.66a1.849 1.849 0 1 0 1.54 0V8.957l2.508 2.508a1.85 1.85 0 1 0 1.09-1.09l-2.634-2.634a1.85 1.85 0 0 0-2.378-2.377L8.73 2.63 10.91.451a1.54 1.54 0 0 1 2.179 0l10.459 10.46a1.54 1.54 0 0 1 0 2.179z',
  codeberg: 'M11.999.747A11.974 11.974 0 0 0 0 12.75c0 2.254.635 4.465 1.833 6.376L11.837 6.19c.072-.092.251-.092.323 0l4.178 5.402h-2.992l.065.239h3.113l.882 1.138h-3.674l.103.374h3.86l.777 1.003h-4.358l.135.483h4.593l.695.894h-5.038l.165.589h5.326l.609.785h-5.717l.182.65h6.038l.562.727h-6.397l.183.65h6.717A12.003 12.003 0 0 0 24 12.75 11.977 11.977 0 0 0 11.999.747zm3.654 19.104.182.65h5.326c.173-.204.353-.433.513-.65zm.385 1.377.18.65h3.563c.233-.198.485-.428.712-.65zm.383 1.377.182.648h1.203c.356-.204.685-.412 1.042-.648z',
};
export const HostIcon = ({ host, size = 20 }: { host: 'github' | 'gitlab' | 'codeberg' | 'git'; size?: number }) =>
  span(`<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor"><path d="${HOST_PATHS[host]}" /></svg>`);
