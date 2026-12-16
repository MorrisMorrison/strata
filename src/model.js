// The puzzle model: a w×h side view of the ground, three rocks in fixed order.
// A column is a pair (a, b): sand in rows [0, a), clay in [a, b), stone in [b, h).

export const SAND = 0;
export const CLAY = 1;
export const STONE = 2;
export const ROCKS = [SAND, CLAY, STONE];
export const ROCK_NAMES = ['sand', 'clay', 'stone'];

/** All legal (a, b) pairs for a column of height h: every layer at least 1 thick. */
export function columnPairs(h) {
  const out = [];
  for (let a = 1; a <= h - 2; a++) {
    for (let b = a + 1; b <= h - 1; b++) out.push([a, b]);
  }
  return out;
}

export function rockAt(pair, row) {
  const [a, b] = pair;
  return row < a ? SAND : row < b ? CLAY : STONE;
}

export function thickness(pair, rock, h) {
  const [a, b] = pair;
  return rock === SAND ? a : rock === CLAY ? b - a : h - b;
}

/** Rule 2: neighbouring columns' boundaries move by at most one row. */
export function compatible(p, q) {
  return Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1;
}

/** Turn a solution ({a:[], b:[]}) into a grid of rocks, grid[row][col]. */
export function solutionGrid(solution, h) {
  const w = solution.a.length;
  const grid = [];
  for (let r = 0; r < h; r++) {
    const row = [];
    for (let c = 0; c < w; c++) row.push(rockAt([solution.a[c], solution.b[c]], r));
    grid.push(row);
  }
  return grid;
}

/** Does a solution obey rules 1 and 2? */
export function isValidSolution(solution, h) {
  const { a, b } = solution;
  for (let c = 0; c < a.length; c++) {
    if (!(a[c] >= 1 && a[c] < b[c] && b[c] <= h - 1)) return false;
    if (c > 0 && !compatible([a[c - 1], b[c - 1]], [a[c], b[c]])) return false;
  }
  return true;
}

/** Every clue atom that holds for a solution. */
export function allClues(solution, h) {
  const w = solution.a.length;
  const grid = solutionGrid(solution, h);
  const rows = [];
  const cols = [];
  const samples = [];
  for (let r = 0; r < h; r++) {
    for (const rock of ROCKS) {
      rows.push({ row: r, rock, count: grid[r].filter((x) => x === rock).length });
    }
  }
  for (let c = 0; c < w; c++) {
    const pair = [solution.a[c], solution.b[c]];
    for (const rock of ROCKS) cols.push({ col: c, rock, count: thickness(pair, rock, h) });
  }
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) samples.push({ row: r, col: c, rock: grid[r][c] });
  }
  return { rows, cols, samples };
}
