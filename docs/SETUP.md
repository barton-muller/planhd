# Setup

## Deploy
Repository Settings, Pages, Source: GitHub Actions. Pushing to `main` runs `npm test`, builds and deploys. Optional repository variables: `VITE_GOOGLE_CLIENT_ID`, `VITE_GH_CLIENT_ID`, `VITE_GH_RELAY`, `VITE_GH_APP_SLUG` (defaults match find-your-self).

## Data repo
Any private repo you own; the data goes in its `planhd/` folder. In Settings sign in with GitHub and tap the repo in the list (the pages-storage GitHub App must be installed on it; "Add existing" opens the install page), or paste a fine-grained token with Contents read and write on that one repo. The first sync also adds `planhd/AGENTS.md`, `planhd/CLAUDE.md` and `planhd/scripts/data.py` for AI agents.

## Google
1. Google Cloud console: new project, enable Google Calendar API and Gmail API.
2. OAuth consent screen: External, Testing, add your own address as a test user.
3. Credentials: OAuth client ID, Web application, authorised JavaScript origin = the site origin (`https://barton-muller.github.io`, plus `http://localhost:5173` for development).
4. Paste the client ID in Settings and press Connect. Scopes: `calendar.events`, `calendar.readonly`, `gmail.modify`.

## GitHub triage
A token that can read issues and pull requests in the repos you care about (classic with `repo`, or fine-grained with read access to Issues and Pull requests). Stored on the device only.

## Development
```
npm install && npm run dev      # /#/tasks, or /#/tasks?demo for sample data
npm test && npm run build
```
