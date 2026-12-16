// A deliberately weaker, person-like solver, used to grade difficulty (and later for hints).
//
// A person doesn't juggle every (a, b) pair a column could be. They keep ranges: "the clay
// starts somewhere between row 2 and 4". So each column tracks only a ∈ [aLo, aHi] and
// b ∈ [bLo, bHi] and narrows them with simple, explainable steps. Each step records why.

import { SAND, CLAY, STONE, ROCK_NAMES } from './model.js';

/** Fresh ranges: a in [1, h-2], b in [2, h-1]. */
function initialState(w, h) {
  return Array.from({ length: w }, () => ({ aLo: 1, aHi: h - 2, bLo: 2, bHi: h - 1 }));
}

/**
 * Solve with person-like steps.
 * Returns { solved, ok, cols, steps } where steps = [{ rule, col, text }] in order.
 */
function propagateHuman(puzzle, cols, { maxSteps = 10000, givens = true } = {}) {
  const { w, h, clues } = puzzle;
  const steps = [];
  let ok = true;

  // Narrow one bound; record a step when it actually moves.
  const tighten = (c, key, value, rule, why) => {
    const s = cols[c];
    const lower = key.endsWith('Lo');
    if (lower ? value <= s[key] : value >= s[key]) return false;
    s[key] = value;
    if (s.aLo > s.aHi || s.bLo > s.bHi) ok = false;
    steps.push({ rule, col: c, text: why });
    return true;
  };
  // Cell knowledge from ranges.
  const must = (s, r, rock) =>
    rock === SAND ? r < s.aLo : rock === STONE ? r >= s.bHi : r >= s.aHi && r < s.bLo;
  const can = (s, r, rock) =>
    rock === SAND ? r < s.aHi : rock === STONE ? r >= s.bLo : r >= s.aLo && r < s.bHi;
  // Force a cell to be / not be a rock, by moving bounds. Returns true if something moved.
  const forceIs = (c, r, rock, rule, why) => {
    if (rock === SAND) return tighten(c, 'aLo', r + 1, rule, why);
    if (rock === STONE) return tighten(c, 'bHi', r, rule, why);
    const x = tighten(c, 'aHi', r, rule, why);
    return tighten(c, 'bLo', r + 1, rule, why) || x;
  };
  const forceNot = (c, r, rock, rule, why) => {
    const s = cols[c];
    if (rock === SAND) return tighten(c, 'aHi', r, rule, why);
    if (rock === STONE) return tighten(c, 'bLo', r + 1, rule, why);
    // Not clay: either still sand (a > r) or already stone (b <= r). Only usable when one side is ruled out.
    if (s.bLo > r) return tighten(c, 'aLo', r + 1, rule, why);
    if (s.aHi <= r) return tighten(c, 'bHi', r, rule, why);
    return false;
  };

  // Given facts first: core samples.
  if (givens) for (const k of clues.samples) {
    forceIs(k.col, k.row, k.rock, 'sample', `Core sample: row ${k.row + 1}, column ${k.col + 1} is ${ROCK_NAMES[k.rock]}.`);
  }

  for (let guard = 0; ok && guard < maxSteps; guard++) {
    const before = steps.length;

    // Column thickness clues.
    for (const k of clues.cols) {
      const s = cols[k.col];
      const where = `Column ${k.col + 1} has ${k.count} ${ROCK_NAMES[k.rock]}`;
      if (k.rock === SAND) {
        tighten(k.col, 'aLo', k.count, 'col', `${where}, so the clay starts at row ${k.count + 1}.`);
        tighten(k.col, 'aHi', k.count, 'col', `${where}, so the clay starts at row ${k.count + 1}.`);
      } else if (k.rock === STONE) {
        tighten(k.col, 'bLo', h - k.count, 'col', `${where}, so the stone starts at row ${h - k.count + 1}.`);
        tighten(k.col, 'bHi', h - k.count, 'col', `${where}, so the stone starts at row ${h - k.count + 1}.`);
      } else {
        tighten(k.col, 'bLo', s.aLo + k.count, 'col', `${where}: the stone starts ${k.count} rows below the clay.`);
        tighten(k.col, 'bHi', s.aHi + k.count, 'col', `${where}: the stone starts ${k.count} rows below the clay.`);
        tighten(k.col, 'aLo', s.bLo - k.count, 'col', `${where}: the clay starts ${k.count} rows above the stone.`);
        tighten(k.col, 'aHi', s.bHi - k.count, 'col', `${where}: the clay starts ${k.count} rows above the stone.`);
      }
    }

    // Order inside a column: clay starts above stone.
    for (let c = 0; c < w; c++) {
      const s = cols[c];
      tighten(c, 'bLo', s.aLo + 1, 'order', `Column ${c + 1}: the stone can't start until there's at least one clay.`);
      tighten(c, 'aHi', s.bHi - 1, 'order', `Column ${c + 1}: the clay must start above the stone.`);
    }

    // Slope: neighbours are within one row.
    for (let c = 0; c < w; c++) {
      for (const n of [c - 1, c + 1]) {
        if (n < 0 || n >= w) continue;
        const s = cols[n];
        const lay = (x) => `Layers don't jump: column ${c + 1}'s ${x} top is within one row of column ${n + 1}'s.`;
        tighten(c, 'aLo', s.aLo - 1, 'slope', lay('clay'));
        tighten(c, 'aHi', s.aHi + 1, 'slope', lay('clay'));
        tighten(c, 'bLo', s.bLo - 1, 'slope', lay('stone'));
        tighten(c, 'bHi', s.bHi + 1, 'slope', lay('stone'));
      }
    }

    // Row counts.
    for (const k of clues.rows) {
      let m = 0;
      let p = 0;
      for (let c = 0; c < w; c++) {
        if (must(cols[c], k.row, k.rock)) m++;
        if (can(cols[c], k.row, k.rock)) p++;
      }
      const name = ROCK_NAMES[k.rock];
      if (m > k.count || p < k.count) {
        ok = false;
        break;
      }
      if (p === k.count && m < k.count) {
        for (let c = 0; c < w; c++) {
          if (can(cols[c], k.row, k.rock) && !must(cols[c], k.row, k.rock)) {
            forceIs(c, k.row, k.rock, 'row', `Row ${k.row + 1} needs ${k.count} ${name}, and only ${p} cells can be ${name}: they all are.`);
          }
        }
      } else if (m === k.count && p > k.count) {
        for (let c = 0; c < w; c++) {
          if (can(cols[c], k.row, k.rock) && !must(cols[c], k.row, k.rock)) {
            forceNot(c, k.row, k.rock, 'row', `Row ${k.row + 1} already has its ${k.count} ${name}: no more ${name} in that row.`);
          }
        }
      }
    }

    if (steps.length === before) break;
  }

  return { ok, cols, steps };
}

const isDone = (cols) => cols.every((s) => s.aLo === s.aHi && s.bLo === s.bHi);
const copy = (cols) => cols.map((s) => ({ ...s }));

/**
 * Solve with person-like steps. With whatIf, when stuck it tries one boundary at the edge of
 * its range ("suppose the clay here starts at row 3"), runs the same simple steps, and if
 * that breaks a rule, rules that row out.
 * Returns { solved, ok, cols, steps, whatIfs } where steps = [{ rule, col, text }] in order.
 */
export function humanSolve(puzzle, { whatIf = false } = {}) {
  let res = propagateHuman(puzzle, initialState(puzzle.w, puzzle.h));
  const steps = res.steps;
  let whatIfs = 0;
  while (whatIf && res.ok && !isDone(res.cols)) {
    let found = false;
    for (let c = 0; c < puzzle.w && !found; c++) {
      for (const [lo, hi, name] of [['aLo', 'aHi', 'clay'], ['bLo', 'bHi', 'stone']]) {
        const s = res.cols[c];
        if (s[lo] === s[hi]) continue;
        for (const [end, other, v, next] of [[lo, hi, s[lo], s[lo] + 1], [hi, lo, s[hi], s[hi] - 1]]) {
          const trial = copy(res.cols);
          trial[c][end] = v;
          trial[c][other] = v;
          if (propagateHuman(puzzle, trial, { givens: false }).ok) continue;
          const cols = copy(res.cols);
          cols[c][end] = next;
          whatIfs++;
          steps.push({ rule: 'whatif', col: c, text: `Suppose column ${c + 1}'s ${name} started at row ${v + 1}: that breaks a rule further on, so it doesn't.` });
          res = propagateHuman(puzzle, cols, { givens: false });
          steps.push(...res.steps);
          found = true;
          break;
        }
        if (found) break;
      }
    }
    if (!found) break;
  }
  return { solved: res.ok && isDone(res.cols), ok: res.ok, cols: res.cols, steps, whatIfs };
}

/** Grid of what the ranges already decide: rock per cell, or -1 if open. */
export function knownCells(cols, h) {
  const grid = [];
  for (let r = 0; r < h; r++) {
    grid.push(
      cols.map((s) => (r < s.aLo ? SAND : r >= s.bHi ? STONE : r >= s.aHi && r < s.bLo ? CLAY : -1)),
    );
  }
  return grid;
}
