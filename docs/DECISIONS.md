# Decisions

Running log of choices and why. Change an entry when a decision changes.

## Product
- **One daily loop:** triage the inbox into to-dos, flag today's, put them on a calendar, track against them, review. TickTick (tasks) and Toggl Track (time) cover slices of this; PlanHD is one app for the loop and does not bridge to them. A one-off CSV import is acceptable, live translators are not.
- **Plain UI, effort in planning and tracking.** Grouped list by priority; within a group manual order (set by dragging) comes first, then due date, then when the task was made (oldest first), then title. No boards or matrices. Filter pills: date (all, today, overdue, next 7 days, no date) plus priority and project, remembered on the device. Subtasks go one level deep; dragging shows where a task will land and says why when it cannot go there. Analytics are a date range, one chart and a project table.
- **One timer at a time.** Entries need not link to a to-do.
- **Planned and tracked share one grammar:** outline is planned, fill is tracked, hatch is a fixed calendar event; three columns (Calendar, Plan, Tracked) so nothing overlaps.
- **Layout:** icons, not words. Phone: bottom bar (inbox, tasks, day, stats) with the timer docked above and settings in the header. Laptop: three zones side by side, Inbox | Tasks | Day, so the flow reads left to right; a slim rail holds Workspace, Stats and Settings, the timer is in the top bar. A task's calendar-plus icon arms it and drops it onto the day.
- **Day view:** whole 24 hours always (zoom stops where the day fits the screen), working hours shaded and the day opens at their start. Header (date, totals, to-plan tray) stays pinned. Pinch or ctrl-wheel zooms. Blocks drag and resize; on touch a block lifts after a short press and hold so scrolling still works. Details open in a sheet. A project given to a calendar event also applies to later events with the same title (stored in PlanHD as `evmeta`, not in Google). A calendar entry can be copied into the plan (task plus planned block, marked `local` so it is never mirrored back) or into tracked time, since many entries are real hours to plan.
- **Inbox:** the list shows sender and subject only. Actions are optimistic: the row disappears at once and returns with an error if Gmail refuses. Phone rows swipe (right and hold = read, left = delete, archive, remind tomorrow); laptop rows show the same as icons. Opening a message is a full screen with reply below; compose uses the same screen. All mail actions use the single scope `gmail.modify`, so permanent delete is impossible; delete means Trash.
- **Inbox sources:** review requests and assigned issues and pull requests (merge requests on GitLab) are pooled from every git account in Settings, Inbox sources: GitHub, GitLab, Codeberg and Forgejo or Gitea. The list is laid out like the sync sign-in (a + above, then each account with its host's mark, its name and a cross; the + opens the same sign-in buttons plus a token form, and several tokens can be added). The sync account is listed automatically and its cross only hides it. Extra sign-ins are separate from the sync one (`src/inbox.ts`, one sign-in object per account); tokens are checked against the host first. Kept on the device, not synced. Self-hosted servers need their address in the CSP `connect-src`.
- **Mail privacy:** bodies are fetched on open and kept in component state only. Only items that become tasks leave the device as content (the task title). Gmail is the source of truth for mail you read, archive or delete, so those leave no record. Snoozed or converted mail and GitHub decisions keep a record of id and decision only (no sender or subject), pruned after 90 days. The header cache in IndexedDB holds only what is in the inbox now and is cleared on sign-out.
- **Look:** Flexoki on a warm paper ground, 600 accents on light and 400 on dark, system theme (no manual switch). Project colour is the visual identity (tinted chips, timer bar, plan blocks, solid tracked blocks). Priority groups are flags whose pole runs down the group. Accent follows the team (mouse blue, fox orange), switched by tapping the mascot in Settings; deliberately unlabelled.
- **Mascot and name:** PlanHD, plan high definition and PhD. A mortarboard that is a face; the same face appears on the tick, calendar, inbox, chart and settings icons and in empty states. Mouse (blue, outline) is the default, fox (orange, solid) is the alternative. See [design](DESIGN.md).
- **Undo instead of confirmation:** header buttons undo and redo what you changed (per-record patches, so other devices' changes are never touched); nothing asks "are you sure". There is no toast.
- **Date and repeat in one sheet:** a month calendar (today ringed) with quick chips, and "Repeat every N days, weeks, months or years" as two scroll wheels. No weekday picker: the calendar sets the day, and repeating counts from it. Older data with a word (`week`) is read as every 1 of that unit.
- **Settings that follow you** (team, working hours, calendars) are synced as one record; filters and anything tied to a device stay local.
- **Tips, not a tour (yet):** dismissible tips at the top of Inbox, Tasks and Day, a one-time swipe hint, "Show tips again" in Settings.
- **AI-friendly data folder:** on first sync the app writes `AGENTS.md`, `CLAUDE.md` and `scripts/data.py` into `planhd/` if missing (never overwritten). `data.py` edits safely (bumps `updatedAt`, tombstones, validation) and writes the same canonical JSON as the app. "Copy for AI" gives an agent a brief.
- **Calendar write-back** is a one-way mirror of timeboxes, tagged with a PlanHD id, off by default. Moving or resizing a calendar event writes back to it.
- **Auto-tracking from screen time:** wanted, maybe too ambitious. No public Apple API and a PWA cannot reach it. Suggestions only, accepted by the user (ActivityWatch on Mac, `UsageStatsManager` on Android). Later.

## Platforms
- **PWA first** on GitHub Pages; the full UI is proven there before any shell.
- **Shells:** Tauri 2 for Android and macOS, one toolchain. The apps carry the web build and are released by the starter's pipeline ([apps](APPS.md)). Widgets and the menu-bar timer are native code reading a small snapshot the app writes.
- **Mac bridge (planned):** Mail.app and Calendar.app through `osascript`, so work Exchange and IMAP accounts work without registering an app with an institution's Microsoft tenant. Needs "classic" Mail.app (new Outlook for Mac has no scripting). No Apple developer fee, so no Notification Center widget.
- **Android widget (built, untested on device):** Kotlin `RemoteViews`: Today list with a play button per row, running timer on top, quick-add box. It talks to the page over an origin-restricted web message channel and queues its own actions for the app to replay with their timestamps. Sideloading is free.
- **Shell boundary:** platform code sits behind one small TypeScript interface (mail, calendar, tray, widget snapshot); the web build implements none of it and has no per-shell UI fork.
- **Rejected:** Electron (size), Flutter and React Native (rewrite the UI), two native apps, a localhost helper (Safari blocks https pages calling `http://127.0.0.1`).

## Data and sync
- **Public app, private data.** The app repo is public for Pages; data lives in a private repo you choose, folder `planhd/`.
- **Storage:** git-as-backend. GitHub sign-in through its relay and GitHub App, or a fine-grained token. Facts that shaped the design: files up to about 1 MB per read or write, one request per file, 5,000 requests per hour, every save is a commit, a stale blob SHA returns 409, Pages sites are public even from private repos so data must never live in the Pages repo.
- **Files:** `data.json` (projects, tasks, timeboxes, triage, event metadata, running timer) and `time/YYYY-MM.json`.
- **Merge:** per record, newest `updatedAt` wins, ties by content, deletes are tombstones, never hard-delete. The running timer is one record merged the same way.
- **No per-second writes:** the timer stores a start timestamp; one write on start and on stop.
- **Untrusted input:** repo and import data are repaired on read, not dropped (dropping would delete it from the repo on the next sync). Invalid JSON stops the sync and names the file.
- **Email without a server:** fetch on open, no polling, no push.
- **Security:** strict CSP meta tag, tokens in browser storage, data rendered as text, https-only links ([architecture](ARCHITECTURE.md#security)). Open risk: one origin shared with other apps on `github.io`; a custom domain would fix it.
- **Google:** Identity Services token flow from the browser; in the Android app AppAuth (system browser, PKCE) so there is no Play services dependency and F-Droid or IzzyOnDroid distribution stays possible; apps in Testing mode expire sign-in about weekly. Blocked inside embedded WebViews.

## Integrations, order of work
1. GitHub review requests and assigned items: done.
2. Gmail and Google Calendar from the browser: done.
3. Mac bridge for Outlook (work) and IMAP.
4. GitLab: deferred until the host and its CORS and token policy are known.

## App starter (December 2026)
- **Built on md3-git-app-starter:** one layout and one set of sync, appearance and test conventions across apps. Data model, files in the repo and storage keys did not change, so an existing install keeps its data.
- **Kept from PlanHD:** its sync loop, store, Google and GitHub code, mascot, face icons, Flexoki colours, Android widget and timer notification.
- **Apps bundle the web files** (changed from loading the live site), so they follow the other apps and work offline from the start. The cost: a new origin, so on-device data that was never synced stays behind, and web changes reach the apps only with a release.
- **Working hours are whole hours** and use `<input type="time">`, so the system picker opens on the phone. Minutes are dropped; a To of 00:00 means 24:00.

### Lessons from the move (for the next app)
- **Layout class names:** the starter and mtrl own short names such as `.wide`. A clash made the date button 126 px wide. PlanHD's layout classes are `.l-wide` and `.l-narrow`.
- **Lazy views:** React Suspense holds a fallback for 300 ms, so the first Settings open took 380 ms. Settings is preloaded when the browser is idle instead.
- **Bottom padding:** the scroll area pads under the last row by the height of the composer plus a gap (76 px). A larger value shows as blank space under the day grid.
- **`src-tauri/gen`:** the Android project is committed, so the root `.gitignore` must not exclude `gen`; only `gen/schemas`, generated assets, keystores and `keystore.properties` are ignored.
- **Gradle needs Java 17:** in a plain shell it picked Java 8. Source `~/.nix-profile/etc/profile.d/hm-session-vars.sh` first.
- **Starter checks that cry wolf:** `check:starter` prints "edited locally" with an empty list when the download fails; rerun it. A release run can lose a platform job (no macOS runner); `gh run rerun --failed` fixes it.
- **Origins differ in the bundled apps:** `http://tauri.localhost` (Android) and `tauri://localhost` (Mac). Each stores its own data, so press Sync in the old app first. The Android bridge and the sign-in relay must allow these origins.

## Open questions
- Will an institution mandate new Outlook, which has no scripting interface?
- Can a free Apple ID sign a macOS app with an app group (for a real widget)? Unverified.
