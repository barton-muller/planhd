import { BRAND } from './brand';

interface Brief { repo: string; branch: string }

// A message to paste into an AI coding agent (Claude Code and similar) so it can read and edit the planning data in the repo.
export function aiBrief(o: Brief): string {
  const branch = o.branch || 'the default branch';
  return `Help me manage my planning data. It is stored in a GitHub repo and shown in the app "${BRAND.name}" (${BRAND.repo}): a to-do list with priorities and deadlines, a day planner, a time tracker and an inbox triage.

Repo: ${o.repo}
Branch: ${branch}
Clone: git clone ${o.branch ? `--branch ${o.branch} ` : ''}https://github.com/${o.repo}.git
Sign in to GitHub on this computer first (for example with: gh auth login), so git can push to this private repo. Do not write credentials into any file or commit.
The app's files are in the folder ${BRAND.folder}/ of the repo (other apps may use other folders). Work inside it, and read ${BRAND.folder}/AGENTS.md first.

What I might ask for:
- Add, change, complete or reorganise to-dos (priority, due date, project, estimate, subtasks, repeat, "do today").
- Plan a day: put timeboxes on to-dos, or tell me what is planned.
- Log or correct tracked time, and summarise where my time went by project or day.
- Tidy projects and colours.

How to work:
1. Clone the repo and stay on ${branch}. Run git pull before you start. The app also commits here.
2. Read ${BRAND.folder}/AGENTS.md. It explains the data and the rules. If it is missing, use the notes below.
3. Edit through ${BRAND.folder}/scripts/data.py, not by hand-editing JSON. It validates the data and keeps updatedAt right. Run python3 scripts/data.py inside the folder for a summary and check it before you push.
4. Commit with a short message and push. The app picks the change up the next time it syncs.
5. Tell me what you changed.

What the data means (if AGENTS.md is missing):
- ${BRAND.folder}/data.json has projects {name, color}, tasks {title, prio 0-3 (3 high), due YYYY-MM-DD, project, est minutes, today (the date it is flagged for), done (epoch ms), parent (makes a subtask), notes}, boxes (planned timeboxes {task, start, end}), triage (inbox decisions), evmeta (a project for a calendar event) and running (the one running timer).
- ${BRAND.folder}/time/YYYY-MM.json has tracked entries {start, end, desc, task, project} for that month.
- Times are epoch milliseconds, dates are local YYYY-MM-DD.
- Never remove records. Set deleted: true. Set updatedAt to the current time in milliseconds on every record you change. The app merges per record and the newest updatedAt wins.
- Never put email content in the repo.

More: ${BRAND.repo}#readme
`;
}
