import { test } from 'node:test';
import assert from 'node:assert/strict';
import { humanSolve, knownCells } from '../src/human.js';
import { generate } from '../src/generator.js';
import { dailyPuzzle, strengthFor } from '../src/daily.js';
import { solutionGrid, solutionColumns } from '../src/model.js';
import { LOOKAHEAD, PLAIN } from '../src/solver.js';

const inRange = (cols, sol) =>
  solutionColumns(sol).every((p, c) => p.every((v, j) => cols[c].lo[j] <= v && v <= cols[c].hi[j]));

test('person-like steps never rule out the real answer', () => {
  for (let seed = 1; seed <= 40; seed++) {
    for (const strength of [PLAIN, LOOKAHEAD]) {
      const { puzzle, solution } = generate(seed, { strength });
      for (const whatIf of [false, true]) {
        const res = humanSolve(puzzle, { whatIf });
        assert.ok(res.ok, `seed ${seed}: contradiction`);
        assert.ok(inRange(res.cols, solution), `seed ${seed}: lost the answer`);
      }
    }
  }
});

test('known cells agree with the answer', () => {
  const { puzzle, solution } = generate(99, { strength: PLAIN });
  const res = humanSolve(puzzle);
  const answer = solutionGrid(solution, puzzle.h);
  knownCells(res.cols, puzzle.h).forEach((row, r) =>
    row.forEach((v, c) => v === -1 || assert.equal(v, answer[r][c])),
  );
});

test('every step comes with a reason', () => {
  const { puzzle } = generate(5, { strength: LOOKAHEAD });
  const res = humanSolve(puzzle, { whatIf: true });
  assert.ok(res.steps.length > 0);
  for (const s of res.steps) assert.ok(s.text && s.rule, JSON.stringify(s));
});

test('a month of dailies is reachable by a person: gentle with plain steps, deep with 1–5 what-ifs', () => {
  const start = Date.UTC(2026, 11, 24);
  for (let i = 0; i < 28; i++) {
    const key = new Date(start + i * 86400000).toISOString().slice(0, 10);
    const { puzzle } = dailyPuzzle(key);
    if (strengthFor(key) === PLAIN) {
      assert.ok(humanSolve(puzzle).solved, `${key} gentle day needs more than plain steps`);
    } else {
      const res = humanSolve(puzzle, { whatIf: true });
      assert.ok(res.solved, `${key} not reachable`);
      assert.ok(res.whatIfs >= 1 && res.whatIfs <= 5, `${key} needs ${res.whatIfs} what-ifs`);
    }
  }
});
