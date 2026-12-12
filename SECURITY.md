# Security

PlanHD runs in your browser or in a thin app around it; there is no PlanHD server. Your data lives on your device and in a git repo you own.

**Reporting a problem.** Please open a [private security advisory](https://github.com/barton-muller/planhd/security/advisories/new) on this repository rather than a public issue. Say what you found and how to reproduce it. This is a small hobby project, so replies may take a few days.

**What matters most here**
- Sign-in tokens (GitHub, Google) and anything that could expose them.
- Data from the repo or an import file being treated as code or markup.
- The bridge between the page and the Android app, and the desktop app's sign-in command.
- Mail content: message text must never be stored or synced.

How the app defends itself is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#security).
