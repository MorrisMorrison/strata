// Logic solver. Each column holds a domain: the (a, b) pairs it could still be.
// `solve` uses only human-style deductions; `countSolutions` is an independent
// brute-force check used by the tests and the generator's safety net.

import { columnPairs, rockAt, thickness, linked, faultAt, layersOf, columnsToSolution } from './model.js';

export const PLAIN = 'plain';
export const LOOKAHEAD = 'lookahead';

/** Initial domains, filtered by the unary clues (column thickness, samples). */
export function initialDomains(puzzle) {
  const { w, h, clues } = puzzle;
  const layers = layersOf(puzzle);
  const all = columnPairs(h, layers.length);
  const domains = [];
  for (let c = 0; c < w; c++) {
    let d = all;
    for (const k of clues.cols) {
      if (k.col === c) d = d.filter((p) => thickness(p, k.rock, h, layers) === k.count);
    }
    for (const s of clues.samples) {
      if (s.col === c) d = d.filter((p) => rockAt(p, s.row, layers) === s.rock);
    }
    domains.push(d);
  }
  return domains;
}

/**
 * Run slope and row-count deductions to a fixpoint.
 * Returns { domains, ok, rounds }. ok=false means a contradiction (some domain empty or a count impossible).
 */
export function propagate(puzzle, startDomains) {
  const { w, clues } = puzzle;
  const layers = layersOf(puzzle);
  let domains = startDomains.map((d) => d.slice());
  let rounds = 0;
  for (;;) {
    let changed = false;

    // Slope: keep a pair only if each neighbour still has a compatible pair.
    for (let c = 0; c < w; c++) {
      const before = domains[c].length;
      domains[c] = domains[c].filter(
        (p) =>
          (c === 0 || domains[c - 1].some((q) => linked(q, p, faultAt(puzzle.faults, c - 1)))) &&
          (c === w - 1 || domains[c + 1].some((q) => linked(p, q, faultAt(puzzle.faults, c)))),
      );
      if (domains[c].length === 0) return { domains, ok: false, rounds };
      if (domains[c].length !== before) changed = true;
    }

    // Row counts.
    for (const k of clues.rows) {
      let must = 0;
      let can = 0;
      const canBe = [];
      const mustBe = [];
      for (let c = 0; c < w; c++) {
        const hits = domains[c].filter((p) => rockAt(p, k.row, layers) === k.rock).length;
        canBe.push(hits > 0);
        mustBe.push(hits === domains[c].length);
        if (hits > 0) can++;
        if (hits === domains[c].length) must++;
      }
      if (must > k.count || can < k.count) return { domains, ok: false, rounds };
      if (can === k.count) {
        for (let c = 0; c < w; c++) {
          if (canBe[c] && !mustBe[c]) {
            domains[c] = domains[c].filter((p) => rockAt(p, k.row, layers) === k.rock);
            changed = true;
          }
        }
      } else if (must === k.count) {
        for (let c = 0; c < w; c++) {
          if (canBe[c] && !mustBe[c]) {
            domains[c] = domains[c].filter((p) => rockAt(p, k.row, layers) !== k.rock);
            changed = true;
          }
        }
      }
    }

    if (!changed) return { domains, ok: true, rounds };
    rounds++;
  }
}

const isSolved = (domains) => domains.every((d) => d.length === 1);

/**
 * Solve with the given strength. Returns
 * { solved, ok, domains, rounds, lookaheads } where lookaheads counts pairs removed by trial.
 * maxLookaheads (optional) gives up, unsolved, past that many: a work budget that is a count,
 * not a timer, so every device still makes the same puzzle.
 */
export function solve(puzzle, strength = PLAIN, { maxLookaheads = Infinity } = {}) {
  let res = propagate(puzzle, initialDomains(puzzle));
  let rounds = res.rounds;
  let lookaheads = 0;
  if (!res.ok) return { solved: false, ok: false, domains: res.domains, rounds, lookaheads };

  if (strength === LOOKAHEAD) {
    let progress = true;
    while (progress && !isSolved(res.domains)) {
      progress = false;
      for (let c = 0; c < puzzle.w && !progress; c++) {
        if (res.domains[c].length < 2) continue;
        for (const p of res.domains[c]) {
          const trial = res.domains.slice();
          trial[c] = [p];
          if (!propagate(puzzle, trial).ok) {
            const next = res.domains.slice();
            next[c] = res.domains[c].filter((q) => q !== p);
            lookaheads++;
            if (lookaheads > maxLookaheads) return { solved: false, ok: true, domains: res.domains, rounds, lookaheads };
            res = propagate(puzzle, next);
            rounds += res.rounds + 1;
            if (!res.ok) return { solved: false, ok: false, domains: res.domains, rounds, lookaheads };
            progress = true;
            break;
          }
        }
      }
    }
  }

  return { solved: isSolved(res.domains), ok: true, domains: res.domains, rounds, lookaheads };
}

/** Brute-force count of solutions (stops at `limit`). Independent of the deduction strength. */
export function countSolutions(puzzle, limit = 2) {
  let count = 0;
  const found = [];
  const walk = (domains) => {
    if (count >= limit) return;
    const res = propagate(puzzle, domains);
    if (!res.ok) return;
    const d = res.domains;
    let pick = -1;
    for (let c = 0; c < d.length; c++) {
      if (d[c].length > 1 && (pick < 0 || d[c].length < d[pick].length)) pick = c;
    }
    if (pick < 0) {
      count++;
      found.push(columnsToSolution(d.map((x) => x[0])));
      return;
    }
    for (const p of d[pick]) {
      const next = d.slice();
      next[pick] = [p];
      walk(next);
      if (count >= limit) return;
    }
  };
  walk(initialDomains(puzzle));
  return { count, solutions: found };
}

/** Read the solution out of solved domains. */
export function domainsToSolution(domains) {
  return columnsToSolution(domains.map((d) => d[0]));
}
