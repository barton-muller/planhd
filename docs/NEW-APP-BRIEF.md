# Brief: a sibling app on this scaffold (shared cleaning to-do)

For an AI agent building a second app from PlanHD. Read `AGENTS.md` (the rules carry over), `docs/ARCHITECTURE.md`, `docs/APPS.md` (Tauri/Android) and [git-as-backend's guide](https://github.com/barton-muller/git-as-backend/blob/main/docs/GUIDE.md) first. Do not start from scratch: copy this repo's structure.

## What it is
A cleaning to-do app for two people who share one list. Local-first PWA on GitHub Pages, wrapped by Tauri for Android (notifications), synced through git-as-backend to one shared private repo. Two phones: a Pixel and one running /e/OS (no Google services).

## Start
1. New repo in the owner's account (`barton-muller`), from a copy of PlanHD. Host it on Pages at `https://barton-muller.github.io/<repo>/`. Same origin as the other apps, so the existing relay and GitHub sign-in already allow it. A different origin would need the relay's `ALLOWED_ORIGINS` and the GitHub App callback changed: avoid.
2. Edit `src/brand.ts`: new `name`, `storage`, `folder` (e.g. `cleaning`), `repo`. **Keep the `auth` block as it is.** The GitHub App `git-as-backendbm` is shared by every app, so there is no new sign-in app to make. Keep `ConnectPanel` and `src/auth.ts`.
3. Remove what a to-do list does not need: Google (Calendar, Gmail, `google.ts`, `PlanHDGoogle.kt`), the inbox and triage, mail views, tracking and stats unless wanted. The UI will change a lot; the data layer should not.

## Sharing
- One private repo holds the data (folder `cleaning/`). The owner adds the friend as a collaborator with write access, and installs the GitHub App on that repo (Settings, *Add existing*).
- The friend signs in with GitHub, approves the app, then taps the repo to **Select** it. Do not use **New** for the shared repo.
- Both devices write the same files. Merge is per record, newest `updatedAt` wins, so keep records small and one fact per field. A done flag and a title edited at once will not lose each other; the same field edited on both phones will keep only the newer one.
- git-as-backend records no author. Take identity from the signed-in login (`auth.login()`).
- Unverified, test with two real accounts before building on it: that the friend's sign-in can reach a repo the *owner* installed the app on, and that the app can be authorised by an account other than the owner's.

## Data: stay compatible with PlanHD
Reuse `src/model.ts` (no imports, node-testable) and its record rules: `id`, `updatedAt` (epoch ms), `deleted` tombstones, never hard-delete.

| Cleaning | PlanHD record |
|---|---|
| a chore | `Task`: `title`, `notes`, `prio`, `due` (YYYY-MM-DD), `done` (epoch ms), `repeat {every, unit}`, `parent`, `order`, `created` |
| a room or area | `Project`: `name`, `color` |
| repeating chore | `repeat`; finishing it makes the next one (`complete` in `src/store.tsx`, `nextDue` in the model) |

Files: `cleaning/data.json` with the same shape as `planhd/data.json` (`v:1`, `projects`, `tasks`, …). Same shape lets PlanHD read the list later.

**Deviations are allowed but must be flagged**: add each to a "Schema deviations" section in `docs/DECISIONS.md` (field, why, whether PlanHD still reads the file). Expected ones: `assignee` (login) and `doneBy` (login) on `Task`. Rules: only add optional fields, never rename or retype an existing one, and give every new field an entry in `FIX` in `src/model.ts` so `sanitizeState` keeps it. Data from the repo is untrusted: render as text, links through `safeUrl`.

## Android and notifications
- Tauri shell as in `docs/APPS.md`: new identifier (`io.github.bartonmuller.<app>`), its own signing key and secrets, loads the live site.
- /e/OS has no Google Play Services, so no FCM push. Use **local** notifications scheduled on the phone from tasks with a `due`, and reschedule whenever tasks change or sync. Do not use Google libraries.
- To hear about the other person's changes while the app is closed, run a periodic background sync (WorkManager, 15 minutes at best, like FitoTrack's sync worker) and notify from the result. Say so in the UI: it is not instant.
- Unverified: whether Tauri's notification plugin can schedule notifications on Android (otherwise do it natively with AlarmManager through a bridge like `PlanHDBridge`, see `src/android.ts`).
- Android SDK builds only work in CI here, as in PlanHD.

## Working rules
- `npm test && npm run build` before every push; update `TODO.md` and the docs with the change.
- Colours are Flexoki CSS variables. No emojis in UI. Dependencies: permissive licences only (`python3 scripts/licenses.py`).
- Never commit tokens, keys or the Android keystore.
