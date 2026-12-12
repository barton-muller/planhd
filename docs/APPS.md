# Android and macOS apps

A [Tauri 2](https://tauri.app) shell in `src-tauri/`. Built by the workflow `App builds` (`.github/workflows/app.yml`): Actions tab, *Run workflow*, or push a tag `app-v0.1.1`. Every push to `main` that changes the shell (`src-tauri/`, this workflow, `package.json` or its lock file) builds both apps and publishes a GitHub Release (`app-v0.1.<run number>`) with the APK and DMG attached. A hand-made `app-v*` tag releases under its own name. Changes to the web app alone build and release nothing, because the apps load the live site. A manual run only attaches the files to the run.

| Output | Notes |
|---|---|
| `PlanHD-<tag>-android.apk` | arm64 release build (optimised, much smaller than a debug build), signed with your key. Allow installs from the source you download it from. |
| `PlanHD-<tag>-macos.dmg` | Universal, ad-hoc signed, no developer account. First open: `xattr -cr /Applications/PlanHD.app`, or right-click, Open. |

The Android SDK cannot be installed in the development container, so Android builds only run in CI. Desktop dev: `npm run app:dev`.

## Signing key (one time)
Android only installs an update over an app signed with the same key, so the key has to be stable. It stays out of the repo: you make it on your computer and store it as GitHub secrets.
```
keytool -genkeypair -v -keystore planhd-release.jks -alias planhd -keyalg RSA -keysize 2048 -validity 10000   # use one password for the store and the key
base64 -w0 planhd-release.jks        # on a Mac: base64 -i planhd-release.jks
```
In the repository, *Settings, Secrets and variables, Actions*, add: `ANDROID_KEYSTORE_BASE64` (the output above), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`planhd`) and `ANDROID_KEY_PASSWORD` (the same password). Keep a backup of the `.jks` file somewhere safe: if it is lost, the app can never be updated in place. Without the secrets the workflow still builds, signing with a temporary key (a warning says so); such a build does not install over another one, so uninstall first. The first stable-key build also needs the old debug-signed app uninstalled once.

Settings shows the web app's build and, inside the apps, the shell's build (the commit each was made from), so you can see when they have drifted apart.

## What updates by itself
The shells load the live site, so everything in the web app (tasks, day view, inbox, sync, Google sign-in, colours) updates the moment a new version is deployed, with no new APK. A new APK is needed only for what is native: the widget, the launcher icon, the status-bar and keyboard handling, and the shell itself.

## Two modes
- **Default** (`tauri.conf.json`): the shell loads the deployed site (`https://barton-muller.github.io/planhd/`). It keeps the real origin, so GitHub sign-in and Google keep working, and a web deploy updates the apps. Needs a connection on first start. The shell grants the page no native capabilities (`capabilities/default.json` has no remote URLs), so it is no more privileged than the browser.
- **Bundled** (`tauri.bundled.conf.json`, pass with `--config`): packs `dist/` for offline use. The origin becomes `https://tauri.localhost`, which the GitHub relay and the Google client do not allow yet; add it to both before using it. The service worker is off in this mode (`src/main.tsx`).

## Android widget
Long-press the home screen, Widgets, *PlanHD Today*. From the top:
- **Timer strip**, only while a timer runs: the project colour, the task, a live clock and a stop button.
- **Today in hours:** calendar events, planned time and tracked time, with icons.
- **Input line:** tap it and a sheet rises above the keyboard without opening the app. Type one line; the line below has the same options as the app (priority, date, project, time, today). **+** makes a task, **play** starts tracking it.
- **Your open tasks**, grouped under priority headings and in date order. Each row has a priority-coloured ring (mark done), the title (opens the app) and a **play button** that starts the timer on that task. The task being tracked shows a stop button instead.

Tapping the hours row opens the app on the Day view.

**Timer notification:** while a timer runs there is an ongoing notification with the task, a live clock and a Stop button, whether it was started in the app, the widget or the quick sheet. Android 13 and later ask once for permission to show notifications. On Android 14 and later it can be swiped away; it comes back the next time the timer's data changes.

How it works (`src-tauri/android-extra/`, copied into the generated project by `apply.sh` in CI):
- The app publishes a snapshot (today's list and the timer) over a message channel that only the app's own site may use (`PlanHDBridge`, `src/android.ts`). The widget keeps it in SharedPreferences.
- A tap on the widget is queued with its time and shown at once. The app collects the queue when it starts or comes to the front and applies each action with its original timestamp, so a timer started from the widget counts from the tap. Then it syncs as usual.
- So the widget works while the app is closed, but nothing reaches the repo until the app has been opened.
- The first start after install reloads the page once, to attach the channel.

## Mac shortcut
`Cmd+Shift+Space` brings the window forward with the "What do you need to do?" box focused (`src-tauri/src/lib.rs`). If another program owns that shortcut, the app starts without it.

## Known limits
- Google sign-in: the popup of the web app cannot open inside these shells. **Android** signs in through the system browser with AppAuth (`PlanHDGoogle.kt`): a Chrome tab that reuses the Google account you are signed in to there, then silent renewal from a stored refresh token. No Google Play services, so the app has no proprietary dependency. It needs an Android OAuth client with the custom URI scheme enabled ([setup](SETUP.md)). **Mac** redirects the whole page to Google and back (`finishGoogleRedirect` in `src/google.ts`), which needs the site address as an authorised redirect URI and asks for the password once; a desktop client with the system browser would remove that. GitHub sign-in works in both.
- The widget builds but is not tested on a device. Row-title taps start the app from a broadcast, which some launchers may block; the header always works.
- No menu-bar timer, release signing or iOS build yet. The widget is Android only.

## To do: IzzyOnDroid and F-Droid
Kept as the live-site shell while testing, because web fixes reach the phone at once. For distribution:
1. **Bundled flavour.** Build with `tauri.bundled.conf.json` so the web build is inside the APK (F-Droid will not accept an app that runs remote code it cannot rebuild; this is my inference, the policy page could not be read). Needs `https://tauri.localhost` allowed by the GitHub relay, and a pass over sign-in, sync and the widget in that mode. Google sign-in on Android is native and unaffected.
2. **IzzyOnDroid first.** It takes the signed APK from GitHub releases. Ask for inclusion with the repository link; the app now has no proprietary library.
3. **F-Droid later.** Needs a build recipe (Node, Rust, NDK), a fastlane metadata folder with description and screenshots, and an app description that says Google, GitHub and the git hosts are optional and that sync works with self-hosted Forgejo or Gitea. The likeliest anti-feature is NonFreeNet; the others should not apply.
