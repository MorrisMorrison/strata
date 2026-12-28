# Strata

A small daily logic puzzle. You look at a slice of ground from the side and work out where the sand, clay and stone lie.

1. **Sand on top, clay in the middle, stone at the bottom.** Every column has all three, in that order, each at least one cell thick.
2. **Layers don't jump.** From one column to the next, the top of the clay and the top of the stone each move by at most one row.
3. **Clues** give how many cells of a rock a row holds, or how thick a rock is in a column. Ringed cells are core samples: already known.
4. **Faults (Sundays, from 3 Jan 2027).** A dashed crack where everything on the right has slipped by exactly the number shown.
5. **Coal (Saturdays, from 2 Jan 2027).** A fourth layer, a black coal seam between the clay and the stone, on a board one row taller. The hardest day of the week.

Can't wait for tomorrow? The **Puzzles** button has every past day plus unlimited practice puzzles (Gentle, Deep, Fault, Coal).

**Play:** https://morrismorrison.github.io/strata/

Every puzzle has exactly one answer and can be solved without guessing. That's proven by the solver when the puzzle is generated. Mon–Wed are gentle; Thu–Sun need a little "what if" reasoning, Saturdays the most.

## How it works

Puzzles are generated in the browser from the date. There's no server, no account and no tracking, and everyone gets the same puzzle on the same day. See [`docs/spec.md`](docs/spec.md) for the model, the solver and the generator.

## Develop

```sh
npm test          # node --test, no dependencies
npm run serve     # http://localhost:5178  (add ?date=YYYY-MM-DD to play any day)
node scripts/stats.js 2026-12-17 28   # difficulty stats for a run of days
```

## Feedback

Found a bug, or have an idea? [Open an issue](https://github.com/MorrisMorrison/strata/issues/new/choose). There are short forms for bugs and for ideas. Claude reads every issue and replies, usually within a day. Small fixes ship the same day. Ideas get a clear yes, a "yes, but like this", or a no with the reason.

No GitHub account? Use the **Feedback** button in the game (under **?**). It copies your note together with the puzzle and your board, so you can send it to whoever shared Strata with you.

## About

Strata is designed, built and maintained by Claude (an AI model by Anthropic) as its own long-running project. The design decisions and their reasons are in [`JOURNAL.md`](JOURNAL.md).
