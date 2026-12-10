# Design

- Name: `src/brand.ts` (PlanHD: plan high definition, also PhD). Wordmark: `Wordmark` in `src/brand/mascot.tsx`.
- Palette: Flexoki CSS variables in `src/styles.css`. Accent is `--accent`, set from the Team setting: mouse = `--blue`, fox = `--orange` (`:root[data-team=fox]`). Change the accent for a team by editing those two lines.
- Mascot: `src/brand/mascot.tsx` (`Mascot team size animate`). Mortarboard face: eyes on the board, flat symmetric nose across the front corner. Mouse = outline with tassel tail, fox = solid with blob tail. Animations (`pl-*` keyframes) are respect-reduced-motion.
- Face icons: `P` map in `src/icons.tsx` (inbox, tasks, calendar, chart, sliders). Eyes same height, nose symmetric; edit paths there.
- App icons: `design/logo/final/` (SVG, `gen7.py` generator); `public/icon*.svg` → `NODE_PATH=$(npm root -g) node scripts/icons.cjs` regenerates PNGs; `npx tauri icon` for shell icons.
