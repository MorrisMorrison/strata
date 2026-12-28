// Fingerprints of daily puzzles, used by the golden test to pin generator output.
// Usage: node scripts/fingerprint.js  -> prints the table for test/golden.test.js
import { dailyPuzzle } from '../src/daily.js';
import { hashString } from '../src/rng.js';

export const GOLDEN_DATES = [
  '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23',
  '2026-12-24', '2026-12-27', '2027-01-01', '2027-01-02', '2027-01-03', '2027-03-14', '2027-07-04', '2028-02-29', '2027-01-09', '2027-06-12',
];

export function fingerprint(key) {
  const { puzzle, solution } = dailyPuzzle(key);
  const data = puzzle.faults ? { solution, clues: puzzle.clues, faults: puzzle.faults } : { solution, clues: puzzle.clues };
  return hashString(JSON.stringify(data)).toString(16);
}

if (import.meta.main) {
  for (const d of GOLDEN_DATES) console.log(`  '${d}': '${fingerprint(d)}',`);
}
