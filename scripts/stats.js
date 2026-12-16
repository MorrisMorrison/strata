// Print a month of daily puzzles' stats, to eyeball difficulty and generation time.
// Usage: node scripts/stats.js [startKey] [days]
import { dailyPuzzle } from '../src/daily.js';

const start = process.argv[2] ?? '2026-12-17';
const days = Number(process.argv[3] ?? 14);
const [y, m, d] = start.split('-').map(Number);

for (let i = 0; i < days; i++) {
  const dt = new Date(Date.UTC(y, m - 1, d + i));
  const key = dt.toISOString().slice(0, 10);
  const t0 = performance.now();
  const p = dailyPuzzle(key);
  const ms = (performance.now() - t0).toFixed(0);
  const c = p.puzzle.clues;
  console.log(
    `#${String(p.number).padStart(3)} ${key} ${p.strength.padEnd(9)} rows=${c.rows.length} cols=${c.cols.length} ` +
      `samples=${c.samples.length} rounds=${p.stats.rounds} lookaheads=${p.stats.lookaheads} ${ms}ms`,
  );
}
