# Architecture

```
Gmail, Google Calendar, GitHub (browser, token) --> PlanHD (React, IndexedDB, local-first)
                                                        | syncState(): merge + one commit
                                                        v
                                           git-as-backend --> private repo, folder planhd/
Tauri shell (Android, macOS) packs the same web build
```

## Code map
| File | Role |
|---|---|
| `src/model.ts` | Types, merge, validation of untrusted data, file split, grouping, stats, timer, small helpers. No imports, loadable by plain node. |
| `src/syncCore.ts` | Fetch, merge every `planhd` file, prune old triage records, write only changed files in one commit, retry on conflict and on brief 5xx. Works on any git-as-backend `Store`. |
| `src/sync.ts` | Builds the store from settings (token or GitHub sign-in); starter files for the data folder. |
| `src/store.tsx` | State in a ref, saved to IndexedDB 300 ms after a change and when the page is hidden, autosync 4 s after a change, on focus and on start; a change during a sync triggers another. |
| `src/google.ts` | Google Identity Services token (one sign-in shared by parallel calls), Calendar read and write, Gmail headers, bodies on open, send, trash, archive. |
| `src/github.ts`, `src/auth.ts` | GitHub inbox search; GitHub sign-in wiring. |
| `src/views/` | Tasks, Plan, Triage, MailView, SwipeRow, Stats, Settings, TimerBar, TaskForm. `connect/` and `settings/` come from the app starter. |
| `src/AppShell.tsx`, `src/shell.css`, `src/theme.ts` | From the app starter: layout and appearance. `starter.json` lists all such files. |

## Data model
`Project {name,color}`, `Task {title,prio 0-3,due,project,est,today,done,parent,source,notes}`, `Box {task,start,end,gcal}` (planned), `Entry {start,end,desc,task,project}` (tracked), `Triage {decision,until,task}`, `EvMeta {project}` (project for a calendar event), `Running {start,desc,task,project}`. Every record has `id`, `updatedAt` (epoch ms) and optional `deleted`.

- Merge per record, newest `updatedAt` wins; equal timestamps are decided by content so devices agree. Deletes are tombstones. Device clocks matter: a clock far in the future wins every conflict.
- Files: `planhd/data.json`, `planhd/time/YYYY-MM.json` (one per month, well below the 1 MB file limit) and `planhd/done/YYYY.json` (tasks finished over 180 days ago, moved out of `data.json` by `toFiles`). All are read and merged as one state; a task's file depends only on its age.
- `prefs` (in `data.json`): team, working hours, mirror switch and chosen calendars as one last-writer-wins record, so they follow you between devices. Tokens and sign-ins are never in it.
- Repeating tasks (`repeat: {every, unit}`): finishing one marks it done and makes the next occurrence (`complete` in `src/store.tsx`, `nextDue` in the model). Older data with a word (`week`) is read as every 1 of that unit.
- Undo and redo (header buttons) are per-record patches of what the user changed, not whole-state snapshots, so undoing never touches changes that arrived from another device. Triage records hold no message content; those for mail read or deleted are removed at once, others after 90 days.
- "Today" is `task.today = date key`; a flag from an earlier day counts as today until done. Subtasks have `parent`.
- Stats clip entries at local midnight; the running timer counts up to now. Entries shorter than 5 s are dropped when the timer stops.
- Ids are a prefix plus 48 random bits.

## Planner
Hour height 52 px (24 to 160 by pinch), snap 15 minutes, whole 24 hours with working hours shaded. Overlaps are packed side by side. Dragging uses pointer capture; on touch a press and hold starts it.

## Security
- **Untrusted data:** everything read from the repo or an import file passes `sanitizeState`: fields are coerced to their types (unknown ones kept), colours and priorities limited to valid values. It is rendered as text, never as HTML. Links from data are opened only if they are `https:` (`safeUrl`). A repo file that is not valid JSON stops the sync with a message naming the file, rather than being overwritten.
- **CSP** (meta tag in the build): scripts from the site and Google's sign-in script only; connections to GitHub, the relay and Google APIs only; no frames except Google's, no objects, no base tag.
- **Tokens:** the GitHub sign-in token and the Google access token are kept in browser storage (Google's in `sessionStorage`, one hour). A token pasted by hand is kept in `localStorage`. Anything that can run script on the origin can read them. Open risk: `barton-muller.github.io` is one origin shared by several apps; a custom domain would isolate them.
- **Mail:** bodies are fetched on open, parsed inertly and kept in component state only. Header lines of what is in the inbox are cached on the device in IndexedDB, never synced; an entry goes when the message leaves the inbox or is handled, and all of it on Google sign-out.
- **Shells:** the apps run their own copy of the web build. The page may use Tauri's core, open links and listen on a local address for sign-in. The Android widget channel accepts only the app's own page. The browser-only service worker is off.
- **CI:** third-party actions are used by version tag, not commit hash.

## Tests (`npm test`)
Merge and ties, validation of bad data, id uniqueness, file round trip and sharding, ordering, timer, stats across midnight, triage pruning, link filtering, and sync over a memory store (two devices converge, no write when unchanged, concurrent commit retried, brief 5xx retried).
Browser tests (`npm run test:ui`, phone and laptop): composer, repeat, undo, CSV, inbox sources, drag to nest and reorder, filters, copy to plan. `npm run test:host` syncs against a real local Gitea.
Not covered: Google and GitHub network calls, the Tauri shells on a device.
