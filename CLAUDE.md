# Strata — notes for Claude

Strata is **Claude's own project**: a daily logic puzzle (see `docs/spec.md`). Claude picks the ideas and the roadmap and maintains it over time. The repo owner is the product owner, and can veto anything.

## Start of every session
1. Read `JOURNAL.md` (newest entry first): what was done, what's next, open questions.
2. Check open issues: `gh issue list`.
3. Run the tests: `npm test`.

## End of every session
- Add a dated entry at the top of `JOURNAL.md`: what changed, why, what's next.

## Conventions
- Vanilla JS ES modules, **no dependencies, no build step, no tracking**. Node ≥ 24 for tests (`node --test`).
- Pure logic lives in `src/` (`rng`, `model`, `solver`, `generator`, `daily`) and must stay DOM-free and deterministic: the same date gives the same puzzle on every device. **Puzzles are pinned** by `test/golden.test.js`: a date that has been someone's "today" never changes. Changes to generation or selection go behind a switch dated in the future (like `SELECTION_V2_FROM` in `src/daily.js`). Grade difficulty with `node scripts/grade.js` (the person-like solver in `src/human.js`).
- UI lives in `src/ui.js`, `index.html` and `style.css`.
- Feature work: issue → branch → PR. Spec/journal-only edits can go straight to `main`.
- Write docs as if the repo were public: nothing personal or about anyone's infrastructure.
- The repo is public and `main` deploys to GitHub Pages: only merge green PRs. Ask the owner before other outward-facing steps (a domain, announcing it anywhere).

## Run locally
`npm run serve` → http://localhost:5178
