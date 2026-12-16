// Compare daily puzzles against the person-like solver.
// Usage: node scripts/grade.js [startKey] [days]
import { dailyPuzzle } from '../src/daily.js';
import { humanSolve } from '../src/human.js';
import { solve } from '../src/solver.js';

const start = process.argv[2] ?? '2026-12-17';
const days = Number(process.argv[3] ?? 28);
const [y, m, d] = start.split('-').map(Number);
const tally = {};
for (let i = 0; i < days; i++) {
  const key = new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10);
  const p = dailyPuzzle(key);
  const hu = humanSolve(p.puzzle);
  const hw = humanSolve(p.puzzle, { whatIf: true });
  const plain = solve(p.puzzle, 'plain').solved;
  const grade = hu.solved ? 'human' : hw.solved ? 'human-whatif' : plain ? 'pairs' : 'lookahead';
  const t = (tally[p.strength] ??= {});
  t[grade] = (t[grade] ?? 0) + 1;
  console.log(`#${String(p.number).padStart(3)} ${key} ${p.strength.padEnd(9)} -> ${grade.padEnd(12)} whatIfs=${hw.whatIfs}`);
}
console.log(tally);
