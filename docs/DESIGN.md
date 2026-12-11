# Design

- **Name:** `src/brand.ts` (PlanHD: plan, high definition; also PhD). The wordmark is `Wordmark` in `src/brand/mascot.tsx`.
- **Palette:** Flexoki CSS variables in `src/styles.css`, light and dark by system setting. Components use `var(--...)`, never hex.
- **Accent:** `--accent`, set by the team. Mouse is `--blue`, fox is `--orange` (`:root[data-team=fox]`). The team is a hidden switch: tap the mascot at the top of Settings. To add or recolour a team, edit those lines, the `Settings.team` type in `src/store.tsx` and the tap handler in `src/views/Settings.tsx`.
- **Mascot:** `src/brand/mascot.tsx`, `Mascot team size animate`. A mortarboard that is also a face: eyes on the board, a flat symmetric nose across the front corner, a tail from the base (tassel for the mouse, blob for the fox). Mouse is outline, fox is solid. The `pl-*` animations stop under reduced motion.
- **Face icons:** the `P` map in `src/icons.tsx` (inbox, tasks, calendar, chart, sliders): eyes at one height, symmetric nose. Edit paths there.
- **App icons and logo files:** `design/logo/svg/` holds the finished SVGs (mouse and fox in paper and colour, animated, maskable, tab icons). `public/icon*.svg` are the app icon sources: `NODE_PATH=$(npm root -g) node scripts/icons.cjs` renders the PNGs, `npx tauri icon` the shell icons.
- **README images:** `NODE_PATH=$(npm root -g) node scripts/screenshots.cjs` against `npx vite preview --port 4173`.
