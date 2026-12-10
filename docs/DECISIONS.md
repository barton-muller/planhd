# Decisions

Running log. Newest decision wins; change an entry when a decision changes.

## Product
- **One daily loop:** triage inbox into to-dos, flag today's, timebox on a calendar, track against them, review. Replaces TickTick and Toggl Track, not a bridge to them. A one-off CSV import of history is acceptable; no live translators.
- **UI stays plain.** Grouped list sorted by priority then date, no boards, matrices or fancy layouts. Effort goes into calendar planning and tracking. Analytics: date range plus one chart.
- **One timer at a time.** Entries need not link to a to-do.
- **Planned vs tracked** share one grammar: outline = planned, fill = tracked, hatch = fixed calendar event. Three columns side by side (Calendar, Plan, Tracked) so nothing overlaps.
- **Layout:** icons, not words. Phone: bottom icon bar (inbox, tasks, day, stats, settings) with the timer docked above it. Laptop: a full-screen workspace with three zones side by side, Inbox | Tasks | Day (calendar, plan, tracked), so the flow reads left to right; a slim icon sidebar holds Workspace, Stats and Settings. The timer lives in the top bar. A task's calendar-plus icon arms it and drops it onto the day (switching to the Day tab on a phone). Project colour is chosen by tapping its swatch and picking from a grid.
- **Calendar events are interactive:** drag to move, pull the bottom edge to resize, or edit times in the detail card (written back to Google Calendar). A project can be assigned to an event; that mapping is stored in planhd (`evmeta`), not in Google, and the event can be tracked in one tap.
- **Sync setup follows find-your-self:** sign in, pick a repo from the list (or add one), see a status line. No repo is hard-coded or picked for you.
- **AI-friendly data folder:** on first sync the app writes `planhd/AGENTS.md`, `planhd/CLAUDE.md` and `planhd/scripts/data.py` into the data repo if they are missing (never overwritten). "Copy for AI" gives an agent a brief that points at them. `data.py` edits the data safely (bumps `updatedAt`, tombstones, validation) and writes the same canonical JSON as the app.
- **Mail screen:** opening a message is a full screen (header with subject, sender, date and the triage actions; text body with blank runs squashed and quoted threads folded; a large reply area below, like an email app). Compose uses the same screen. Projects are shown with a coloured folder icon.
- **Day view:** the header (date, totals, to-plan tray, selected item) stays pinned while the calendar scrolls. Pinch with two fingers (or ctrl + wheel) to change the hour height; the setting is remembered. The calendar always shows the whole 24 hours (zooming out stops where the day fits the screen), so nothing can be hidden or dragged out of sight. Settings has working hours (default 06:00 to 22:00): the hours outside are shaded and the day opens at the start of them.
- **Inbox actions are optimistic.** An item disappears at once and the Gmail call runs in the background; if it fails the item returns with an error. On a phone, rows swipe: right and hold marks as read (the colour fills when it is armed; letting go early cancels), left reveals full-height colour blocks (delete, archive, remind tomorrow). Travel is limited to what each action needs. On a laptop the same actions are icons on the row.
- **Moving blocks on touch needs a press and hold** (about a third of a second, the block lifts), then drag; a quick swipe over a block just scrolls. Hold and release without moving, or tap, opens the edit sheet. With a mouse a block drags at once. While one block is dragged the others keep their place, so dragging past other blocks does not reshuffle them.
- **Day view details live in a sheet** (so the calendar keeps the screen): tap a plan item, tracked block or event to edit times, project, copy it into tracked time, or track it now. Plan items, tracked blocks and events can all be dragged and resized. A project given to a calendar event also applies to future events with the same title. The column icons stay pinned under the date row.
- **Timer bar is a task picker:** focusing it lists open tasks; typing filters by title, project name or priority word ("high", "p3"); tap one to track it, or press play to track the typed text.
- **Look (in progress):** flat and generic on purpose, made distinctive by colour: project colours are prominent (tinted project chips on tasks, a tinted running-timer bar, tinted plan blocks, solid tracked blocks), on a warm paper ground. Text is larger (base 16.5px). Each priority group is a flag whose pole runs down the whole group. A new palette and logo are being designed; everything reads from CSS variables so swapping is one file.
- **Tips, not a tour (yet):** short dismissible tips at the top of Inbox, Tasks and Day, a one-time nudge on the first inbox row to show it swipes, and "Show tips again" in Settings. A full walkthrough is for later.
- **Sync retries** a momentary GitHub 5xx or network drop twice before showing an error.
- **Colours:** Flexoki, 600 accents on light, 400 on dark, follows the system theme (no manual switch).
- **Triage is a classifier first, with light mail actions.** The list shows sender and subject only. Opening a message fetches it in full (plain text, HTML reduced to text) for display; nothing is stored, synced or logged. Triage records keep sender, subject, id and the decision. Actions: archive, delete (move to Trash, recoverable), reply and compose short plain-text emails. All through the single Gmail scope `gmail.modify`; the broader full-mailbox scope is not used, so permanent delete is not possible from the app.
- **Auto-tracking from Screen Time:** wanted, maybe too ambitious. Apple has no public API and a PWA cannot reach it. Plan: suggestions only (ActivityWatch on Mac, `UsageStatsManager` on Android), accepted by the user. Phase 3.

## Platforms
- **PWA first** on GitHub Pages (static, public repo `planhd`). Prototype and test the full UI there before any shell.
- **Mac:** Tauri 2 shell: menu-bar timer, global quick-add, and a bridge to Mail.app and Calendar.app through `osascript`. Chosen because it uses the accounts already in macOS (Gmail, personal IMAP at mullerwager.eu, Google Calendar, work Exchange/Outlook), so planhd never registers an app with IT's Microsoft tenant. A real Notification Center widget is dropped: no Apple Developer fee (about 100 EUR/yr) for a single-user app. Revisit only if a free Apple ID can sign an app group (unverified).
- **Android:** try Tauri 2 first (needed for Mac anyway, one toolchain), then Capacitor as the comparison. Widgets are Kotlin either way (Today list, running timer, quick-add) reading a JSON snapshot the app writes. Sideloading is free.
- **Shell boundary:** all platform code sits behind one small TypeScript interface (mail, calendar, tray, widget snapshot). Web implements none of it. No UI fork per shell.
- **Rejected:** Electron (150 to 250 MB, no need), Flutter and React Native (rewrite the PWA UI), native Swift plus Kotlin (two full apps), a Python localhost helper (Safari blocks https pages calling `http://127.0.0.1`).

## Data and sync
- **Public app, private data.** App repo is public (needed for Pages). Data lives in the private `blm-app-data`, folder `planhd/`, as for find-your-self (`AGENTS.md` conventions).
- **Storage:** pages-storage (own library): GitHub sign-in through the existing relay, or a fine-grained token. Same GitHub App and relay as find-your-self.
- **Files:** `planhd/data.json` (projects, tasks, timeboxes, triage, running timer) and `planhd/time/YYYY-MM.json` (entries). Month sharding keeps files far below the 1 MB read limit.
- **Merge:** per record, newest `updatedAt` (epoch ms) wins; deletes are tombstones; never hard-delete. Same rule as find-your-self `plan.json`. The running timer is one record merged by the same rule.
- **No per-second writes.** The timer stores a start timestamp; one write on start and one on stop. Widgets and menu bar derive elapsed time from the timestamp.
- **Email without a server:** fetch on open (morning and afternoon ritual). No background polling, no push.
- **Calendar write-back:** one-way mirror of timeboxes, tagged with a planhd id. Edits made in calendar apps do not flow back (avoids duplicates and deletions). Off by default.
- **Security:** strict CSP meta tag (GitHub Pages cannot set headers), scripts only from the site and Google's sign-in script, connections only to GitHub, the relay, and Google APIs. Repo data rendered as text only. Open risk: `barton-muller.github.io` is one origin shared with find-your-self and the pages-storage demo; an XSS in any of them reaches planhd's tokens. A custom domain would fix it; accepted for now.

## Integrations, order of work
1. GitHub (PRs, review requests, assigned issues): built, needs a token that can read those repos.
2. Gmail and Google Calendar from the browser: built, untested against a real client ID.
3. Mac bridge via osascript for Outlook (work), IMAP and everything else.
4. GitLab: deferred. Host unknown (gitlab.com or institutional). Check CORS and token policy when known.

## Open questions
- Is the personal IMAP at mullerwager.eu added to Mail.app on the Mac? (Needed for the bridge.)
- Which TickTick and Toggl features are actually used? Send exports so the data model covers them (recurrence, tags, estimates, goals, Pomodoro?).
- Will IT mandate "New Outlook" instead of Mail.app? It has no scripting interface.
