// Which puzzle is today's? Deterministic from the local date.

import { hashString } from './rng.js';
import { generate, GENERATOR_VERSION } from './generator.js';
import { PLAIN, LOOKAHEAD } from './solver.js';
import { humanSolve } from './human.js';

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

// Selection v2 (from this date on): deep days are picked by how many person-sized
// "what if" steps they need (src/human.js), aiming for 2–5. Before this date the v1 pick
// stands, so no puzzle that has already been someone's "today" ever changes.
export const SELECTION_V2_FROM = '2026-12-24';
const WHATIF_TARGET = 3;
const DEEP_CANDIDATES_V2 = 40;

function distanceV2(g, strength, puzzle) {
  if (strength !== LOOKAHEAD) return distance(g.stats, strength);
  const hu = humanSolve(puzzle, { whatIf: true });
  if (!hu.solved) return 1000; // never pick something a person can't reach without guessing
  const n = hu.whatIfs;
  let d = 3 * Math.abs(n - WHATIF_TARGET);
  if (n < 2) d += 10;
  if (n > 5) d += 4 * (n - 5);
  return d + 0.5 * g.stats.samples;
}

// Fault Sundays: from this date, every Sunday has a fault (see faultAt in model.js).
export const FAULTS_FROM = '2027-01-03';

export function hasFault(key) {
  return key >= FAULTS_FROM && new Date(keyToUTC(key)).getUTCDay() === 0;
}

export function dailyPuzzle(key) {
  const strength = strengthFor(key);
  const best = select(hashString(`strata:v${GENERATOR_VERSION}:${key}`), strength, hasFault(key), key >= SELECTION_V2_FROM);
  return { ...best, key, number: puzzleNumber(key), strength };
}

// Practice: unlimited extra puzzles, chosen exactly like today's dailies but from their own seed space,
// so they never repeat or reveal a daily. kind is 'gentle', 'deep' or 'fault'.
export const PRACTICE_KINDS = ['gentle', 'deep', 'fault'];
export function practicePuzzle(kind, seed) {
  const strength = kind === 'gentle' ? PLAIN : LOOKAHEAD;
  const best = select(hashString(`strata:practice:v${GENERATOR_VERSION}:${kind}:${seed}`), strength, kind === 'fault', true);
  return { ...best, key: `practice-${kind}-${seed}`, number: null, strength, kind, seed };
}

function select(base, strength, fault, v2) {
  const deepV2 = v2 && strength === LOOKAHEAD;
  const tries = deepV2 ? DEEP_CANDIDATES_V2 : CANDIDATES;
  let best = null;
  for (let i = 0; i < tries; i++) {
    const g = generate((base + i * 0x9e3779b1) >>> 0, { strength, fault });
    const s = -(deepV2 ? distanceV2(g, strength, g.puzzle) : distance(g.stats, strength));
    if (!best || s > best.s) best = { ...g, s };
    if (deepV2 && s > -3 - 0.5 * g.stats.samples - 0.01) break; // within one what-if of the target: good enough
  }
  const { s, ...rest } = best;
  return rest;
}

// ---------- puzzle codes ----------
// Codes let two players open the same puzzle without a URL bar (e.g. the home-screen app):
// practice "D-482193" (G/D/F + seed), daily "#5" (puzzle number).
const KIND_LETTER = { gentle: 'G', deep: 'D', fault: 'F' };

export function practiceCode(kind, seed) {
  return `${KIND_LETTER[kind]}-${seed}`;
}

export function keyForNumber(n) {
  return new Date(keyToUTC(EPOCH) + (n - 1) * 86400000).toISOString().slice(0, 10);
}

/**
 * Reads what a player typed: "D-482193", "d 482193", "deep-482193", "#5", "5",
 * or a pasted link containing ?practice= or ?date=. Returns
 * { practice: { kind, seed } } | { date } | null.
 */
export function parseCode(text) {
  const s = String(text ?? '').trim().toLowerCase();
  const link = /[?&](practice|date)=([\w-]+)/.exec(s);
  if (link) {
    if (link[1] === 'date') return /^\d{4}-\d{2}-\d{2}$/.test(link[2]) ? { date: link[2] } : null;
    return parseCode(link[2]);
  }
  const p = /^(g|d|f|gentle|deep|fault)[\s-]*(\d{1,9})$/.exec(s);
  if (p) {
    const kind = { g: 'gentle', d: 'deep', f: 'fault' }[p[1][0]];
    return { practice: { kind, seed: Number(p[2]) } };
  }
  const n = /^#?\s*(\d{1,5})$/.exec(s);
  if (n && Number(n[1]) >= 1) return { date: keyForNumber(Number(n[1])) };
  return null;
}
