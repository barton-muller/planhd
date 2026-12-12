<p align="center"><img src="docs/img/hero.png" alt="PlanHD: tasks, time and inbox in one calm day, with your data in a git repo of your choice" width="100%"></p>

# PlanHD

<p>
<a href="https://github.com/barton-muller/planhd/actions/workflows/deploy.yml"><img alt="Deploy" src="https://github.com/barton-muller/planhd/actions/workflows/deploy.yml/badge.svg"></a>
<a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-blue"></a>
<img alt="Local first, no server" src="https://img.shields.io/badge/data-your%20git%20repo-orange">
<img alt="Built with Claude" src="https://img.shields.io/badge/built%20with-Claude-blueviolet">
<a href="docs/USAGE.md"><img alt="AI tokens used" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fbarton-muller%2Fplanhd%2Fmain%2Fdocs%2Fbadges%2Ftokens.json"></a>
<a href="docs/USAGE.md#estimated-energy"><img alt="Estimated energy" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fbarton-muller%2Fplanhd%2Fmain%2Fdocs%2Fbadges%2Fenergy.json"></a>
</p>

Your tasks, your time and your inbox, **stored in a git repo of your choice**: private, versioned, on every device, and editable by you or an AI agent. No account and no server.

**[Open the app](https://barton-muller.github.io/planhd/)** &nbsp;·&nbsp; [Install it](#install) &nbsp;·&nbsp; [Your data](#your-data-lives-in-your-own-git-repo) &nbsp;·&nbsp; [Coming next](#coming-next) &nbsp;·&nbsp; [For developers](#for-developers)

<p align="center">
<img src="docs/img/panel-tasks.png" width="32%" alt="Your to-do list, by priority">
<img src="docs/img/panel-day.png" width="32%" alt="Plan the day, then see how it went">
<img src="docs/img/panel-inbox.png" width="32%" alt="Turn your inbox into tasks">
</p>
<p align="center">
<img src="docs/img/panel-stats.png" width="32%" alt="See where the time went">
<img src="docs/img/panel-sync.png" width="32%" alt="Your data in your own git repo">
<img src="docs/img/panel-dark.png" width="32%" alt="Light or dark">
</p>

## Install

It is a web app: open it and install it from the browser. It then opens like any other app and works offline.

- **Android:** Chrome menu, *Install app*. A sideloadable APK and a macOS app are also built by CI: [Android and macOS apps](docs/APPS.md).
- **iPhone or iPad:** Safari, *Share*, *Add to Home Screen*.
- **Computer:** any current browser. A wide window shows inbox, tasks and day side by side.

Try it first with sample data: add `?demo` to the address. Demo data is never saved or synced.

## Your data lives in your own git repo

Data is saved on your device and, optionally, to a **private repo you choose** on GitHub, GitLab or Codeberg (folder `planhd/`) through [git-as-backend](https://github.com/barton-muller/git-as-backend). Sign in and tap a repo, press **New** for a private `app-data` repo shared with your other apps, or use an access token. Edits from two devices merge record by record, newest wins. Every change is a commit, so history and backup come with it.

On first sync the app adds an `AGENTS.md` and a safe editing script to the folder, so you can tell an agent "move the figures task to Friday and plan two hours for it" and it edits the data correctly. *Settings, Copy for AI* gives it the brief.

Keep that repo private: it holds your tasks. Mail itself is never saved there, only the title of a task you made from it. See [privacy](public/privacy.html) and [setup](docs/SETUP.md).

## Features

<p align="center"><img src="docs/img/wide.png" width="100%" alt="Laptop layout: inbox, tasks and day side by side"></p>

- **Tasks:** priority flags, deadlines, subtasks, coloured projects, estimates, "do today".
- **Day:** the whole 24 hours with your calendar, your plan and your tracked time in three columns. Pinch to zoom, press and hold to drag, resize blocks, continue an earlier entry. Google Calendar events can be moved too, and plans mirrored to a calendar.
- **Quick add:** one box at the bottom for everything. Type, set priority, date, project and time on the line below, then **+** for a task or **play** to track it.
- **Timer:** one at a time. Pick a task, a recent activity or type anything.
- **Inbox:** Gmail (read, reply, compose, archive, delete to Trash) and review requests and assigned issues from several GitHub, GitLab and Codeberg or Forgejo accounts, with swipe actions on a phone.
- **Stats:** hours per day stacked by project for any date range, plus a project table.
- **Look:** [Flexoki](https://stephango.com/flexoki) colours, light and dark by system setting.
- **Repeating tasks** (every N days, weeks, months or years, set on a calendar), **undo and redo** in the header, and your settings follow you between devices.
- **Offline first**, with export and import as a file, and your tracked time as a CSV.

## Coming next

- A Mac menu-bar timer, and Mail.app and Calendar.app access for work and IMAP accounts. (The Mac app already has a global shortcut to the quick-add box.)
- Android widget polish: your tasks by priority with a play button each, the running timer and quick add are built into the Android app and being tried out.
- Suggested time entries from computer and phone usage, accepted by you, never automatic.
- GitLab issues and merge requests in the inbox.
- Distribution on IzzyOnDroid and F-Droid, with a bundled (offline) build of the app for them. The apps load the live site for now, which is handy while testing.
- A short first-run walkthrough.

The full list is in [TODO.md](TODO.md).

## About this project

PlanHD is one person's planner, built to replace a pile of apps; TickTick and Toggl Track each cover a slice of what it does together. Most of the code was written by Claude, an AI assistant, from the author's instructions. The badges above are generated from a log of that work: [AI usage](docs/USAGE.md) lists the tokens and estimates the energy behind them, with the assumptions spelled out. The data model and sync have automated tests; the interface is checked by hand, so expect rough edges and keep a backup (*Settings, Backup*). Issues and pull requests are welcome.

## For developers

Vite, React 19 and TypeScript, no UI library, a static site on GitHub Pages. State lives in IndexedDB. Sync is the shared host layer of [git-as-backend](https://github.com/barton-muller/git-as-backend). The Android and Mac apps are a [Tauri 2](https://tauri.app) shell around the same site.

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
| `src-tauri/` | Android and macOS shell, built by `.github/workflows/app.yml` |
| `data-template/` | Starter files written once into the data folder for AI agents |
| `scripts/` | Tests, icon and screenshot generators, usage log |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [decisions](docs/DECISIONS.md), [setup](docs/SETUP.md), [apps](docs/APPS.md), [design](docs/DESIGN.md), [AI usage](docs/USAGE.md) |

Fork it, turn on Pages (*Settings, Pages, Source: GitHub Actions*) and every push to `main` publishes your copy. Your own Google client ID and GitHub App are set through repository variables, see [setup](docs/SETUP.md).

## Credits

[Flexoki](https://stephango.com/flexoki) colours, [git-as-backend](https://github.com/barton-muller/git-as-backend) for sync, Google Identity Services for sign-in, [Tauri](https://tauri.app) for the apps.

## Licence

[MIT](LICENSE), for the code and the mascot artwork alike: use it, change it, ship it, no strings beyond keeping the notice. There are no ads, no tracking and no plans to charge for it. What it builds on is listed in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) (also in the apps and at `/licenses.txt`).
