export const BRAND = {
  name: 'PlanHD',
  tagline: 'Tasks, time and inbox in one calm day. Your data in a git repo of your choice.',
  storage: 'planhd',
  folder: 'planhd',
  repo: 'https://github.com/barton-muller/planhd',
  auth: {
    clientId: (import.meta.env?.VITE_GH_CLIENT_ID as string | undefined) || 'Iv23li69aGBxYokv1i8f',
    relay: (import.meta.env?.VITE_GH_RELAY as string | undefined) || 'https://pages-storage-active.barton-fna.workers.dev',
    appSlug: (import.meta.env?.VITE_GH_APP_SLUG as string | undefined) || 'pages-storage-bm',
  },
  googleClientId: (import.meta.env?.VITE_GOOGLE_CLIENT_ID as string | undefined) || '1066519369127-4oclk9p0gagaddikffekdu57hq49dulf.apps.googleusercontent.com', // public OAuth client ID, not a secret
} as const;
