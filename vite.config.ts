import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { BRAND } from './src/brand';

const build = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'dev'; } })();

// PlanHD's own copy of the starter's config (listed in .starter-ignore): the CSP also allows Google sign-in, Calendar and Gmail.
// Content Security Policy as a meta tag (GitHub Pages cannot set headers). Scripts only from this site and Google's sign-in script;
// connections only to the services the app talks to. Data read from the repo is untrusted and is only ever rendered as text.
const csp = (): Plugin => {
  const env = loadEnv('production', process.cwd(), 'VITE_');
  const relay = env.VITE_GH_RELAY || BRAND.auth.relay;
  const policy = [
    "default-src 'self'",
    "script-src 'self' https://accounts.google.com/gsi/client",
    "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
    "img-src 'self' data:",
    `connect-src 'self' ipc: http://ipc.localhost ipc: http://ipc.localhost https://api.github.com https://gitlab.com https://codeberg.org ${new URL(relay).origin} https://www.googleapis.com https://gmail.googleapis.com https://accounts.google.com https://oauth2.googleapis.com`,
    'frame-src https://accounts.google.com',
    "font-src 'self' data:",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join('; ');
  return {
    name: 'csp',
    apply: 'build',
    transformIndexHtml: { order: 'post', handler: (html) => html.replace('</title>', `</title>\n<meta http-equiv="Content-Security-Policy" content="${policy}" />`) },
  };
};

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(build), __VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) },
  plugins: [
    react(),
    csp(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'icon.svg'],
      manifest: {
        name: BRAND.name,
        short_name: BRAND.short,
        description: BRAND.tagline,
        theme_color: '#205EA6',
        background_color: '#FFFCF0',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png}'], navigateFallbackDenylist: [/privacy\.html$/, /terms\.html$/] },
    }),
  ],
});
