import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextHint } from '../src/human.js';
import { dailyPuzzle } from '../src/daily.js';
import { solutionGrid, layersOf, SAND, STONE } from '../src/model.js';

const startGrid = (puzzle) => {
  const g = Array.from({ length: puzzle.h }, (_, r) =>
    Array(puzzle.w).fill(r === 0 ? SAND : r === puzzle.h - 1 ? STONE : -1),
  );
  for (const s of puzzle.clues.samples) g[s.row][s.col] = s.rock;
  return g;
};

test('following only hints solves every daily for six weeks', () => {
  const start = Date.UTC(2026, 11, 17);
  for (let i = 0; i < 42; i++) {
    const key = new Date(start + i * 86400000).toISOString().slice(0, 10);
    const { puzzle, solution } = dailyPuzzle(key);
    const answer = solutionGrid(solution, puzzle.h, layersOf(puzzle));
    const grid = startGrid(puzzle);
    let hints = 0;
    while (grid.some((row) => row.includes(-1))) {
      const hint = nextHint(puzzle, grid, answer);
      assert.equal(hint.kind, 'step', `${key}: stuck with an unfinished grid`);
      assert.ok(hint.text.length > 10);
      for (const [r, c, rock] of hint.cells) {
        assert.equal(rock, answer[r][c], `${key}: hint says the wrong rock`);
        grid[r][c] = rock;
      }
      assert.ok(++hints < 200, `${key}: too many hints`);
    }
    assert.equal(nextHint(puzzle, grid, answer).kind, 'none');
  }
});

test('a wrong cell gets a column-level nudge, not the answer', () => {
  const { puzzle, solution } = dailyPuzzle('2026-12-21');
  const answer = solutionGrid(solution, puzzle.h, layersOf(puzzle));
  const grid = startGrid(puzzle);
  const r = 3;
  const c = 4;
  grid[r][c] = (answer[r][c] + 1) % 3;
  const hint = nextHint(puzzle, grid, answer);
  assert.equal(hint.kind, 'mistake');
  assert.equal(hint.col, c);
  assert.ok(!('cells' in hint));
});

test('hints build on what the player painted', () => {
  const { puzzle, solution } = dailyPuzzle('2026-12-22');
  const answer = solutionGrid(solution, puzzle.h, layersOf(puzzle));
  const grid = startGrid(puzzle);
  // Paint a stone cell high up in a column; the hint should be able to use it.
  const c = solution.b.indexOf(Math.min(...solution.b));
  grid[solution.b[c]][c] = STONE;
  const hint = nextHint(puzzle, grid, answer);
  assert.equal(hint.kind, 'step');
  for (const [r, cc] of hint.cells) assert.equal(grid[r][cc], -1, 'hint points at an already painted cell');
});

test('every what-if hint names the rule that breaks', async () => {
  const { humanSolve } = await import('../src/human.js');
  const start = Date.UTC(2026, 11, 17);
  let seen = 0;
  for (let i = 0; i < 70; i++) {
    const key = new Date(start + i * 86400000).toISOString().slice(0, 10);
    for (const s of humanSolve(dailyPuzzle(key).puzzle, { whatIf: true }).steps) {
      if (s.rule !== 'whatif') continue;
      seen++;
      assert.ok(!s.text.includes('something would break'), `${key}: ${s.text}`);
      assert.match(s.text, /^Suppose column \d+'s (clay|coal|stone) started at row \d+\. .*(row \d+|column \d+).* So it starts at row \d+ or (below|above)\.$/);
    }
  }
  assert.ok(seen > 50, `only ${seen} what-ifs checked`);
});
