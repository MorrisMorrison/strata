# Strata — spec

A daily logic puzzle. You look at a slice of ground from the side and work out where the rock layers lie.

## The rules (as the player reads them)

1. **Sand on top, clay in the middle, stone at the bottom.** Every column holds all three, in that order, each at least one cell thick.
2. **Layers don't jump.** From one column to the next, the top of the clay and the top of the stone each move up or down by at most one row.
3. **Clues.** A number beside a row says how many cells of that rock the row holds. A number under a column says how thick that rock is in that column. A cell with a core mark is already drilled: its rock is known.

That's all. Every puzzle has exactly one solution, and it can be reached by reasoning alone, with no guessing.

## Model

- Grid `w × h` (v1: 7 × 7). Rows count from the top (row 0 is the surface).
- A column is fully described by a pair `(a, b)` with `1 ≤ a < b ≤ h − 1`: sand fills rows `[0, a)`, clay `[a, b)`, stone `[b, h)`.
- Rule 2 is `|aᵢ − aᵢ₊₁| ≤ 1` and `|bᵢ − bᵢ₊₁| ≤ 1`.
- A solution is the two "boundary lines" `a[]` and `b[]`.

### Clue atoms
- `row`: `{row, rock, count}`: cells of `rock` in `row`.
- `col`: `{col, rock, count}`: thickness of `rock` in `col`.
- `sample`: `{row, col, rock}`: a known cell.

## Solver (`src/solver.js`)

Each column keeps a domain of possible `(a, b)` pairs. Propagation runs to a fixpoint:
- **Unary**: column clues and samples filter their column.
- **Slope**: a pair survives only if both neighbours still hold a pair within ±1 on `a` and `b`.
- **Row counts**: per row clue, count the columns that *must* be that rock and the ones that *can* be. If the musts already fill the count, nobody else can be it. If the cans are exactly the count, all of them must be it.

Two strength levels:
- **plain**: propagation only (easy days).
- **lookahead**: also tries each remaining pair; if propagating that choice hits a contradiction, the pair is removed (harder days). This mirrors a human's "if this were clay here, row 4 would overflow".

A separate `countSolutions(puzzle, limit)` does a full search. Tests use it to prove uniqueness independently of the propagation.

## Generator (`src/generator.js`)

1. Seeded PRNG (mulberry32) from the date.
2. Random solution: two random walks with steps of −1/0/+1 in bounds; reject until `a < b` holds everywhere.
3. Start from *every* clue atom true for that solution, then shuffle them (samples first, so few cells come pre-drilled) and greedily drop each atom whose removal keeps the puzzle solvable at the day's strength level.
4. Score = propagation rounds + lookahead uses. Generate a few candidates per day and pick the one closest to the weekday's target.

All of this runs in the browser at load. It's deterministic, so everyone gets the same puzzle without a server.

## Daily

- Day key = local date `YYYY-MM-DD`. Puzzle `#1` = 2026-12-17.
- Mon–Wed plain; Thu–Sun lookahead allowed.
- Selection v1 (until 2026-12-23): 12 candidates, closest to a target band of solver rounds/lookaheads.
- Selection v2 (from 2026-12-24): deep days are graded by the person-like solver (`src/human.js`): ranges per column, simple explainable steps, and "what if" on range ends. Pick the first of up to 40 candidates that needs 2–4 what-ifs (else the closest to 3). Gentle days are unchanged.
- A date that has been someone's "today" never changes (golden test).

## Play page

- Static: `index.html` + ES modules, no build step, no dependencies, no tracking.
- Paint cells with a brush (sand / clay / stone / erase): tap or drag. Core samples are locked.
- Live feedback: row and column clues dim when met and turn red when overshot. A column whose order breaks rule 1 is flagged.
- Win when the grid matches. Shows time, plus a spoiler-free share line.
- Progress and stats (streak) live in `localStorage`.

## Later (ideas backlog)
- Hints that name the next logical step ("row 3 can only take one more clay…").
- Faults: a vertical crack where the layers shift by a set amount (a new rule for weekend puzzles).
- More rocks (4 layers), bigger grids on Sundays.
- Archive of past days; service worker for offline.
- Difficulty calibration from real solve times (opt-in, local only).
