// A deliberately weaker, person-like solver, used to grade difficulty (and later for hints).
//
// A person doesn't juggle every (a, b) pair a column could be. They keep ranges: "the clay
// starts somewhere between row 2 and 4". So each column tracks, for every boundary j (where layer j+1
// starts), a range lo[j]..hi[j] and narrows them with simple, explainable steps. Each step records why.

import { ROCK_NAMES, faultAt, layersOf } from './model.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const orList = (names) => names.join(' or ');

/** The rock a column's ranges already decide for row r, or -1 if it's still open. */
function cellOf(s, r, L) {
  const n = L.length;
  for (let i = 0; i < n; i++) {
    if ((i === 0 || s.hi[i - 1] <= r) && (i === n - 1 || r < s.lo[i])) return L[i];
  }
  return -1;
}

/** Fresh ranges: boundary j in [j + 1, h - n + 1 + j] (room for every layer to be 1 thick). */
function initialState(w, h, n) {
  return Array.from({ length: w }, () => ({
    lo: Array.from({ length: n - 1 }, (_, j) => j + 1),
    hi: Array.from({ length: n - 1 }, (_, j) => h - n + 1 + j),
  }));
}

/**
 * Solve with person-like steps.
 * Returns { ok, cols, steps, broken } where steps = [{ rule, col, text, cells }] in order.
 */
function propagateHuman(puzzle, cols, { maxSteps = 10000, givens = true, painted = [] } = {}) {
  const { w, h, clues } = puzzle;
  const L = layersOf(puzzle);
  const n = L.length;
  const name = (i) => ROCK_NAMES[L[i]]; // layer i's rock
  const starts = (j) => name(j + 1); // boundary j is where layer j+1 starts
  const index = (rock) => L.indexOf(rock);
  const steps = [];
  let ok = true;
  let broken = null; // what went wrong, in words, when ok turns false

  // Narrow one bound (side 'lo' or 'hi' of boundary j); record a step when it actually moves.
  const tighten = (c, j, side, value, rule, why) => {
    const s = cols[c];
    if (side === 'lo' ? value <= s.lo[j] : value >= s.hi[j]) return false;
    const before = Array.from({ length: h }, (_, r) => cellOf(s, r, L));
    s[side][j] = value;
    if (ok) {
      const bad = s.lo.findIndex((v, k) => v > s.hi[k]);
      if (bad >= 0) {
        ok = false;
        broken = `column ${c + 1}'s ${starts(bad)} would have nowhere left to start`;
      }
    }
    const cells = [];
    if (ok) for (let r = 0; r < h; r++) if (before[r] === -1 && cellOf(s, r, L) !== -1) cells.push([r, c, cellOf(s, r, L)]);
    steps.push({ rule, col: c, text: why, cells });
    return true;
  };
  // Cell knowledge from ranges.
  const must = (s, r, rock) => {
    const i = index(rock);
    return (i === 0 || s.hi[i - 1] <= r) && (i === n - 1 || r < s.lo[i]);
  };
  const can = (s, r, rock) => {
    const i = index(rock);
    return (i === 0 || s.lo[i - 1] <= r) && (i === n - 1 || r < s.hi[i]);
  };
  // Force a cell to be / not be a rock, by moving bounds. Returns true if something moved.
  const forceIs = (c, r, rock, rule, why) => {
    const i = index(rock);
    if (i === 0) return tighten(c, 0, 'lo', r + 1, rule, why);
    if (i === n - 1) return tighten(c, n - 2, 'hi', r, rule, why);
    const x = tighten(c, i - 1, 'hi', r, rule, why);
    return tighten(c, i, 'lo', r + 1, rule, why) || x;
  };
  const forceNot = (c, r, rock, rule, why) => {
    const s = cols[c];
    const i = index(rock);
    if (i === 0) return tighten(c, 0, 'hi', r, rule, why);
    if (i === n - 1) return tighten(c, n - 2, 'lo', r + 1, rule, why);
    // A middle layer: the cell is either above it or below it. Only usable when one side is ruled out.
    if (s.lo[i] > r) return tighten(c, i - 1, 'lo', r + 1, rule, why);
    if (s.hi[i - 1] <= r) return tighten(c, i, 'hi', r, rule, why);
    return false;
  };

  // Given facts first: core samples.
  if (givens) for (const k of clues.samples) {
    forceIs(k.col, k.row, k.rock, 'sample', `Core sample: row ${k.row + 1}, column ${k.col + 1} is ${ROCK_NAMES[k.rock]}.`);
  }

  if (givens) for (const [r, c, rock] of painted) {
    const i = index(rock);
    const where = `Column ${c + 1}: you have ${ROCK_NAMES[rock]} in row ${r + 1}`;
    const why =
      i === 0 ? `${where}, so everything above it is ${ROCK_NAMES[rock]} too.`
      : i === n - 1 ? `${where}, so everything below it is ${ROCK_NAMES[rock]} too.`
      : `${where}, so above it is no ${orList(L.slice(i + 1).map((x) => ROCK_NAMES[x]))} and below it no ${orList(L.slice(0, i).map((x) => ROCK_NAMES[x]))}.`;
    forceIs(c, r, rock, 'painted', why);
  }

  for (let guard = 0; ok && guard < maxSteps; guard++) {
    const before = steps.length;

    // Column thickness clues.
    for (const k of clues.cols) {
      const s = cols[k.col];
      const i = index(k.rock);
      const where = `Column ${k.col + 1} has ${k.count} ${ROCK_NAMES[k.rock]}`;
      if (i === 0) {
        const why = `${where}: the top ${k.count} cells are ${name(0)}, and the one below isn't.`;
        tighten(k.col, 0, 'lo', k.count, 'col', why);
        tighten(k.col, 0, 'hi', k.count, 'col', why);
      } else if (i === n - 1) {
        const why = `${where}: the bottom ${k.count} cells are ${name(n - 1)}, and the one above isn't.`;
        tighten(k.col, n - 2, 'lo', h - k.count, 'col', why);
        tighten(k.col, n - 2, 'hi', h - k.count, 'col', why);
      } else {
        const down = `${where}: the ${name(i + 1)} starts ${plural(k.count, 'row')} below where the ${name(i)} starts.`;
        const up = `${where}: the ${name(i)} starts ${plural(k.count, 'row')} above where the ${name(i + 1)} starts.`;
        tighten(k.col, i, 'lo', s.lo[i - 1] + k.count, 'col', down);
        tighten(k.col, i, 'hi', s.hi[i - 1] + k.count, 'col', down);
        tighten(k.col, i - 1, 'lo', s.lo[i] - k.count, 'col', up);
        tighten(k.col, i - 1, 'hi', s.hi[i] - k.count, 'col', up);
      }
    }

    // Order inside a column: every layer is at least one cell thick.
    for (let c = 0; c < w; c++) {
      const s = cols[c];
      for (let j = 0; j + 1 < n - 1; j++) {
        tighten(c, j + 1, 'lo', s.lo[j] + 1, 'order', `Column ${c + 1}: right below the ${name(j)} there's always at least one ${name(j + 1)}.`);
      }
      for (let j = n - 3; j >= 0; j--) {
        tighten(c, j, 'hi', s.hi[j + 1] - 1, 'order', `Column ${c + 1}: right above the ${name(j + 2)} there's always at least one ${name(j + 1)}.`);
      }
    }

    // Slope: neighbours are within one row. Across a fault: exactly the fault's shift.
    for (let c = 0; c < w; c++) {
      for (const nb of [c - 1, c + 1]) {
        if (nb < 0 || nb >= w) continue;
        const s = cols[nb];
        // Shift from column nb to column c (positive: c sits lower).
        const fault = nb < c ? faultAt(puzzle.faults, nb) : faultAt(puzzle.faults, c);
        if (fault != null) {
          const d = nb < c ? fault : -fault;
          const side = nb < c ? 'right' : 'left';
          const how = Math.abs(fault) === 1 ? '1 row' : `${Math.abs(fault)} rows`;
          const dir = fault > 0 ? 'lower' : 'higher';
          const crack = `The fault between columns ${Math.min(c, nb) + 1} and ${Math.max(c, nb) + 1}: the right side sits exactly ${how} ${dir}`;
          const exact = (x, lo, hi) => {
            const at = lo === hi ? `starts at row ${lo + 1}` : `starts somewhere in rows ${lo + 1}–${hi + 1}`;
            const us = lo === hi ? `at row ${lo + d + 1}` : `somewhere in rows ${lo + d + 1}–${hi + d + 1}`;
            return `${crack}. Column ${nb + 1}'s ${x} ${at}, so column ${c + 1}'s (${side} side) starts ${us}.`;
          };
          for (let j = 0; j < n - 1; j++) {
            const why = exact(starts(j), s.lo[j], s.hi[j]);
            tighten(c, j, 'lo', s.lo[j] + d, 'fault', why);
            tighten(c, j, 'hi', s.hi[j] + d, 'fault', why);
          }
          continue;
        }
        // Rows are 1-based in text. "Below" = a higher row number.
        const lay = (x, lo, hi, side) => {
          const them = lo === hi ? `starts at row ${lo + 1}` : side === 'lo' ? `starts at row ${lo + 1} or below` : `starts at row ${hi + 1} or above`;
          const us = side === 'lo' ? `row ${lo} or below` : `row ${hi + 2} or above`;
          return `Layers don't jump: column ${nb + 1}'s ${x} ${them}, so column ${c + 1}'s ${x} starts at ${us}.`;
        };
        for (let j = 0; j < n - 1; j++) {
          tighten(c, j, 'lo', s.lo[j] - 1, 'slope', lay(starts(j), s.lo[j], s.hi[j], 'lo'));
          tighten(c, j, 'hi', s.hi[j] + 1, 'slope', lay(starts(j), s.lo[j], s.hi[j], 'hi'));
        }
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
      const rn = ROCK_NAMES[k.rock];
      if (m > k.count || p < k.count) {
        ok = false;
        broken =
          m > k.count
            ? k.count === 0
              ? `row ${k.row + 1} would get some ${rn}, but it has none`
              : `row ${k.row + 1} would get more than its ${k.count} ${rn}`
            : `row ${k.row + 1} couldn't get its ${k.count} ${rn}`;
        break;
      }
      if (p === k.count && m < k.count) {
        for (let c = 0; c < w; c++) {
          if (can(cols[c], k.row, k.rock) && !must(cols[c], k.row, k.rock)) {
            forceIs(c, k.row, k.rock, 'row', `Row ${k.row + 1} needs ${k.count} ${rn}, and only ${plural(p, 'cell')} can be ${rn}: ${p === 1 ? 'it is' : 'they all are'}.`);
          }
        }
      } else if (m === k.count && p > k.count) {
        for (let c = 0; c < w; c++) {
          if (can(cols[c], k.row, k.rock) && !must(cols[c], k.row, k.rock)) {
            forceNot(c, k.row, k.rock, 'row', k.count === 0 ? `Row ${k.row + 1} has no ${rn}.` : `Row ${k.row + 1} already has its ${k.count} ${rn}: no more ${rn} in that row.`);
          }
        }
      }
    }

    if (steps.length === before) break;
  }

  return { ok, cols, steps, broken };
}

const isDone = (cols) => cols.every((s) => s.lo.every((v, j) => v === s.hi[j]));
const copy = (cols) => cols.map((s) => ({ lo: s.lo.slice(), hi: s.hi.slice() }));

/**
 * Solve with person-like steps. With whatIf, when stuck it tries one boundary at the edge of
 * its range ("suppose the clay here starts at row 3"), runs the same simple steps, and if
 * that breaks a rule, rules that row out.
 * Returns { solved, ok, cols, steps, whatIfs } where steps = [{ rule, col, text }] in order.
 * cols[c] = { lo: [...], hi: [...] }: the range of each boundary of column c.
 */
export function humanSolve(puzzle, { whatIf = false, painted = [] } = {}) {
  const L = layersOf(puzzle);
  let res = propagateHuman(puzzle, initialState(puzzle.w, puzzle.h, L.length), { painted });
  const steps = res.steps;
  let whatIfs = 0;
  while (whatIf && res.ok && !isDone(res.cols)) {
    let found = false;
    for (let c = 0; c < puzzle.w && !found; c++) {
      for (let j = 0; j < L.length - 1; j++) {
        const s = res.cols[c];
        if (s.lo[j] === s.hi[j]) continue;
        const name = ROCK_NAMES[L[j + 1]];
        for (const [end, other, v, next] of [['lo', 'hi', s.lo[j], s.lo[j] + 1], ['hi', 'lo', s.hi[j], s.hi[j] - 1]]) {
          const trial = copy(res.cols);
          trial[c][end][j] = v;
          trial[c][other][j] = v;
          const tried = propagateHuman(puzzle, trial, { givens: false });
          if (tried.ok) continue;
          const cols = copy(res.cols);
          cols[c][end][j] = next;
          whatIfs++;
          const cells = [];
          for (let r = 0; r < puzzle.h; r++) {
            if (cellOf(res.cols[c], r, L) === -1 && cellOf(cols[c], r, L) !== -1) cells.push([r, c, cellOf(cols[c], r, L)]);
          }
          const instead = end === 'lo' ? `at row ${v + 2} or below` : `at row ${v} or above`;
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
export function knownCells(cols, h, layers) {
  return Array.from({ length: h }, (_, r) => cols.map((s) => cellOf(s, r, layers ?? [0, 1, 2])));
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
