# Setup

## Deploy (your own copy)
Repository *Settings, Pages, Source: GitHub Actions*. A push to `main` runs the tests, builds and deploys; pushes that only touch `docs/`, `design/` or Markdown do not. Optional repository variables: `VITE_GOOGLE_CLIENT_ID`, `VITE_GH_CLIENT_ID`, `VITE_GH_RELAY`, `VITE_GH_APP_SLUG`. Without them the app uses the owner's public defaults (client IDs are public, not secrets).

## Data repo
Any private repo you own; the data goes in its `planhd/` folder. In *Settings* sign in with GitHub, GitLab or Codeberg and tap the repo, or press *New* to create a private `app-data` repo (reused if you already have it, and shared with your other apps, each in its own folder). On GitHub the git-as-backend GitHub App must be installed on the repo; *Add existing* opens the install page. Or use *Sign in with access token* with a fine-grained token with Contents read and write on that one repo. GitLab and Codeberg cannot limit a sign-in to one repo, so use a token for a tighter scope. The first sync also writes `planhd/AGENTS.md`, `planhd/CLAUDE.md` and `planhd/scripts/data.py` for AI agents, and never overwrites them.

## Google (calendar and Gmail)
1. Google Cloud console: new project, enable the Google Calendar API and the Gmail API.
2. OAuth consent screen: External. While it is in Testing, add your address as a test user (sign-in then expires about weekly).
3. Credentials: OAuth client ID, Web application, authorised JavaScript origins: the site origin (`https://<you>.github.io`) and `http://localhost:5173` for development.
4. For the Android and Mac apps, where Google's sign-in popup cannot open, add the site address (`https://<you>.github.io/planhd/`) as an **Authorised redirect URI** of the same client. Those apps sign in by redirecting the page instead.
5. Android app: add a second OAuth client of type **Android** with package name `io.github.bartonmuller.planhd` and the SHA-1 of the key the APK is signed with (`keytool -list -v -keystore planhd-release.jks`). Then open the client, expand **Advanced settings** and tick **Enable custom URI scheme** (Google switches it off for new Android clients). The app signs in through the browser with AppAuth: the redirect is `com.googleusercontent.apps.<client id without the domain>:/oauth2redirect`. The client ID is set in `src-tauri/android-extra/kotlin/PlanHDGoogle.kt` and in the `appAuthRedirectScheme` line of `apply.sh`.
6. Set the client ID as `VITE_GOOGLE_CLIENT_ID`, or paste it under *Settings, Google, Advanced*. Scopes: `calendar.events`, `calendar.readonly`, `gmail.modify` (Gmail can be switched off).

## Inbox sources
Settings, Inbox sources lists the git accounts whose review requests and assigned issues and pull requests (merge requests on GitLab) are pooled in the inbox. Your sync account is there already. The **+** opens the same sign-in buttons as the sync step: GitHub, GitLab, Codeberg, or an access token (read access to issues and pull requests; `read_api` on GitLab) for any of them. Several accounts and several tokens can be added, and each has a cross to remove it. A host signs in whoever is logged in there, so switch accounts on the host first. Accounts and tokens stay on the device. Self-hosted GitLab, Forgejo and Gitea servers work with a token only if their address is added to `connect-src` in `vite.config.ts` (the content security policy lists gitlab.com and codeberg.org).

## Development
```
npm install && npm run dev      # /#/tasks, add ?demo for sample data
npm test && npm run build
```

## When it syncs

You never need to press Sync. The app syncs about 1.5 seconds after an edit, when you return to the app or window, when the connection comes back, and every 30 seconds while it is open. A failed sync is retried the same way.
