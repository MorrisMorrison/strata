// The puzzle model: a w×h side view of the ground, rocks in a fixed top-to-bottom order.
// Usually three layers: a column is a pair (a, b) with sand in rows [0, a), clay in [a, b),
// stone in [b, h). Coal puzzles have four: a triple (a, b, c) with a coal seam in [b, c)
// and stone in [c, h). A column is the list of rows where each layer after the first starts.

export const SAND = 0;
export const CLAY = 1;
export const STONE = 2;
export const COAL = 3; // ids are stable (saves store them); the order lives in the layer list
export const ROCKS = [SAND, CLAY, STONE];
export const ROCK_NAMES = ['sand', 'clay', 'stone', 'coal'];
export const COAL_LAYERS = [SAND, CLAY, COAL, STONE];

/** The puzzle's layers, top to bottom. Puzzles without a list are the original three. */
export const layersOf = (puzzle) => puzzle.layers ?? ROCKS;

// A solution is { a, b } (three layers) or { a, b, c } (four): one array of start rows per boundary.
const KEYS = ['a', 'b', 'c'];
/** Per-column boundary lists out of a solution: [[a0, b0], [a1, b1], ...]. */
export function solutionColumns(solution) {
  const keys = KEYS.filter((k) => k in solution);
  return solution.a.map((_, c) => keys.map((k) => solution[k][c]));
}
/** The inverse: a solution object from per-column boundary lists. */
export function columnsToSolution(columns) {
  const out = {};
  columns[0].forEach((_, j) => (out[KEYS[j]] = columns.map((p) => p[j])));
  return out;
}

/** All legal columns for height h and n layers, every layer at least 1 thick (lexicographic order). */
export function columnPairs(h, n = 3) {
  const out = [];
  const walk = (prefix, from) => {
    if (prefix.length === n - 1) return void out.push(prefix);
    const left = n - 2 - prefix.length; // boundaries still to place after this one
    for (let v = from; v <= h - 1 - left; v++) walk([...prefix, v], v + 1);
  };
  walk([], 1);
  return out;
}

export function rockAt(pair, row, layers = ROCKS) {
  let i = 0;
  while (i < pair.length && row >= pair[i]) i++;
  return layers[i];
}

export function thickness(pair, rock, h, layers = ROCKS) {
  const i = layers.indexOf(rock);
  return (i === pair.length ? h : pair[i]) - (i === 0 ? 0 : pair[i - 1]);
}

/** Rule 2: neighbouring columns' boundaries move by at most one row. */
export function compatible(p, q) {
  return p.every((v, j) => Math.abs(v - q[j]) <= 1);
}

/**
 * Faults: { col, shift } is a crack between column col and col+1. Everything right of it sits
 * `shift` rows lower (negative: higher), exactly, instead of rule 2.
 * Returns the shift between column c and c+1, or null when there's no fault there.
 */
export function faultAt(faults, c) {
  const f = (faults ?? []).find((x) => x.col === c);
  return f ? f.shift : null;
}

/** Rule 2 or a fault, for left column pair p and right column pair q. */
export function linked(p, q, shift) {
  return shift == null ? compatible(p, q) : p.every((v, j) => q[j] - v === shift);
}

/** Turn a solution ({a:[], b:[]}) into a grid of rocks, grid[row][col]. */
export function solutionGrid(solution, h, layers = ROCKS) {
  const cols = solutionColumns(solution);
  const grid = [];
  for (let r = 0; r < h; r++) {
    const row = [];
    for (const p of cols) row.push(rockAt(p, r, layers));
    grid.push(row);
  }
  return grid;
}

/** Does a solution obey rules 1 and 2? */
export function isValidSolution(solution, h, faults = []) {
  const cols = solutionColumns(solution);
  for (let c = 0; c < cols.length; c++) {
    const p = cols[c];
    if (!(p[0] >= 1 && p.at(-1) <= h - 1 && p.every((v, j) => j === 0 || v > p[j - 1]))) return false;
    if (c > 0 && !linked(cols[c - 1], p, faultAt(faults, c - 1))) return false;
  }
  return true;
}

/** Every clue atom that holds for a solution. */
export function allClues(solution, h, layers = ROCKS) {
  const w = solution.a.length;
  const columns = solutionColumns(solution);
  const grid = solutionGrid(solution, h, layers);
  const rows = [];
  const cols = [];
  const samples = [];
  for (let r = 0; r < h; r++) {
    for (const rock of layers) {
      rows.push({ row: r, rock, count: grid[r].filter((x) => x === rock).length });
    }
  }
  for (let c = 0; c < w; c++) {
    for (const rock of layers) cols.push({ col: c, rock, count: thickness(columns[c], rock, h, layers) });
  }
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) samples.push({ row: r, col: c, rock: grid[r][c] });
  }
  return { rows, cols, samples };
}
