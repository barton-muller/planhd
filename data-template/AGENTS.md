# AGENTS.md (planhd data)

This folder holds the data of the planning app planhd (https://github.com/barton-muller/planhd): to-dos, planned time, tracked time and inbox triage decisions. The app reads and writes these files in the repo's branch through the GitHub API, so edit them with care. `CLAUDE.md` imports this file.

## What the data means
- `data.json`
  - `projects`: `{id, name, color}`. Colour is a Flexoki name: red, orange, yellow, green, cyan, blue, purple, magenta, base.
  - `tasks`: `{id, title, prio, due, project, est, today, done, parent, notes, source}`. `prio` is 0 to 3 (3 high). `due` is a date `YYYY-MM-DD`. `est` is minutes. `today` is the date the task is flagged for ("do today"); a flag from an earlier day still counts as today until the task is done. `done` is epoch ms when completed. `parent` makes a task a subtask (one level only: a subtask cannot have subtasks). `repeat` is `{"every": 2, "unit": "week"}` (unit day, week, month or year); finishing the task makes the next one (use `done()`, which does it). `order` is a manual position among siblings (lower first); tasks without one follow in due-date order, then by `created` (epoch ms). `source` links a to-do to the email or GitHub item it came from.
  - `boxes`: planned timeboxes `{id, task, start, end}` (epoch ms): when you intend to work on a task. Shown outlined in the day view.
  - `triage`: decisions about inbox items `{id, decision, until, task}`. Decision is todo, read, drop or snooze. Never store message content, senders or subjects.
  - `evmeta`: a project assigned to a calendar event `{id, project}`; id is `<calendarId>:<eventId>`.
  - `running`: `{updatedAt, value}`, the one running timer, `value` is `{start, desc, task, project}` or null.
- `time/YYYY-MM.json`: tracked entries `{id, start, end, desc, task, project}` for that month (by local start time). Shown solid in the day view and counted in the stats.
- `done/YYYY.json`: tasks finished more than 180 days ago, moved there by the app to keep `data.json` small. `scripts/data.py` reads them too.
- `prefs` in `data.json`: settings that follow you between devices (`team`, `dayStart`, `dayEnd`, `mirror`, `cals`), one record `{updatedAt, value}`.
- All times are epoch milliseconds. Dates are local `YYYY-MM-DD`.

## Editing rules
1. `git pull --ff-only` first. The app commits here too ("Update planhd"), so a local copy goes stale quickly.
2. Edit through `scripts/data.py`, not by hand-editing JSON. `save()` refuses invalid data, removed records, and changed records whose `updatedAt` was not bumped.
3. Never remove records. Delete with `kill()` (sets `deleted: true`). The app merges per record and the newest `updatedAt` wins, so every change must bump `updatedAt` to now in ms (the helper does).
4. Run `python3 scripts/data.py` (prints a summary) and check it before pushing.
5. Commit with a short message and push to the branch you have checked out. Normal commits, never force-push or rewrite history.
6. Say in your reply what changed.

```python
import sys; sys.path.insert(0, 'scripts')
from data import *
db, orig = load()
p = project(db, 'Thesis', 'blue')                                   # finds or makes it
t = task(db, 'Revise chapter 3 figures', prio=2, due='2026-12-18', project=p, est=120, today='2026-12-11')
box(db, t, '2026-12-11 14:00', '2026-12-11 16:00')                  # plan it
entry(db, '2026-12-10 09:00', '2026-12-10 10:30', 'Ch.3 figures', t, p)   # log tracked time
done(db, 't_abc1234')                                               # mark another task done
kill(db, 'tasks', 't_old')                                          # tombstone
save(db, orig)
```

## Good to know
- Ask which project or task is meant if it is not clear. Prefer finding an existing project over making a new one.
- Keep email content out of this repo.
- If a record is changed in the app at the same time, the newer `updatedAt` wins; do not try to resolve conflicts by hand.
