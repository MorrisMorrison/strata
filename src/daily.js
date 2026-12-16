// Which puzzle is today's? Deterministic from the local date.

import { hashString } from './rng.js';
import { generate, GENERATOR_VERSION } from './generator.js';
import { PLAIN, LOOKAHEAD } from './solver.js';

export const EPOCH = '2026-12-17'; // puzzle #1
const CANDIDATES = 12;

export function dateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function keyToUTC(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function puzzleNumber(key) {
  return Math.round((keyToUTC(key) - keyToUTC(EPOCH)) / 86400000) + 1;
}

/** Mon–Wed: plain deductions. Thu–Sun: lookahead, preferring puzzles that need it. */
export function strengthFor(key) {
  const weekday = new Date(keyToUTC(key)).getUTCDay(); // 0 = Sunday
  return weekday >= 1 && weekday <= 3 ? PLAIN : LOOKAHEAD;
}

// Target bands. Plain days want a few rounds of reasoning (not a fill-in);
// lookahead days want a handful of "what if" steps (not a slog).
const TARGET = {
  [PLAIN]: { rounds: 6, lookaheads: 0 },
  [LOOKAHEAD]: { rounds: 8, lookaheads: 3 },
};

function distance(stats, strength) {
  const t = TARGET[strength];
  let d = Math.abs(stats.rounds - t.rounds) + 3 * Math.abs(stats.lookaheads - t.lookaheads);
  if (strength === LOOKAHEAD && stats.lookaheads === 0) d += 10; // hard days must need it
  return d + 0.5 * stats.samples; // fewer pre-drilled cells is nicer
}

export function dailyPuzzle(key) {
  const strength = strengthFor(key);
  const base = hashString(`strata:v${GENERATOR_VERSION}:${key}`);
  let best = null;
  for (let i = 0; i < CANDIDATES; i++) {
    const g = generate((base + i * 0x9e3779b1) >>> 0, { strength });
    const s = -distance(g.stats, strength);
    if (!best || s > best.s) best = { ...g, s };
  }
  const { s, ...rest } = best;
  return { ...rest, key, number: puzzleNumber(key), strength };
}
