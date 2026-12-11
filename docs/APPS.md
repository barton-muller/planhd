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

## Known limits
- Google refuses sign-in inside embedded WebViews (`disallowed_useragent`), so Calendar and Gmail will likely fail in these shells until sign-in moves to the system browser. GitHub sign-in in the shell is untested. The web app is unaffected.
- Not tested on a device yet.
- No widgets, menu-bar timer, release signing or iOS build yet.
