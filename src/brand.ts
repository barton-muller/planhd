export const BRAND = {
  name: 'planhd',
  tagline: 'Plan, track and review a PhD day.',
  storage: 'planhd',
  folder: 'planhd',
  defaultRepo: 'barton-muller/blm-app-data',
  auth: {
    clientId: (import.meta.env?.VITE_GH_CLIENT_ID as string | undefined) || 'Iv23li69aGBxYokv1i8f',
    relay: (import.meta.env?.VITE_GH_RELAY as string | undefined) || 'https://pages-storage-active.barton-fna.workers.dev',
    appSlug: (import.meta.env?.VITE_GH_APP_SLUG as string | undefined) || 'pages-storage-bm',
  },
  googleClientId: (import.meta.env?.VITE_GOOGLE_CLIENT_ID as string | undefined) || '',
} as const;
