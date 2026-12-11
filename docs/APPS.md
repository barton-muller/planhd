# Android and macOS apps

A [Tauri 2](https://tauri.app) shell in `src-tauri/`. Built by the workflow `App builds` (`.github/workflows/app.yml`): Actions tab, *Run workflow*, or push a tag `app-v0.1.1`. A tag also publishes a GitHub Release with the files attached; a manual run leaves them as run artifacts.

| Output | Notes |
|---|---|
| `PlanHD-<tag>-android.apk` | arm64, debug-signed so it installs. Allow installs from the source you download it from. |
| `PlanHD-<tag>-macos.dmg` | Universal, ad-hoc signed, no developer account. First open: `xattr -cr /Applications/PlanHD.app`, or right-click, Open. |

The Android SDK cannot be installed in the development container, so Android builds only run in CI. Desktop dev: `npm run app:dev`.

## Two modes
- **Default** (`tauri.conf.json`): the shell loads the deployed site (`https://barton-muller.github.io/planhd/`). It keeps the real origin, so GitHub sign-in and Google keep working, and a web deploy updates the apps. Needs a connection on first start. The shell grants the page no native capabilities (`capabilities/default.json` has no remote URLs), so it is no more privileged than the browser.
- **Bundled** (`tauri.bundled.conf.json`, pass with `--config`): packs `dist/` for offline use. The origin becomes `https://tauri.localhost`, which the GitHub relay and the Google client do not allow yet; add it to both before using it. The service worker is off in this mode (`src/main.tsx`).

## Android widget
Long-press the home screen, Widgets, *PlanHD Today*. It shows today's open tasks (flagged for today or due by today), highest priority first. Each row has a ring (mark done), the title (opens the app) and a **play button** that starts the timer on that task. When a timer runs, a coloured strip with the live clock and a stop button sits at the top. The **+** and the "New task or track" line open a small box: type one line, then *Add task* or *Track*.

How it works (`src-tauri/android-extra/`, copied into the generated project by `apply.sh` in CI):
- The app publishes a snapshot (today's list and the timer) over a message channel that only the app's own site may use (`PlanHDBridge`, `src/android.ts`). The widget keeps it in SharedPreferences.
- A tap on the widget is queued with its time and shown at once. The app collects the queue when it starts or comes to the front and applies each action with its original timestamp, so a timer started from the widget counts from the tap. Then it syncs as usual.
- So the widget works while the app is closed, but nothing reaches the repo until the app has been opened.
- The first start after install reloads the page once, to attach the channel.

## Known limits
- Google refuses sign-in inside embedded WebViews (`disallowed_useragent`), so Calendar and Gmail will likely fail in these shells until sign-in moves to the system browser. GitHub sign-in in the shell is untested. The web app is unaffected.
- The widget builds but is not tested on a device. Row-title taps start the app from a broadcast, which some launchers may block; the header always works.
- No menu-bar timer, release signing or iOS build yet. The widget is Android only.
