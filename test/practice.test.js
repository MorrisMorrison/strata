import test from 'node:test';
import assert from 'node:assert/strict';
import { practicePuzzle, dailyPuzzle, PRACTICE_KINDS } from '../src/daily.js';
import { countSolutions } from '../src/solver.js';
import { isValidSolution } from '../src/model.js';

test('practice puzzles are valid, unique, repeatable and of the asked kind', () => {
  for (const kind of PRACTICE_KINDS) {
    for (const seed of [1, 42, 123456789]) {
      const p = practicePuzzle(kind, seed);
      assert.ok(isValidSolution(p.solution, p.puzzle.h, p.puzzle.faults ?? []), `${kind}-${seed} valid`);
      assert.equal(countSolutions(p.puzzle, 2).count, 1, `${kind}-${seed} unique`);
      assert.equal(!!p.puzzle.faults, kind === 'fault');
      assert.equal(p.strength, kind === 'gentle' ? 'plain' : 'lookahead');
      assert.deepEqual(practicePuzzle(kind, seed).puzzle, p.puzzle, 'same seed, same puzzle');
    }
  }
});

test('practice never hands out a daily puzzle', () => {
  const daily = new Set();
  const start = Date.UTC(2026, 11, 17);
  for (let i = 0; i < 30; i++) daily.add(JSON.stringify(dailyPuzzle(new Date(start + i * 864e5).toISOString().slice(0, 10)).solution));
  for (let seed = 0; seed < 30; seed++) assert.ok(!daily.has(JSON.stringify(practicePuzzle('deep', seed).solution)));
});
