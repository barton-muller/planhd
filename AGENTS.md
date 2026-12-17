# AGENTS.md (planhd)

Vite + React 19 + TypeScript PWA, deployed to GitHub Pages from `main`. Data model and merge rules are in `src/model.ts`; keep it free of imports so `scripts/check.mjs` can load it with plain node. Run `npm test`, `npm run test:ui` and `npm run build` before pushing.

- Every change to a record bumps `updatedAt`; deletes are tombstones. Never hard-delete.
- Message bodies are fetched only when the user opens a message, shown as text, and kept in component state only. Never stored, synced or logged. Triage records keep the id and the decision only, no sender or subject; mail that was read, archived or deleted leaves no record.
- Data from the repo or an import is untrusted: it goes through `sanitizeState`, is rendered as text never as HTML, and links from it go through `safeUrl`. New record fields need an entry in `FIX` in `src/model.ts`. Keep the CSP in `vite.config.ts` as tight as it is.
- `TODO.md` is the project's to-do list. Update it in the same change as the work: tick what is done (and add it under Done with the date), add what you find, move things between Needs you, Next up, Later and Not planned. Do not start items under Not planned.
- Docs: `README.md` (pitch and features, in the order of the starter's README template), `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/SETUP.md`, `docs/APPS.md`, `docs/DESIGN.md`. Update them in the same change as the behaviour. Mention TickTick and Toggl only as examples of apps that cover parts of the loop.
- Dependencies: keep to permissive licences (MIT, Apache-2.0, BSD, ISC and the like; no GPL or AGPL). After adding or updating a dependency run `uv run python scripts/licenses.py` and commit `THIRD_PARTY_LICENSES.md` and `public/licenses.txt`.
- Platform-specific code (Mac menu bar, osascript mail and calendar, Android widgets) goes behind a small interface so the web build stays shell-free.
- Colours are Flexoki expressed as mtrl tokens in `src/styles.css`; use `var(--...)`, no hex in `.ts` or `.tsx`.

## Built from md3-git-app-starter

`starter.json` lists the files that come from the [starter](https://github.com/barton-muller/md3-git-app-starter). Do not edit managed files; `.starter-ignore` names the ones PlanHD keeps its own copy of, with the reason. Update with `npm run sync-starter`, check with `npm run check:starter`. `.starter.json` skips the checks for the native shell and release pipeline, which have not moved to the starter yet (see `TODO.md`).

- UI is mtrl components plus `--mtrl-sys-*` tokens. Register each component and its CSS in `src/main.tsx` (settings-only ones in `src/views/Settings.tsx`, which is loaded when first opened). `src/shell.css` is the starter's; overrides go in `src/styles.css`.
- Icons are Material Symbols, listed in `src/icons.ts`; the face icons for navigation are in `src/brand/faces.ts`.

## Checks

`npm test` (Node), `npm run test:ui` (Playwright, phone and laptop), `npm run test:host` (real local Gitea, start it with `gitea-up` from `../env`), `npm run build`. `scripts/parity.mjs` and `scripts/perf.mjs` compare two builds, for changes that should not alter behaviour.

## AI usage

The README badges are written by `npm run badge` into `.usage-badge/` (tracker in `tools/usage-tracker/`); commit them. Money is not shown. The tracker counts per folder under `~/dev`, so inside the appdev workspace the numbers are for the whole workspace. `docs/USAGE.md` and `docs/usage.jsonl` are the earlier per-project log, kept as history and no longer updated.

Write in short plain sentences, without hype words or emojis.
