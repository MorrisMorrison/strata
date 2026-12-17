// A deliberately weaker, person-like solver, used to grade difficulty (and later for hints).
//
// A person doesn't juggle every (a, b) pair a column could be. They keep ranges: "the clay
// starts somewhere between row 2 and 4". So each column tracks only a ∈ [aLo, aHi] and
// b ∈ [bLo, bHi] and narrows them with simple, explainable steps. Each step records why.

import { SAND, CLAY, STONE, ROCK_NAMES, faultAt } from './model.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const cellOf = (s, r) => (r < s.aLo ? SAND : r >= s.bHi ? STONE : r >= s.aHi && r < s.bLo ? CLAY : -1);

/** Fresh ranges: a in [1, h-2], b in [2, h-1]. */
function initialState(w, h) {
  return Array.from({ length: w }, () => ({ aLo: 1, aHi: h - 2, bLo: 2, bHi: h - 1 }));
}

/**
 * Solve with person-like steps.
 * Returns { solved, ok, cols, steps } where steps = [{ rule, col, text }] in order.
 */
function propagateHuman(puzzle, cols, { maxSteps = 10000, givens = true, painted = [] } = {}) {
  const { w, h, clues } = puzzle;
  const steps = [];
  let ok = true;
  let broken = null; // what went wrong, in words, when ok turns false

  // Narrow one bound; record a step when it actually moves.
  const tighten = (c, key, value, rule, why) => {
    const s = cols[c];
    const lower = key.endsWith('Lo');
    if (lower ? value <= s[key] : value >= s[key]) return false;
    const before = Array.from({ length: h }, (_, r) => cellOf(s, r));
    s[key] = value;
    if (ok && (s.aLo > s.aHi || s.bLo > s.bHi)) {
      ok = false;
      broken = `column ${c + 1}'s ${s.aLo > s.aHi ? 'clay' : 'stone'} would have nowhere left to start`;
    }
    const cells = [];
    if (ok) for (let r = 0; r < h; r++) if (before[r] === -1 && cellOf(s, r) !== -1) cells.push([r, c, cellOf(s, r)]);
    steps.push({ rule, col: c, text: why, cells });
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

  if (givens) for (const [r, c, rock] of painted) {
    const where = `Column ${c + 1}: you have ${ROCK_NAMES[rock]} in row ${r + 1}`;
    const why =
      rock === SAND ? `${where}, so everything above it is sand too.`
      : rock === STONE ? `${where}, so everything below it is stone too.`
      : `${where}, so above it is no stone and below it no sand.`;
    forceIs(c, r, rock, 'painted', why);
  }

  for (let guard = 0; ok && guard < maxSteps; guard++) {
    const before = steps.length;

    // Column thickness clues.
    for (const k of clues.cols) {
      const s = cols[k.col];
      const where = `Column ${k.col + 1} has ${k.count} ${ROCK_NAMES[k.rock]}`;
      if (k.rock === SAND) {
        const why = `${where}: the top ${k.count} cells are sand, and the one below isn't.`;
        tighten(k.col, 'aLo', k.count, 'col', why);
        tighten(k.col, 'aHi', k.count, 'col', why);
      } else if (k.rock === STONE) {
        const why = `${where}: the bottom ${k.count} cells are stone, and the one above isn't.`;
        tighten(k.col, 'bLo', h - k.count, 'col', why);
        tighten(k.col, 'bHi', h - k.count, 'col', why);
      } else {
        const down = `${where}: the stone starts ${plural(k.count, 'row')} below where the clay starts.`;
        const up = `${where}: the clay starts ${plural(k.count, 'row')} above where the stone starts.`;
        tighten(k.col, 'bLo', s.aLo + k.count, 'col', down);
        tighten(k.col, 'bHi', s.aHi + k.count, 'col', down);
        tighten(k.col, 'aLo', s.bLo - k.count, 'col', up);
        tighten(k.col, 'aHi', s.bHi - k.count, 'col', up);
      }
    }

    // Order inside a column: clay starts above stone.
    for (let c = 0; c < w; c++) {
      const s = cols[c];
      tighten(c, 'bLo', s.aLo + 1, 'order', `Column ${c + 1}: right below the sand there's always at least one clay.`);
      tighten(c, 'aHi', s.bHi - 1, 'order', `Column ${c + 1}: right above the stone there's always at least one clay.`);
    }

    // Slope: neighbours are within one row. Across a fault: exactly the fault's shift.
    for (let c = 0; c < w; c++) {
      for (const n of [c - 1, c + 1]) {
        if (n < 0 || n >= w) continue;
        const s = cols[n];
        // Shift from column n to column c (positive: c sits lower).
        const fault = n < c ? faultAt(puzzle.faults, n) : faultAt(puzzle.faults, c);
        if (fault != null) {
          const d = n < c ? fault : -fault;
          const side = n < c ? 'right' : 'left';
          const how = Math.abs(fault) === 1 ? '1 row' : `${Math.abs(fault)} rows`;
          const dir = fault > 0 ? 'lower' : 'higher';
          const crack = `The fault between columns ${Math.min(c, n) + 1} and ${Math.max(c, n) + 1}: the right side sits exactly ${how} ${dir}`;
          const exact = (x, lo, hi) => {
            const at = lo === hi ? `starts at row ${lo + 1}` : `starts somewhere in rows ${lo + 1}–${hi + 1}`;
            const us = lo === hi ? `at row ${lo + d + 1}` : `somewhere in rows ${lo + d + 1}–${hi + d + 1}`;
            return `${crack}. Column ${n + 1}'s ${x} ${at}, so column ${c + 1}'s (${side} side) starts ${us}.`;
          };
          const clayWhy = exact('clay', s.aLo, s.aHi);
          const stoneWhy = exact('stone', s.bLo, s.bHi);
          tighten(c, 'aLo', s.aLo + d, 'fault', clayWhy);
          tighten(c, 'aHi', s.aHi + d, 'fault', clayWhy);
          tighten(c, 'bLo', s.bLo + d, 'fault', stoneWhy);
          tighten(c, 'bHi', s.bHi + d, 'fault', stoneWhy);
          continue;
        }
        // Rows are 1-based in text. "Below" = a higher row number.
        const lay = (x, lo, hi, side) => {
          const them = lo === hi ? `starts at row ${lo + 1}` : side === 'lo' ? `starts at row ${lo + 1} or below` : `starts at row ${hi + 1} or above`;
          const us = side === 'lo' ? `row ${lo} or below` : `row ${hi + 2} or above`;
          return `Layers don't jump: column ${n + 1}'s ${x} ${them}, so column ${c + 1}'s ${x} starts at ${us}.`;
        };
        tighten(c, 'aLo', s.aLo - 1, 'slope', lay('clay', s.aLo, s.aHi, 'lo'));
        tighten(c, 'aHi', s.aHi + 1, 'slope', lay('clay', s.aLo, s.aHi, 'hi'));
        tighten(c, 'bLo', s.bLo - 1, 'slope', lay('stone', s.bLo, s.bHi, 'lo'));
        tighten(c, 'bHi', s.bHi + 1, 'slope', lay('stone', s.bLo, s.bHi, 'hi'));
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
        broken =
          m > k.count
            ? k.count === 0
              ? `row ${k.row + 1} would get some ${name}, but it has none`
              : `row ${k.row + 1} would get more than its ${k.count} ${name}`
            : `row ${k.row + 1} couldn't get its ${k.count} ${name}`;
        break;
      }
      if (p === k.count && m < k.count) {
        for (let c = 0; c < w; c++) {
          if (can(cols[c], k.row, k.rock) && !must(cols[c], k.row, k.rock)) {
            forceIs(c, k.row, k.rock, 'row', `Row ${k.row + 1} needs ${k.count} ${name}, and only ${plural(p, 'cell')} can be ${name}: ${p === 1 ? 'it is' : 'they all are'}.`);
          }
        }
      } else if (m === k.count && p > k.count) {
        for (let c = 0; c < w; c++) {
          if (can(cols[c], k.row, k.rock) && !must(cols[c], k.row, k.rock)) {
            forceNot(c, k.row, k.rock, 'row', k.count === 0 ? `Row ${k.row + 1} has no ${name}.` : `Row ${k.row + 1} already has its ${k.count} ${name}: no more ${name} in that row.`);
          }
        }
      }
    }

    if (steps.length === before) break;
  }

  return { ok, cols, steps, broken };
}

const isDone = (cols) => cols.every((s) => s.aLo === s.aHi && s.bLo === s.bHi);
const copy = (cols) => cols.map((s) => ({ ...s }));

/**
 * Solve with person-like steps. With whatIf, when stuck it tries one boundary at the edge of
 * its range ("suppose the clay here starts at row 3"), runs the same simple steps, and if
 * that breaks a rule, rules that row out.
 * Returns { solved, ok, cols, steps, whatIfs } where steps = [{ rule, col, text }] in order.
 */
export function humanSolve(puzzle, { whatIf = false, painted = [] } = {}) {
  let res = propagateHuman(puzzle, initialState(puzzle.w, puzzle.h), { painted });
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
          const tried = propagateHuman(puzzle, trial, { givens: false });
          if (tried.ok) continue;
          const cols = copy(res.cols);
          cols[c][end] = next;
          whatIfs++;
          const cells = [];
          for (let r = 0; r < puzzle.h; r++) {
            if (cellOf(res.cols[c], r) === -1 && cellOf(cols[c], r) !== -1) cells.push([r, c, cellOf(cols[c], r)]);
          }
          const instead = end === lo ? `at row ${v + 2} or below` : `at row ${v} or above`;
          const then = tried.steps.length <= 1 ? 'Then' : 'Following the rules from there';
          steps.push({
            rule: 'whatif',
            col: c,
            cells,
            text: `Suppose column ${c + 1}'s ${name} started at row ${v + 1}. ${then}, ${tried.broken ?? 'something would break'}. So it starts ${instead}.`,
          });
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
  return Array.from({ length: h }, (_, r) => cols.map((s) => cellOf(s, r)));
}

/**
 * The next hint for a player's grid (grid[r][c] = rock or -1), given the true answer.
 * Returns one of:
 *  { kind: 'mistake', col, text }                 a painted cell is wrong (names the column only)
 *  { kind: 'step', cells: [[r, c, rock]], text }  the first person-sized step that decides an empty cell
 *  { kind: 'none', text }                          nothing left to deduce (grid complete)
 */
export function nextHint(puzzle, grid, answer) {
  const { w, h } = puzzle;
  for (let c = 0; c < w; c++) {
    for (let r = 0; r < h; r++) {
      if (grid[r][c] !== -1 && grid[r][c] !== answer[r][c]) {
        return { kind: 'mistake', col: c, text: `Something in column ${c + 1} isn't right yet. Take another look there.` };
      }
    }
  }
  const painted = [];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (grid[r][c] !== -1) painted.push([r, c, grid[r][c]]);
  const res = humanSolve(puzzle, { whatIf: true, painted });
  const isFresh = ([r, c]) => grid[r][c] === -1;
  for (let i = 0; i < res.steps.length; i++) {
    const step = res.steps[i];
    if (!(step.cells ?? []).some(isFresh)) continue;
    // One deduction can move several bounds; steps with the same sentence belong together.
    const cells = [];
    for (let j = i; j < res.steps.length && res.steps[j].text === step.text; j++) {
      for (const cell of res.steps[j].cells ?? []) if (isFresh(cell)) cells.push(cell);
    }
    return { kind: 'step', cells, text: step.text };
  }
  return { kind: 'none', text: 'Nothing left to work out. Fill in the rest!' };
}
