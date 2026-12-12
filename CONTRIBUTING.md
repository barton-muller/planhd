# Contributing

Issues and pull requests are welcome. The project is small and opinionated; open an issue first for anything big.

**Run it**
```
npm install
npm run dev          # http://localhost:5173/#/tasks  (add ?demo for sample data)
npm test             # data model, merge, validation, sync over a memory store
npx tsc --noEmit
```
**Before a pull request**
- `npm test` and `npx tsc --noEmit` pass.
- If you touch the data model, update `src/model.ts` (including `FIX`, which validates every field), the tests in `scripts/model-check.mjs`, `data-template/` and the docs.
- Keep dependencies permissive (MIT, Apache-2.0, BSD, ISC); run `python3 scripts/licenses.py` after changing them.
- Message bodies are never stored or synced. Data from a repo is untrusted: no HTML from it, links through `safeUrl`.
- Colours come from the CSS variables, not hex values in components.

More: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DECISIONS.md](docs/DECISIONS.md), [TODO.md](TODO.md). By contributing you agree your work is released under the [MIT licence](LICENSE).
