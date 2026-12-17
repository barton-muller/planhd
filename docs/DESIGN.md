# Design

- **Name:** `src/brand.ts` (PlanHD: plan, high definition; also PhD). The wordmark is `Wordmark` in `src/brand/mascot.tsx`.
- **Layout:** the app starter's `AppShell` (Material 3): a top app bar, a labelled bottom bar on a phone, a navigation rail on a laptop, three columns from 1000 px wide.
- **Palette:** Flexoki, written as mtrl `--mtrl-sys-*` tokens for the default (baseline) theme in `src/styles.css`; short names (`--bg`, `--tx`, `--accent`) point at the tokens. Picking another theme under Appearance uses that theme's colours. No hex in `.ts` or `.tsx`.
- **Accent:** `--accent` (the primary token), set by the team under the default theme. Mouse is `--blue`, fox is `--orange` (`:root[data-team=fox]`). The team is a hidden switch: tap the mascot at the top of Settings. To add or recolour a team, edit those lines, the `Settings.team` type in `src/store.tsx` and the tap handler in `src/views/Settings.tsx`.
- **Mascot:** `src/brand/mascot.tsx`, `Mascot team size animate`. A mortarboard that is also a face: eyes on the board, a flat symmetric nose across the front corner, a tail from the base (tassel for the mouse, blob for the fox). Mouse is outline, fox is solid. The `pl-*` animations stop under reduced motion.
- **Icons:** Material Symbols (`src/icons.ts`). Navigation keeps the face icons (inbox, tasks, calendar, chart, sliders: eyes at one height, symmetric nose) in `src/brand/faces.ts`.
- **App icons and logo files:** `design/logo/svg/` holds the finished SVGs (mouse and fox in paper and colour, animated, maskable, tab icons). `public/icon*.svg` are the app icon sources: `NODE_PATH=$(npm root -g) node scripts/icons.cjs` renders the PNGs, `npx tauri icon` the shell icons.
- **README images:** `npm run screenshots` against `npx vite preview --port 4173`.
