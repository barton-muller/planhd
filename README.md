<p align="center"><img src="docs/img/hero.png" alt="PlanHD: plan, high definition. Tasks, time and inbox in one calm day." width="100%"></p>

# PlanHD

Plan, high definition. Also PhD. One app for the daily loop of a busy researcher: **triage the inbox into tasks, put them on the day, track the time you actually spend, and see where it went.** Tasks, calendar, timer and inbox sit side by side instead of in four apps.

**[Open the app](https://barton-muller.github.io/planhd/)** &nbsp;·&nbsp; [Install it](#install) &nbsp;·&nbsp; [Your data](#your-data-lives-in-your-own-git-repo) &nbsp;·&nbsp; [Coming next](#coming-next) &nbsp;·&nbsp; [For developers](#for-developers)

Free and open source. Apps like TickTick and Toggl Track each cover a slice of this; PlanHD puts the slices in one loop and keeps your data in a repo you own.

<p align="center">
<img src="docs/img/panel-tasks.png" width="24%" alt="Tasks grouped by priority flags">
<img src="docs/img/panel-day.png" width="24%" alt="Day view: calendar, plan and tracked time in three columns">
<img src="docs/img/panel-inbox.png" width="24%" alt="Inbox triage with swipe actions">
<img src="docs/img/panel-stats.png" width="24%" alt="Hours per day and per project">
</p>

## What is new

- **Planned and tracked, side by side.** The day view has three columns: your calendar, what you planned, what you tracked. Outline means planned, solid means tracked, hatched means a fixed calendar event. Nothing overlaps, so a glance shows how the day went against the plan. Drag, resize, copy a plan into tracked time, or continue an earlier entry.
- **Inbox to task in one swipe.** Gmail and GitHub review requests and assigned issues arrive in one inbox. Swipe right and hold to mark read; swipe left to delete, archive or remind tomorrow; tap to read and reply. Message text is fetched when you open it and never stored.
- **One timer, one tap.** Pick a task, a recent activity or type anything. One timer at a time, so the numbers add up.
- **Your data, your repo, no server.** Everything lives on your device and syncs to a private git repo you own. Every change is a commit, every device converges, and an AI agent such as Claude Code can edit your plan from the repo with the rules already written.
- **Two teams, one palette.** [Flexoki](https://stephango.com/flexoki) colours in light and dark. Pick **team mouse** (blue) or **team fox** (orange) in Settings and the whole app takes that accent. The mortarboard mascot is also the face on the tick, the calendar and the other icons.

<p align="center">
<img src="docs/img/wide.png" width="100%" alt="Laptop workspace: inbox, tasks and day side by side">
</p>
<p align="center">
<img src="docs/img/panel-fox.png" width="24%" alt="Team fox accent">
<img src="docs/img/panel-dark.png" width="24%" alt="Dark mode">
<img src="docs/img/panel-settings.png" width="24%" alt="Settings with the team choice">
</p>

## Install

It is a web app: open it and install it from the browser. It then opens like any other app and works offline.

- **Android:** Chrome menu, *Install app*. A sideloadable APK and a macOS app are also built by CI: [Android and macOS apps](docs/APPS.md).
- **iPhone or iPad:** Safari, *Share*, *Add to Home Screen*.
- **Computer:** any current browser; the laptop layout shows inbox, tasks and day at once.

Try it without signing in: add `?demo` to the address (`/#/tasks?demo`). Demo data is never saved or synced.

## Your data lives in your own git repo

No account, no server. Data is saved in the browser and, optionally, to a **private GitHub repo you choose** (folder `planhd/`) through [pages-storage](https://github.com/barton-muller/pages-storage). Sign in with GitHub, tap the repo, done; or paste a fine-grained token. A second device signs in and sees the same data. Two devices editing at once merge record by record, the newest edit wins.

On first sync the app adds an `AGENTS.md` and a safe editing script to the data folder, so you can tell an agent "move the figures task to Friday and plan two hours for it" and it edits the data correctly. *Settings, Copy for AI* gives it the brief.

Keep that repo private: it holds your tasks and, for triaged mail, the sender and subject. Message text is never saved. Details: [privacy](public/privacy.html), [setup](docs/SETUP.md).

## Features

- **Tasks.** Priority flags, deadlines, subtasks, projects with colours, estimates, "do today", completed list.
- **Day.** Whole 24 hours, pinch to zoom, press-and-hold then drag on touch, working hours shaded, totals in a pinned header. Google Calendar events can be moved and resized, and timeboxes can be mirrored to a calendar.
- **Timer.** Docked bar on the phone, top bar on the laptop. Search tasks by title, project or priority.
- **Inbox.** Gmail (read, reply, compose, archive, delete to Trash, mark read) and GitHub review requests and assigned issues and pull requests.
- **Stats.** Hours per day stacked by project for any date range, and a project table.
- **Offline first.** Everything works without a connection and syncs when back.
- **Backup.** Export and import as a file.

## Coming next

- Mac app with a menu-bar timer, and Mail.app and Calendar.app access through the Mac for work and IMAP accounts.
- Android home-screen widgets: today's list and the running timer.
- Google sign-in that works inside the Android and Mac apps (embedded browsers are blocked by Google today; the web app is fine).
- Suggested time entries from computer and phone usage, accepted by you, never automatic.
- GitLab issues and merge requests in the inbox.
- A short first-run walkthrough.

## About this project

PlanHD is one researcher's planner, built to replace a pile of apps. Most of the code was written by Claude, an AI assistant, from the author's instructions, and the cost of doing so is logged in [AI usage](docs/USAGE.md). The data model and sync have automated tests; the interface is checked by hand, so expect rough edges and keep a backup (*Settings, Backup*). Issues and pull requests are welcome.

## For developers

Vite, React 19 and TypeScript, no UI library, a static site on GitHub Pages. State lives in IndexedDB. Sync is the shared host layer of [pages-storage](https://github.com/barton-muller/pages-storage). The Android and Mac apps are a [Tauri 2](https://tauri.app) shell around the same site.

```
npm install
npm run dev        # http://localhost:5173/#/tasks  (add ?demo for sample data)
npm test           # merge, validation, files, stats, timer, and a two-device sync over a memory store
npm run build
```

| Path | What it holds |
|---|---|
| `src/model.ts` | Data model, merge, validation, files, stats, timer. No imports, so plain node can test it |
| `src/syncCore.ts`, `src/sync.ts`, `src/store.tsx` | Merge-and-commit loop, store set-up, app state and autosync |
| `src/google.ts`, `src/github.ts`, `src/auth.ts` | Calendar and Gmail, GitHub inbox, GitHub sign-in |
| `src/views/` | Tasks, Plan (day), Triage, MailView, Stats, Settings, TimerBar |
| `src/brand.ts`, `src/brand/mascot.tsx`, `src/icons.tsx` | Name, mascot and the face icons |
| `src-tauri/` | Android and macOS shell; built by `.github/workflows/app.yml` |
| `data-template/` | Starter files written once into the data folder for AI agents |
| `scripts/` | Tests, icon and screenshot generators, usage log |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [decisions](docs/DECISIONS.md), [setup](docs/SETUP.md), [apps](docs/APPS.md), [design](docs/DESIGN.md), [AI usage](docs/USAGE.md) |

Fork it, turn on Pages (*Settings, Pages, Source: GitHub Actions*) and every push to `main` publishes your copy. Your own Google client ID and GitHub App are set through repository variables, see [setup](docs/SETUP.md).

## Credits

[Flexoki](https://stephango.com/flexoki) colours. [pages-storage](https://github.com/barton-muller/pages-storage) for sync. Google Identity Services for sign-in, [Tauri](https://tauri.app) for the apps.

## Licence

[MIT](LICENSE).
