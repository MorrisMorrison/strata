import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../src/generator.js';
import { solve, countSolutions, domainsToSolution, LOOKAHEAD } from '../src/solver.js';
import { humanSolve, nextHint } from '../src/human.js';
import { isValidSolution, linked, faultAt, solutionGrid, SAND, STONE } from '../src/model.js';
import { dailyPuzzle, hasFault } from '../src/daily.js';

test('a fault means an exact shift, not a slope', () => {
  assert.ok(linked([2, 4], [4, 6], 2));
  assert.ok(!linked([2, 4], [3, 5], 2)); // within one row, but not the fault's shift
  assert.ok(linked([2, 4], [3, 5], null));
  assert.equal(faultAt([{ col: 2, shift: -1 }], 2), -1);
  assert.equal(faultAt([{ col: 2, shift: -1 }], 3), null);
  assert.ok(!isValidSolution({ a: [2, 3], b: [4, 5] }, 7, [{ col: 0, shift: 2 }]));
  assert.ok(isValidSolution({ a: [2, 4], b: [3, 5] }, 7, [{ col: 0, shift: 2 }]));
});

test('fault puzzles are valid, unique and reachable by a person', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const { puzzle, solution } = generate(seed, { strength: LOOKAHEAD, fault: true });
    assert.equal(puzzle.faults.length, 1);
    assert.ok(isValidSolution(solution, puzzle.h, puzzle.faults), `seed ${seed}`);
    const res = solve(puzzle, LOOKAHEAD);
    assert.deepEqual(domainsToSolution(res.domains), solution);
    assert.equal(countSolutions(puzzle).count, 1, `seed ${seed} not unique`);
    const hu = humanSolve(puzzle, { whatIf: true });
    assert.ok(hu.solved, `seed ${seed} not reachable by a person`);
  }
});

test('fault-free generation is untouched by the fault option', () => {
  assert.deepEqual(generate(42, { strength: LOOKAHEAD }), generate(42, { strength: LOOKAHEAD, fault: false }));
  assert.ok(!('faults' in generate(42).puzzle));
});

test('faults come on Sundays from 2027-01-03 only', () => {
  assert.ok(!hasFault('2026-12-27'));
  assert.ok(!hasFault('2027-01-02'));
  assert.ok(hasFault('2027-01-03'));
  assert.ok(!hasFault('2027-01-04'));
  assert.ok(dailyPuzzle('2027-01-10').puzzle.faults);
  assert.ok(!dailyPuzzle('2027-01-09').puzzle.faults);
});

test('hints alone finish fault Sundays, and name the fault', () => {
  for (let i = 0; i < 8; i++) {
    const key = new Date(Date.UTC(2027, 0, 3 + 7 * i)).toISOString().slice(0, 10);
    const { puzzle, solution } = dailyPuzzle(key);
    const answer = solutionGrid(solution, puzzle.h);
    const grid = Array.from({ length: puzzle.h }, (_, r) => Array(puzzle.w).fill(r === 0 ? SAND : r === puzzle.h - 1 ? STONE : -1));
    for (const s of puzzle.clues.samples) grid[s.row][s.col] = s.rock;
    let sawFault = false;
    for (let n = 0; grid.some((row) => row.includes(-1)); n++) {
      const hint = nextHint(puzzle, grid, answer);
      assert.equal(hint.kind, 'step', `${key} stuck`);
      if (hint.text.startsWith('The fault')) sawFault = true;
      for (const [r, c, rock] of hint.cells) {
        assert.equal(rock, answer[r][c], `${key}: wrong hint`);
        grid[r][c] = rock;
      }
      assert.ok(n < 200);
    }
    assert.ok(sawFault, `${key}: no hint ever used the fault`);
  }
});
