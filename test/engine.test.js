import { test } from 'node:test';
import assert from 'node:assert/strict';
import { columnPairs, isValidSolution, solutionGrid, allClues, CLAY } from '../src/model.js';
import { solve, countSolutions, domainsToSolution, PLAIN, LOOKAHEAD } from '../src/solver.js';
import { generate, randomSolution } from '../src/generator.js';
import { dailyPuzzle, puzzleNumber, strengthFor, dateKey } from '../src/daily.js';
import { mulberry32 } from '../src/rng.js';

test('column pairs keep every layer at least one cell thick', () => {
  const pairs = columnPairs(7);
  assert.equal(pairs.length, 15);
  for (const [a, b] of pairs) assert.ok(a >= 1 && a < b && b <= 6);
});

test('random solutions obey the rules', () => {
  const rng = mulberry32(42);
  for (let i = 0; i < 200; i++) assert.ok(isValidSolution(randomSolution(rng, 7, 7), 7));
});

test('all clues pin down the solution', () => {
  const sol = randomSolution(mulberry32(7), 7, 7);
  const puzzle = { w: 7, h: 7, clues: allClues(sol, 7) };
  const res = solve(puzzle);
  assert.ok(res.solved);
  assert.deepEqual(domainsToSolution(res.domains), sol);
});

test('row clues alone can be ambiguous, and countSolutions sees it', () => {
  // A flat world mirrored is the same; with no clues at all there are many solutions.
  const puzzle = { w: 4, h: 5, clues: { rows: [], cols: [], samples: [] } };
  assert.equal(countSolutions(puzzle, 2).count, 2);
});

for (const strength of [PLAIN, LOOKAHEAD]) {
  test(`generated ${strength} puzzles are unique, logic-solvable and match their solution`, () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { puzzle, solution } = generate(seed, { strength });
      const res = solve(puzzle, strength);
      assert.ok(res.solved, `seed ${seed} not solvable`);
      assert.deepEqual(domainsToSolution(res.domains), solution);
      assert.equal(countSolutions(puzzle, 2).count, 1, `seed ${seed} not unique`);
    }
  });
}

test('generation is deterministic', () => {
  assert.deepEqual(generate(1234), generate(1234));
  assert.deepEqual(dailyPuzzle('2027-01-05'), dailyPuzzle('2027-01-05'));
});

test('daily numbering and weekday strength', () => {
  assert.equal(puzzleNumber('2026-12-17'), 1);
  assert.equal(puzzleNumber('2027-01-01'), 16);
  assert.equal(strengthFor('2026-12-21'), PLAIN); // Monday
  assert.equal(strengthFor('2026-12-17'), LOOKAHEAD); // Thursday
  assert.equal(dateKey(new Date(2026, 0, 5)), '2026-01-05');
});

test('solution grid has sand on top and stone at the bottom', () => {
  const sol = { a: [2, 2, 3], b: [4, 5, 5] };
  const g = solutionGrid(sol, 6);
  assert.deepEqual(g.map((r) => r[0]), [0, 0, CLAY, CLAY, 2, 2]);
});
