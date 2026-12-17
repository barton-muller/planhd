# Android and macOS apps

A [Tauri 2](https://tauri.app) shell in `src-tauri/`, set up and released the way the app starter does it. The apps carry the web files inside them, so they start without a connection and change only when a new release is installed. The web app updates on its own.

## Releases
Raise `version` in `package.json` and merge to `main`. The `Release` workflow builds both apps and publishes a GitHub Release `vX.Y.Z`. *Run workflow* with *publish* off is a dry run that keeps the files as artifacts. The repository variable `RELEASE_PLATFORMS` (`android` or `macos`) limits it to one platform.

| File | Notes |
|---|---|
| `planhd-X.Y.Z-android.apk` | arm64, signed with your key. Obtainium can follow the repo. |
| `planhd-X.Y.Z-macos-arm64.dmg` | Apple silicon only, ad-hoc signed. First open: `xattr -dr com.apple.quarantine /Applications/PlanHD.app`, or right-click, Open. |

The version must keep rising: Android refuses an older one. 1.0.0 is the first release of this kind, above the earlier `app-v0.1.x` builds.

**Coming from an `app-v0.1.x` app:** those loaded the website, these carry their own copy, so the app keeps its data under a new address. Press *Sync* in the old app before updating (or export a file under *Settings, Backup*), then sign in again in the new one.

## Signing key and secrets
`scripts/setup-release.sh` makes the key and sets the secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` (the store and the key share one password). PlanHD's repository already has them, from the same key as the earlier builds, so updates install over the old app. Do not make a new key for it. Keep a backup of the `.jks` file: without it the app cannot be updated in place.

The Mac app also needs the secret `GOOGLE_DESKTOP_CLIENT_SECRET` for Google sign-in.

## Sign-in inside the apps
- **Git hosts:** the sign-in opens in your browser and comes back to the app on a local address, as in the starter. GitHub works with the shared GitHub App. GitLab and Codeberg may refuse an address whose port changes; use an access token there if so.
- **Google, Android:** AppAuth in the system browser (`PlanHDGoogle.kt`), with an Android OAuth client ([setup](SETUP.md)). No Google Play services.
- **Google, Mac:** the system browser with a desktop OAuth client (`src-tauri/src/google.rs`).

## Building locally
```
npm run app:dev           # desktop window on the dev server
npm run test:tauri        # build the desktop release, launch it, check it starts
npm run test:android      # build the debug APK, boot the appdev-pixel emulator, install, launch
```
`test:android` installs on whatever device is connected. With more than one running, set `ANDROID_SERIAL`.

## Android widget
Long-press the home screen, Widgets, *PlanHD Today*. From the top:
- **Timer strip**, only while a timer runs: the project colour, the task, a live clock and a stop button.
- **Today in hours:** calendar events, planned time and tracked time, with icons.
- **Input line:** tap it and a sheet rises above the keyboard without opening the app. Type one line; the line below has the same options as the app (priority, date, project, time, today). **+** makes a task, **play** starts tracking it.
- **Your open tasks**, grouped under priority headings and in date order. Each row has a priority-coloured ring (mark done), the title (opens the app) and a **play button** that starts the timer on that task. The task being tracked shows a stop button instead.

Tapping the hours row opens the app on the Day view.

**Timer notification:** while a timer runs there is an ongoing notification with the task, a live clock and a Stop button, whether it was started in the app, the widget or the quick sheet. Android 13 and later ask once for permission to show notifications. On Android 14 and later it can be swiped away; it comes back the next time the timer's data changes.

How it works (Kotlin in `src-tauri/gen/android/app/src/main/java/`):
- The app publishes a snapshot (today's list and the timer) over a message channel that only the app's own page may use (`PlanHDBridge`, `src/android.ts`). The widget keeps it in SharedPreferences.
- A tap on the widget is queued with its time and shown at once. The app collects the queue when it starts or comes to the front and applies each action with its original timestamp, so a timer started from the widget counts from the tap. Then it syncs as usual.
- So the widget works while the app is closed, but nothing reaches the repo until the app has been opened.
- Each start reloads the page once, to attach the channel.

## Mac shortcut
`Cmd+Shift+Space` brings the window forward with the "What do you need to do?" box focused (`src-tauri/src/lib.rs`). If another program owns that shortcut, the app starts without it.

## Known limits
- The widget and both Google sign-ins have not been tried on a real device since the move to bundled apps.
- No menu-bar timer, notarisation or iOS build.

## Later: IzzyOnDroid and F-Droid
The apps are now bundled and have no proprietary library, which both need. IzzyOnDroid takes the signed APK from GitHub releases. F-Droid needs a build recipe (Node, Rust, NDK) and a fastlane metadata folder.
