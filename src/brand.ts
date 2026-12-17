export const BRAND = {
  name: 'PlanHD',
  short: 'PlanHD',
  theme: 'baseline', // the mtrl theme styles.css turns into PlanHD's own (Flexoki) palette
  tagline: 'Tasks, time and inbox in one calm day. Your data in a git repo of your choice.',
  storage: 'planhd',
  folder: 'planhd',
  repo: 'https://github.com/barton-muller/planhd',
  tokenGuide: 'https://github.com/barton-muller/git-as-backend/blob/main/docs/OAUTH-APPS.md#access-tokens',
  auth: {
    clientId: (import.meta.env?.VITE_GH_CLIENT_ID as string | undefined) || 'Iv23li69aGBxYokv1i8f',
    relay: (import.meta.env?.VITE_GH_RELAY as string | undefined) || 'https://pages-storage-active.barton-fna.workers.dev',
    appSlug: (import.meta.env?.VITE_GH_APP_SLUG as string | undefined) || 'git-as-backendbm',
    gitlab: 'ffcb956a1702528e0e6c21af6a4d744822ad3d4ff91677bb9919436dec61a263', // public OAuth app IDs for GitLab and Codeberg, no secret; empty turns the button off
    codeberg: '9eaa1081-32a6-4969-8ffd-c4e69daa65e2',
  },
  googleClientId: (import.meta.env?.VITE_GOOGLE_CLIENT_ID as string | undefined) || '1066519369127-4oclk9p0gagaddikffekdu57hq49dulf.apps.googleusercontent.com', // public OAuth client ID, not a secret
} as const;
