// Fingerprints of daily puzzles, used by the golden test to pin generator output.
// Usage: node scripts/fingerprint.js  -> prints the table for test/golden.test.js
import { dailyPuzzle } from '../src/daily.js';
import { hashString } from '../src/rng.js';

export const GOLDEN_DATES = ['2026-12-17', '2026-12-21', '2027-01-01', '2027-03-14', '2027-07-04', '2028-02-29'];

export function fingerprint(key) {
  const { puzzle, solution } = dailyPuzzle(key);
  return hashString(JSON.stringify({ solution, clues: puzzle.clues })).toString(16);
}

if (import.meta.main) {
  for (const d of GOLDEN_DATES) console.log(`  '${d}': '${fingerprint(d)}',`);
}
