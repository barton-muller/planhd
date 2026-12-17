<p align="center"><img src="docs/img/wide.png" alt="PlanHD: tasks, time and inbox in one calm day, with your data in a git repo of your choice" width="100%"></p>

# PlanHD

<p>
<a href="https://github.com/barton-muller/planhd/actions/workflows/deploy.yml"><img alt="Deploy" src="https://github.com/barton-muller/planhd/actions/workflows/deploy.yml/badge.svg"></a>
<a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-blue"></a>
<img alt="Data in your git repo" src="https://img.shields.io/badge/data-your%20git%20repo-orange">
<img alt="Built with Claude" src="https://img.shields.io/badge/built%20with-Claude-blueviolet">
<img alt="AI tokens used" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fbarton-muller%2Fplanhd%2Fmain%2F.usage-badge%2Ftokens.json">
<img alt="Estimated energy" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fbarton-muller%2Fplanhd%2Fmain%2F.usage-badge%2Fenergy.json">
</p>

PlanHD keeps your tasks, your time and your inbox in one place, for planning a day and seeing how it went. The data lives in a git repo you choose: there is no account and no server.

**[Open the app](https://barton-muller.github.io/planhd/)** &nbsp;·&nbsp; [Install it](#install) &nbsp;·&nbsp; [Your data](#your-data) &nbsp;·&nbsp; [Features](#features) &nbsp;·&nbsp; [For developers](#for-developers)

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

- **Phone or computer:** open the link above and use the browser's *Install app* (Safari: *Share*, *Add to Home Screen*). It works offline.
- **Android app:** download the APK from [Releases](https://github.com/barton-muller/planhd/releases/latest), or follow the repo in Obtainium.
- **Mac app** (Apple silicon): download the DMG from Releases. First open: `xattr -dr com.apple.quarantine /Applications/PlanHD.app`, or right-click, Open. More on [the apps](docs/APPS.md).

Try it first with sample data: add `?demo` to the address. Demo data is never saved or synced.

## Your data

Data is saved on your device and, if you want, to a private git repo of your choice on GitHub, GitLab or Codeberg (folder `planhd/`), through [git-as-backend](https://github.com/barton-muller/git-as-backend). Sign in and pick a repo, or use an access token. Edits from two devices merge record by record, newest wins. Every change is a commit, so history and backup come with it.

On first sync the app adds an `AGENTS.md` and a safe editing script to the folder, so you can tell an agent "move the figures task to Friday and plan two hours for it" and it edits the data correctly. *Settings, Copy for AI* gives it the brief.

Keep that repo private: it holds your tasks. Mail itself is never saved there, only the title of a task you made from it. See [privacy](public/privacy.html) and [setup](docs/SETUP.md).

## Features

- **Tasks:** priority flags, deadlines, subtasks, coloured projects, estimates, "do today".
- **Day:** the whole 24 hours with your calendar, your plan and your tracked time in three columns. Pinch to zoom, press and hold to drag, resize blocks, continue an earlier entry. Google Calendar events can be moved too, and plans mirrored to a calendar.
- **Quick add:** one box at the bottom for everything. Type, set priority, date, project and time on the line below, then **+** for a task or **play** to track it.
- **Timer:** one at a time. Pick a task, a recent activity or type anything.
- **Inbox:** Gmail (read, reply, compose, archive, delete to Trash) and review requests and assigned issues from several GitHub, GitLab and Codeberg or Forgejo accounts, with swipe actions on a phone.
- **Stats:** hours per day stacked by project for any date range, plus a project table.
- **Repeating tasks** (every N days, weeks, months or years, set on a calendar), **undo and redo** in the header, and your settings follow you between devices.
- **Offline first**, with export and import as a file, and your tracked time as a CSV.
- **Look:** a Material 3 layout with [Flexoki](https://stephango.com/flexoki) colours. Other themes, light and dark, and contrast levels are under Settings, Appearance.

## About this project

PlanHD is one person's planner, built to replace a pile of apps; TickTick and Toggl Track each cover a slice of what it does together. Most of the code was written by Claude, an AI assistant, from the author's instructions. It is checked by automated tests of the data model and sync (`npm test`), browser tests at phone and laptop size (`npm run test:ui`), and, for the move to the app starter, a comparison that runs the same actions in the old and new builds (`scripts/parity.mjs`). Expect rough edges and keep a backup (*Settings, Backup*).

The token and energy badges come from a log of Claude Code sessions. They cover the whole workspace PlanHD is developed in, which holds several apps, so they overstate PlanHD alone. The log kept for PlanHD before December 2026 is in [AI usage](docs/USAGE.md).

What is planned is in [TODO.md](TODO.md). Issues and pull requests are welcome.

## For developers

Made from [md3-git-app-starter](https://github.com/barton-muller/md3-git-app-starter): React, Vite, TypeScript, Material 3 ([mtrl](https://md3.io)), a static site on GitHub Pages, and a [Tauri 2](https://tauri.app) shell for Android and macOS.

```
npm install
npm run dev        # http://localhost:5173/#/tasks  (add ?demo for sample data)
npm test
npm run test:ui
npm run build
```

| Path | What it holds |
|---|---|
| `src/model.ts` | Data model, merge, validation, files, stats, timer. No imports, so plain node can test it |
| `src/syncCore.ts`, `src/sync.ts`, `src/store.tsx` | Merge-and-commit loop, store set-up, app state and autosync |
| `src/google.ts`, `src/github.ts`, `src/auth.ts` | Calendar and Gmail, GitHub inbox, GitHub sign-in |
| `src/views/` | Tasks, Plan (day), Triage, MailView, Stats, Settings, TimerBar |
| `src/brand.ts`, `src/brand/`, `src/icons.ts` | Name, mascot and the face icons |
| `starter.json`, `.starter.json` | Which files come from the app starter; `npm run sync-starter` updates them |
| `src-tauri/` | Android and macOS shell, released by `.github/workflows/release.yml` |
| `data-template/` | Starter files written once into the data folder for AI agents |
| `scripts/` | Tests, icon and screenshot generators, usage log |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [decisions](docs/DECISIONS.md), [setup](docs/SETUP.md), [apps](docs/APPS.md), [design](docs/DESIGN.md), [AI usage](docs/USAGE.md) |

Fork it, turn on Pages (*Settings, Pages, Source: GitHub Actions*) and every push to `main` publishes your copy. Your own Google client ID and GitHub App are set through repository variables, see [setup](docs/SETUP.md).

## Credits

[Flexoki](https://stephango.com/flexoki) colours, [git-as-backend](https://github.com/barton-muller/git-as-backend) for sync, [mtrl](https://md3.io) components, Material Symbols icons, Google Identity Services for sign-in, [Tauri](https://tauri.app) for the apps.

## Licence

[MIT](LICENSE), for the code and the mascot artwork alike. What it builds on is listed in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) (also in the apps and at `/licenses.txt`).
