// Puzzle generator: random layers, then remove clues while the puzzle stays solvable by logic.

import { mulberry32, randInt, shuffle } from './rng.js';
import { allClues, isValidSolution, columnsToSolution } from './model.js';
import { solve, PLAIN } from './solver.js';

export const GENERATOR_VERSION = 1;

/** Two random walks for the clay top (a) and stone top (b), with a < b everywhere. */
export function randomSolution(rng, w, h) {
  for (;;) {
    const a = [randInt(rng, 1, h - 2)];
    const b = [randInt(rng, a[0] + 1, h - 1)];
    for (let c = 1; c < w; c++) {
      a.push(Math.min(h - 2, Math.max(1, a[c - 1] + randInt(rng, -1, 1))));
      b.push(Math.min(h - 1, Math.max(2, b[c - 1] + randInt(rng, -1, 1))));
    }
    const sol = { a, b };
    if (isValidSolution(sol, h)) return sol;
  }
}

/**
 * Like randomSolution, but with one fault: a crack between column `col` and col+1 where both
 * boundaries jump by exactly `shift`. Separate function so fault-free puzzles use the RNG
 * exactly as before (pinned dates must not change).
 */
export function randomFaultSolution(rng, w, h) {
  for (;;) {
    const col = randInt(rng, 1, w - 3); // a crack with at least two columns on each side
    const shift = [-2, -1, 1, 2][randInt(rng, 0, 3)];
    const a = [randInt(rng, 1, h - 2)];
    const b = [randInt(rng, a[0] + 1, h - 1)];
    for (let c = 1; c < w; c++) {
      const step = c - 1 === col ? shift : null;
      a.push(step == null ? Math.min(h - 2, Math.max(1, a[c - 1] + randInt(rng, -1, 1))) : a[c - 1] + step);
      b.push(step == null ? Math.min(h - 1, Math.max(2, b[c - 1] + randInt(rng, -1, 1))) : b[c - 1] + step);
    }
    const faults = [{ col, shift }];
    const sol = { a, b };
    if (isValidSolution(sol, h, faults)) return { solution: sol, faults };
  }
}

/**
 * Like randomSolution, for any number of layers (used for coal: four). One random walk per
 * boundary; reject until every layer is at least one cell thick everywhere. Separate function
 * so three-layer puzzles use the RNG exactly as before.
 */
export function randomLayeredSolution(rng, w, h, n) {
  for (;;) {
    const cols = [];
    for (let c = 0; c < w; c++) {
      cols.push(Array.from({ length: n - 1 }, (_, j) => {
        const lo = j + 1;
        const hi = h - n + 1 + j;
        return c === 0 ? randInt(rng, lo, hi) : Math.min(hi, Math.max(lo, cols[c - 1][j] + randInt(rng, -1, 1)));
      }));
    }
    const sol = columnsToSolution(cols);
    if (isValidSolution(sol, h)) return sol;
  }
}

function makePuzzle(w, h, atoms, faults, layers) {
  const clues = { rows: [], cols: [], samples: [] };
  for (const { kind, clue } of atoms) clues[kind].push(clue);
  const p = faults?.length ? { w, h, clues, faults } : { w, h, clues };
  if (layers) p.layers = layers;
  return p;
}

/**
 * Generate one puzzle from a seed.
 * opts: { w, h, strength, fault, layers } — strength is the deduction level the puzzle must be
 * solvable with; layers (e.g. COAL_LAYERS) makes a puzzle with more than the usual three.
 */
export function generate(seed, opts = {}) {
  const w = opts.w ?? 7;
  const h = opts.h ?? 7;
  const strength = opts.strength ?? PLAIN;
  const rng = mulberry32(seed);
  const layers = opts.layers;
  const faulted = opts.fault ? randomFaultSolution(rng, w, h) : null;
  const solution = layers ? randomLayeredSolution(rng, w, h, layers.length) : faulted ? faulted.solution : randomSolution(rng, w, h);
  const faults = faulted?.faults;
  const every = allClues(solution, h, layers);

  // Removal order: samples first (few pre-drilled cells), then column clues, then row clues,
  // which need the most reasoning and so end up carrying the puzzle. Column clues are strong
  // (two of them fix a column outright), so each column offers at most one.
  const cols = shuffle(
    rng,
    Array.from({ length: w }, (_, c) => {
      const options = every.cols.filter((k) => k.col === c);
      return { kind: 'cols', clue: options[randInt(rng, 0, options.length - 1)] };
    }),
  );
  const samples = shuffle(rng, every.samples.map((clue) => ({ kind: 'samples', clue })));
  // Rows 0 and h-1 are always all sand / all stone: no information, never shown.
  const rows = shuffle(
    rng,
    every.rows.filter((k) => k.row > 0 && k.row < h - 1).map((clue) => ({ kind: 'rows', clue })),
  );
  const order = [...samples, ...cols, ...rows];
  let atoms = order.slice();

  // Coal boards are big enough for runaway lookahead chains; past this budget a clue stays.
  // (Three-layer puzzles get no budget, so they come out exactly as before.)
  const budget = layers ? { maxLookaheads: 24 } : undefined;
  for (const atom of order) {
    const without = atoms.filter((x) => x !== atom);
    if (solve(makePuzzle(w, h, without, faults, layers), strength, budget).solved) atoms = without;
  }

  const puzzle = makePuzzle(w, h, atoms, faults, layers);
  const res = solve(puzzle, strength, budget);
  return {
    puzzle,
    solution,
    stats: {
      rounds: res.rounds,
      lookaheads: res.lookaheads,
      clues: atoms.length,
      samples: puzzle.clues.samples.length,
    },
  };
}
