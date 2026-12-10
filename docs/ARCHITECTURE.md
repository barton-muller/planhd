# Architecture

```
Gmail / GitHub / Google Calendar (browser, token) ─┐
Mac: Mail.app + Calendar.app via osascript (later) ─┼─> planhd PWA (React, IndexedDB, local-first)
                                                    │        │ syncState(): merge + one commit
                                                    │        v
                                                    │   pages-storage ──> private repo, folder planhd/
Android / Mac widgets, menu bar <── snapshot.json ──┘   (today list, running timer) written by the app
```

## Code map
| File | Role |
|---|---|
| `src/model.ts` | Types, merge, file split, task grouping, stats, timer. No imports, loadable by plain node for tests. |
| `src/syncCore.ts` | Fetch, merge every `planhd` file, write back only changed files in one commit, retry on conflict. Works on any pages-storage `Store`. |
| `src/sync.ts` | Builds the store from settings (token or GitHub sign-in). |
| `src/store.tsx` | State in a ref, persisted to IndexedDB, debounced auto-sync (4 s after a change, on focus, on start). |
| `src/google.ts` | Google Identity Services token, Calendar read/write, Gmail headers only. |
| `src/github.ts` | Search for review requests and assigned items. |
| `src/views/` | Tasks, Plan, Triage, Stats, Settings, TimerBar. |

## Data model
`Project {name,color}`, `Task {title,prio 0-3,due,project,est,today,done,parent,source,notes}`, `Box {task,start,end,gcal}` (timebox), `Entry {start,end,desc,task,project}` (tracked), `Triage {decision,subject,from,until,task}`, `Running {start,desc,task,project}`. Every record: `id`, `updatedAt`, optional `deleted`.

- "Today" is `task.today = date key`. A flag from an earlier day still counts as today until done (carry-over).
- Subtasks are tasks with `parent`.
- Stats clip entries at local midnight; the running timer counts up to now.
- Dates are local time; day keys `YYYY-MM-DD`; DST handled by building day bounds from local midnights.

## Planner geometry
Hour height 52 px, 06:00 to 24:00, snap 15 min. Overlapping items in one column are packed side by side. Dragging uses pointer capture on the block; only boxes are draggable. Tracked entries are edited in a detail card.

## Tests (`npm test`)
Merge (newest wins, tombstones), file round trip and monthly sharding, priority and date ordering, timer start/switch/stop and short-run drop, stats across midnight and with a running timer, date helpers, and sync over a memory store: two devices converge, no write when nothing changed, and a concurrent commit is retried and merged.
Not covered: UI interaction (checked by hand with Playwright in demo mode), Google and GitHub network calls, the real repo.

## Platform interface (planned)
```ts
interface Platform {
  mail?: { inbox(): Promise<MailHeader[]>; archive(id): Promise<void>; reply(id, text): Promise<void> };
  calendar?: { events(from, to): Promise<CalEvent[]>; create(e): Promise<string> };
  tray?: { setTimer(label, start | null): void };
  widget?: { publish(snapshot): Promise<void> };
}
```
Web: none. Tauri/Mac: `mail` and `calendar` via `osascript` (JXA), `tray`. Android: `widget`, system calendar provider.
