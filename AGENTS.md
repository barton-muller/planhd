# AGENTS.md (planhd)

Vite + React 19 + TypeScript PWA, deployed to GitHub Pages from `main`. Data model and merge rules are in `src/model.ts`; keep it free of imports so `scripts/model-check.mjs` can load it with plain node. Run `npm test` and `npm run build` before pushing.

- Every change to a record bumps `updatedAt`; deletes are tombstones. Never hard-delete.
- Message bodies are fetched only when the user opens a message, shown as text, and kept in component state only. Never stored, synced or logged. Triage records keep sender, subject and the decision only.
- Data from the repo is untrusted: render as text, never as HTML. Keep the CSP in `vite.config.ts` as tight as it is.
- Platform-specific code (Mac menu bar, osascript mail and calendar, Android widgets) goes behind a small interface so the web build stays shell-free.
- Colours are Flexoki variables in `src/styles.css`; use `var(--...)`, no hex in components.
