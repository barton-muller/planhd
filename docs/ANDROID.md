# Android and macOS apps (Tauri 2)

Workflow `App builds` (`.github/workflows/app.yml`): Actions tab → Run workflow, or push a tag `app-v*`. Artifacts: `PlanHD-android-apk` (arm64, debug-signed) and `PlanHD-macos` (universal dmg, ad-hoc signed).

- **Android**: download the artifact, unzip, sideload the APK (allow installs from the source). Widgets are not part of the shell yet.
- **macOS**: unsigned for Gatekeeper: `xattr -cr /Applications/PlanHD.app` once, or right-click → Open. Menu-bar timer is not built yet.

## Modes
- Default `src-tauri/tauri.conf.json`: the shell loads the deployed site (`https://barton-muller.github.io/planhd/`). Keeps the real origin, so GitHub relay and Google sign-in origins stay valid; updates ship by deploying the site. Needs network on first load (service worker caches afterwards).
- Bundled: `tauri.bundled.conf.json` (`--config`) packs `dist/` offline. Origin becomes `https://tauri.localhost`, which is not in the relay's ALLOWED_ORIGINS or the Google client's origins; add both before using it. The service worker is disabled in that mode (`src/main.tsx`).

## Known limits
- Google blocks OAuth in embedded WebViews (`disallowed_useragent`) and the GIS popup flow may fail in the Android WebView. Calendar/Gmail may need a system-browser redirect flow; GitHub sign-in is untested in the shell. Untested on a device.
- Release signing, Play listing, iOS: not set up.

Local builds: `npm run app:dev` (desktop). The Android SDK is not installable in the dev container, so Android builds run in CI.
