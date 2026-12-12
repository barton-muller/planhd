# AGENTS.md (planhd)

Vite + React 19 + TypeScript PWA, deployed to GitHub Pages from `main`. Data model and merge rules are in `src/model.ts`; keep it free of imports so `scripts/model-check.mjs` can load it with plain node. Run `npm test` and `npm run build` before pushing.

- Every change to a record bumps `updatedAt`; deletes are tombstones. Never hard-delete.
- Message bodies are fetched only when the user opens a message, shown as text, and kept in component state only. Never stored, synced or logged. Triage records keep the id and the decision only, no sender or subject; mail that was read, archived or deleted leaves no record.
- Data from the repo or an import is untrusted: it goes through `sanitizeState`, is rendered as text never as HTML, and links from it go through `safeUrl`. New record fields need an entry in `FIX` in `src/model.ts`. Keep the CSP in `vite.config.ts` as tight as it is.
- `TODO.md` is the project's to-do list. Update it in the same change as the work: tick what is done (and add it under Done with the date), add what you find, move things between Needs you, Next up, Later and Not planned. Do not start items under Not planned.
- Docs: `README.md` (pitch, features, coming next), `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/SETUP.md`, `docs/APPS.md`, `docs/DESIGN.md`. Update them in the same change as the behaviour. Mention TickTick and Toggl only as examples of apps that cover parts of the loop.
- Dependencies: keep to permissive licences (MIT, Apache-2.0, BSD, ISC and the like; no GPL or AGPL). After adding or updating a dependency run `python3 scripts/licenses.py` and commit `THIRD_PARTY_LICENSES.md` and `public/licenses.txt`.
- Platform-specific code (Mac menu bar, osascript mail and calendar, Android widgets) goes behind a small interface so the web build stays shell-free.
- Colours are Flexoki variables in `src/styles.css`; use `var(--...)`, no hex in components.

## AI usage log (keep it current)

The owner wants to see how much AI usage building PlanHD takes (tokens and estimated energy; money is deliberately not recorded). `docs/USAGE.md` (generated) and `docs/usage.jsonl` (the data) hold it; `scripts/usage.py` updates both. It stores counters only: tokens per model, model time, lines changed.

- **Every time the context is auto-compacted, run `python3 scripts/usage.py snapshot --note "auto-compact"` as your first action afterwards.** You will know it happened because the conversation begins with a summary of earlier work. Do the same when you finish a work session or before a large push.
- If the script says no transcript was found, call `get_session` (claude-code-remote MCP, no arguments) and pass its `external_metadata.usage` token values (ignore any cost): `python3 scripts/usage.py add --session <id> --input <input_tokens> --output <output_tokens> --cache-read <cache_read_tokens> --cache-write <cache_write_tokens> --note "auto-compact"`.
- The report also estimates energy from the token counts (assumptions at the top of `scripts/usage.py`) and writes the badge files in `docs/badges/` that the README shows. Commit those with the two files.
- Commit the two files with your normal work. Pushes that only touch `docs/`, `design/` or Markdown do not redeploy the site.
- `.claude/settings.json` also runs a snapshot automatically before each compaction and at session end when Claude Code is started inside this repo. The rule above still applies for sessions started elsewhere, where that hook does not load.
- Other numbers worth recording in `--note` when relevant: what the session built, and any retries or dead ends that burned a lot (for example a long debugging loop).
