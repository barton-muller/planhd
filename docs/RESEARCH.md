# Research notes

Done 10 Dec 2026. Web search results are summaries; items marked **unverified** need checking before depending on them.

## Visual and feature inspiration
- **TickTick** ([features](https://ticktick.com/features), App Store listing, screenshots supplied by the user): list with detail pane, priority as a coloured checkbox ring, calendar with tasks and events, Kanban, Timeline, Eisenhower matrix, widgets that show and quick-add. Calendar grid and timeline views are reported as Premium; sources conflict. User verdict: feature-heavy; most of it unwanted.
- **Toggl Track** ([features](https://toggl.com/track/features/), screenshots): persistent timer bar (description, project, tags, big start button), calendar where entries are dragged and resized, Summary report (total, average per day, bar per day, donut, project breakdown table). Project colour is the visual identity. User verdict: copy the timer bar, the calendar and the summary report; skip the rest.
- Kept from screenshots: coloured priority ring, grouped list, bottom timer bar, per-day stacked bar plus project table.

## Open source landscape
- **Super Productivity**: closest app (tasks, subtasks, planner, time tracking, GitHub/GitLab/Jira issues; desktop and Android; sync via Dropbox/WebDAV/files). Angular, large. Licence reported inconsistently (MIT vs AGPL): **unverified**. Not forked: swapping the sync layer and adding mail costs more than composing parts. Borrow ideas.
- **Vikunja** (Go server), **Kimai** (PHP server, billing): need a server. **ActivityWatch**: automatic desktop activity tracker, local, MPL-2.0; possible input for suggested entries.
- Building blocks considered: FullCalendar (MIT core), dnd-kit, Dexie, ical.js, Observable Plot. None used yet: the planner and chart are small custom components.
- Sources: [Super Productivity comparison](https://super-productivity.com/compare/best-open-source-task-managers/), [DEV comparison](https://dev.to/johannesjo/open-source-productivity-apps-in-2025-a-careful-comparison-4l8e). Several are vendor-written.

## Shells and widgets
- A webview shell cannot render home-screen widgets from web code. Widgets need Kotlin (Android) or Swift/WidgetKit (Apple) reading shared storage.
- Capacitor widget plugins exist for data sharing: [capacitor-widget-bridge](https://www.pkgstats.com/pkg:capacitor-widget-bridge), [Capgo WidgetKit](https://capgo.app/docs/plugins/widget-kit/getting-started/). Versions and Capacitor compatibility **unverified**.
- Tauri 2 supports macOS, Android and iOS ([RC notes](https://v2.tauri.app/blog/tauri-2-0-0-release-candidate/)); mobile is younger than Capacitor. No evidence found for widget support in Tauri. Tauri's shell plugin can run `osascript` from JavaScript with a permission scope (from general knowledge, **unverified** for the current version).
- Apple Developer Program fee and whether a free Apple ID can sign a macOS app with an app group: **unverified**.

## GitHub as the backend
- From the pages-storage guide: files up to about 1 MB via read/write, one request per file, 5,000 requests per hour per user (conditional reads free), every save is a commit, reads may lag a few seconds, tokens last 8 hours and are renewed.
- GitHub Pages sites are public even from private repos on free plans: data must not live in the Pages repo. Contents API updates need the current blob SHA; a stale SHA returns 409.

## Mail and calendar access
- **Gmail and Google Calendar:** Google Identity Services token flow works from a browser; access tokens last about an hour. Apps left in Testing mode may need reconnecting about weekly (**unverified** for this scope set).
- **Outlook (work):** Microsoft Graph from a browser needs an Entra app registration and often admin consent in institutional tenants: likely blocked. Hence the Mac Mail.app/Calendar.app route.
- **IMAP** cannot be spoken from a browser; Mail.app on the Mac handles it.
- **osascript:** Mail.app exposes sender, subject, date, read status, message id and can reply and move; Calendar.app can read events by range and create events. Calendar scripting is slow on big calendars; a locally compiled Swift EventKit helper is the fallback. macOS asks for Automation permission once per target app; a self-signed certificate keeps the permission across rebuilds. "New Outlook for Mac" has no scripting interface. All from general knowledge, **unverified** on the user's machine.
- **Screen Time:** no public API; undocumented local database needs Full Disk Access. Not planned.
