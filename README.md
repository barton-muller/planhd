# planhd

Plan, track and review a PhD day in one local-first PWA: to-dos with priority, deadline and subtasks; a day planner that shows calendar, plan and tracked time side by side; one timer; a triage inbox for Gmail and GitHub; simple stats. Flexoki colours, light and dark.

Data lives in the `planhd/` folder of a private repo (default `barton-muller/blm-app-data`) through [pages-storage](https://github.com/barton-muller/pages-storage), and on the device in IndexedDB, so it works offline. Email bodies are fetched only when you open a message and are never saved or synced.

[Privacy policy](public/privacy.html) · [Terms](public/terms.html)

Docs: [decisions](docs/DECISIONS.md), [architecture](docs/ARCHITECTURE.md), [research](docs/RESEARCH.md), [setup](docs/SETUP.md).

## Run

```
npm install
npm run dev        # http://localhost:5173/#/tasks
npm test           # merge, files, stats, timer, and a two-device sync over a memory store
npm run build
```

Open `/#/tasks?demo` for sample data (never saved or synced).

## Set up

1. **Sync**: Settings, sign in with GitHub or paste a fine-grained token with contents read and write on the data repo.
2. **Google**: Settings has the steps to create a web OAuth client ID. Set the authorised origin to wherever the app is served. Add it as `VITE_GOOGLE_CLIENT_ID` (repository variable) to bake it in, or paste it in Settings.
3. **GitHub inbox**: paste a token that can read issues and pull requests; review requests and assigned items appear in Triage.
4. **Deploy**: repository Settings, Pages, Source: GitHub Actions. Pushes to `main` build and deploy.

## Data

`planhd/data.json` holds projects, tasks, timeboxes, triage decisions and the running timer. `planhd/time/YYYY-MM.json` holds tracked entries, one file per month. Every record has `updatedAt` (epoch ms); the newest wins when devices merge, and deletes are tombstones (`deleted: true`).

## Layout

`src/model.ts` pure data, merge, stats. `src/syncCore.ts` merge-and-commit loop. `src/google.ts` Calendar and Gmail headers. `src/views/` Tasks, Plan, Triage, Stats, Settings, TimerBar.

## Next

Tauri shell for macOS (menu-bar timer, Mail.app and Calendar.app through osascript), then Android (Tauri or Capacitor) with native widgets reading a snapshot of today's list and the running timer.
