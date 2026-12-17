# To do

Kept up to date by whoever changes the project (see `AGENTS.md`). `[ ]` open, `[~]` built but not yet tried on a real device, `[x]` done. Newest news at the bottom.

## Needs you
- [~] The app now uses the app starter's layout (branch `starter-rewrite`). Look at it on the phone and laptop before it goes to `main`.
- [ ] Should the Android and Mac apps move to the starter's release pipeline? They would then carry the web files, on a new origin: data not yet synced on a device would be lost, and sign-in callbacks change.
- [ ] **Timer notification not seen yet.** It appears while a timer is running, if Android allows notifications for PlanHD. Settings now shows the status and an "Allow notifications" button. Check there first, then start a timer and pull down the shade.
- [~] Try on the phone: timer notification, widget quick-add sheet, subtask drag, filter pills, composer and keyboard, repeating tasks and undo.
- [~] Try the Mac app: shortcut (`Cmd+Shift+Space`), browser sign-in (needs the `GOOGLE_DESKTOP_CLIENT_SECRET` secret, which is set).
- [ ] Google OAuth consent screen is in Testing (100 test users). Public use needs Google verification, and for Gmail a security assessment.

## Next up
- [ ] Repeat option in the Android widget's quick-add sheet (the web sheet has it; the native one has priority, date, project, time, today).
- [ ] Bundled (offline) build of the apps, then **IzzyOnDroid** and later **F-Droid** (details in `docs/APPS.md`). The apps load the live site for now, which is useful while testing.
- [ ] Reminders on Android for due tasks and planned time boxes (needs the alarm permission model and a device to test on).
- [ ] Mac menu-bar timer; Mail.app and Calendar.app bridge for work and IMAP accounts.
- [ ] Suggested time entries from phone and computer usage (accepted by you, never automatic).
- [ ] First-run walkthrough.
- [ ] Tags on tasks (projects cover most of it for now).
- [ ] Unit tests for the Kotlin side (widget model, bridge messages).
- [ ] `npm audit`: 4 moderate findings in `minimatch`, pulled in by the PWA build tooling (dev only, nothing shipped). Fix when `vite-plugin-pwa` 1.x is safe to take.
- [ ] Pin third-party GitHub Actions by commit hash (Dependabot keeps them current).
- [ ] i18n: the interface is English only.

## Later, only if wanted
- [ ] Allow a self-hosted GitLab, Forgejo or Gitea server for inbox tokens without editing the content security policy (it lists gitlab.com and codeberg.org only).
- [ ] **Windows and Linux** apps (Tauri builds them; add jobs to `app.yml`).
- [ ] **Android widget extras:** light theme, tapping a row opens that task, larger sizes.
- [ ] Mac signing and notarisation (needs a paid Apple account); until then `xattr -cr`.
- [ ] A Homebrew cask or similar for the Mac app.
- [ ] Notes preview in the task list.

## Not planned
- Search across tasks, per-task statistics, keyboard-only reordering, a Play Store listing, a GIF in the README. Promotion of git-as-backend and PlanHD is handled separately.

## Done
- 2026-12-17: rebuilt on md3-git-app-starter with a Material 3 layout; same data format and behaviour (compared action by action against the old build). Settings gained Appearance (themes, contrast) and About; sync uses the starter's connect steps (sign out no longer asks to confirm). Fixed on the way: on a wide window the three columns did not scroll. Browser checks moved to `tests/` and run in CI on pull requests and branch pushes.
- 2026-12-12: inbox sources redone in the style of the sync sign-in: + above a list of accounts (host mark, name, cross), the + opens the host sign-in buttons and a token form; GitHub, GitLab and Codeberg/Forgejo/Gitea items pooled; several tokens possible. (Earlier today's GitHub-only list is replaced.)
- 2026-12-12: inbox redone: several GitHub accounts pooled (sync account listed automatically, extra ones by sign-in or token), Track now beside the times in the Day sheets, calendar options folded away, pull-down for which calendar planned blocks are copied into.
- 2026-12-12: "Copy to plan" on a calendar entry in the Day view: makes a task and a planned block at the same time (not mirrored back to Google Calendar).
- 2026-12-12: date and repeat sheet (calendar with today ringed, "every N" wheels), undo and redo buttons in the header instead of toasts, notification status in Settings, README images regenerated. Confirmed by you: Google sign-in on Android, GitHub, GitLab and Codeberg sign-ins work; trademark search found nothing.
- 2026-12-12: repeating tasks, undo for done and delete, settings that follow you between devices (`prefs`), old done tasks archived to `done/YYYY.json`, time CSV export, rising app version numbers, private lock-screen notification, privacy page for the apps, SECURITY and CONTRIBUTING files, issue templates, Dependabot, pull-request checks, browser check script, 3000-task list tested (loads in ~0.2 s, rows capped per group).
- 2026-12-11: AppAuth Google sign-in on Android (no Play services), third-party licence file, filters and drag-to-reorder and nest, timer notification, widget sheet, per-push releases for shell changes.
