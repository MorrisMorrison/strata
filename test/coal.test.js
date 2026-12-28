// Coal: a fourth layer (a seam between clay and stone) on Saturdays and in practice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyPuzzle, practicePuzzle, hasCoal, COAL_FROM, parseCode, practiceCode } from '../src/daily.js';
import { humanSolve, nextHint } from '../src/human.js';
import { countSolutions, solve, LOOKAHEAD } from '../src/solver.js';
import { solutionGrid, layersOf, isValidSolution, columnPairs, COAL, COAL_LAYERS, SAND, STONE } from '../src/model.js';

const saturdays = (n) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2027, 0, 2) + i * 7 * 864e5).toISOString().slice(0, 10));

test('coal starts on a Saturday in the future, only on Saturdays', () => {
  assert.equal(new Date(COAL_FROM + 'T00:00Z').getUTCDay(), 6);
  assert.ok(!hasCoal('2026-12-26'), 'a Saturday before the switch stays as it was');
  assert.ok(hasCoal('2027-01-02'));
  assert.ok(!hasCoal('2027-01-01') && !hasCoal('2027-01-03'));
  assert.ok(!dailyPuzzle('2027-01-03').puzzle.layers, 'Sundays stay three-layer faults');
});

test('four-layer columns: every layer at least one cell thick', () => {
  const cols = columnPairs(8, 4);
  assert.equal(cols.length, 35); // choose 3 of the 7 inner row boundaries
  for (const p of cols) assert.ok(p[0] >= 1 && p[0] < p[1] && p[1] < p[2] && p[2] <= 7);
  assert.deepEqual(columnPairs(7), columnPairs(7, 3));
});

test('coal Saturdays: valid, unique, and reachable by reasoning with 3–8 what-ifs', () => {
  for (const key of saturdays(12)) {
    const { puzzle, solution } = dailyPuzzle(key);
    assert.deepEqual(puzzle.layers, COAL_LAYERS, key);
    assert.equal(puzzle.h, 8, key);
    assert.ok(isValidSolution(solution, puzzle.h), key);
    assert.equal(countSolutions(puzzle).count, 1, `${key}: not unique`);
    assert.ok(solve(puzzle, LOOKAHEAD).solved, key);
    const hu = humanSolve(puzzle, { whatIf: true });
    assert.ok(hu.solved, `${key}: a person couldn't finish it`);
    assert.ok(hu.whatIfs >= 3 && hu.whatIfs <= 8, `${key}: ${hu.whatIfs} what-ifs`);
  }
});

test('following only hints solves coal puzzles, and the hints talk about coal', () => {
  let coalWords = 0;
  for (const p of [...saturdays(4).map(dailyPuzzle), practicePuzzle('coal', 1), practicePuzzle('coal', 2)]) {
    const { puzzle, solution } = p;
    const answer = solutionGrid(solution, puzzle.h, layersOf(puzzle));
    assert.ok(answer.some((row) => row.includes(COAL)));
    const grid = Array.from({ length: puzzle.h }, (_, r) => Array(puzzle.w).fill(r === 0 ? SAND : r === puzzle.h - 1 ? STONE : -1));
    for (const s of puzzle.clues.samples) grid[s.row][s.col] = s.rock;
    for (let n = 0; grid.some((row) => row.includes(-1)); n++) {
      const hint = nextHint(puzzle, grid, answer);
      assert.equal(hint.kind, 'step', `${p.key}: stuck`);
      if (/coal/.test(hint.text)) coalWords++;
      assert.ok(!hint.text.includes('something would break'), hint.text);
      for (const [r, c, rock] of hint.cells) {
        assert.equal(rock, answer[r][c], `${p.key}: wrong rock`);
        grid[r][c] = rock;
      }
      assert.ok(n < 300);
    }
  }
  assert.ok(coalWords > 10, `only ${coalWords} hints mention coal`);
});

test('coal practice: its own seed space, codes C-<seed>, never a Saturday', () => {
  const p = practicePuzzle('coal', 482193);
  assert.equal(p.key, 'practice-coal-482193');
  assert.equal(practiceCode('coal', 482193), 'C-482193');
  assert.deepEqual(parseCode('c-482193'), { practice: { kind: 'coal', seed: 482193 } });
  assert.deepEqual(parseCode('coal 7'), { practice: { kind: 'coal', seed: 7 } });
  assert.deepEqual(practicePuzzle('coal', 482193).puzzle, p.puzzle, 'repeatable');
  const sats = new Set(saturdays(8).map((k) => JSON.stringify(dailyPuzzle(k).puzzle)));
  for (let s = 1; s <= 8; s++) assert.ok(!sats.has(JSON.stringify(practicePuzzle('coal', s).puzzle)));
});
