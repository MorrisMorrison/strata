import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCode, practiceCode, keyForNumber, puzzleNumber } from '../src/daily.js';

test('practice codes round-trip and accept loose typing', () => {
  assert.equal(practiceCode('deep', 482193), 'D-482193');
  for (const t of ['D-482193', 'd482193', ' d 482193 ', 'deep-482193', 'DEEP 482193']) {
    assert.deepEqual(parseCode(t), { practice: { kind: 'deep', seed: 482193 } }, t);
  }
  assert.deepEqual(parseCode('G-7'), { practice: { kind: 'gentle', seed: 7 } });
  assert.deepEqual(parseCode('f-123456789'), { practice: { kind: 'fault', seed: 123456789 } });
});

test('daily numbers and pasted links', () => {
  assert.deepEqual(parseCode('#1'), { date: '2026-12-17' });
  assert.deepEqual(parseCode('18'), { date: '2027-01-03' });
  assert.equal(puzzleNumber(keyForNumber(400)), 400);
  assert.deepEqual(parseCode('https://example.org/strata/?practice=fault-99'), { practice: { kind: 'fault', seed: 99 } });
  assert.deepEqual(parseCode('https://example.org/strata/?date=2026-12-20'), { date: '2026-12-20' });
});

test('nonsense is rejected', () => {
  for (const t of ['', 'x-12', 'D-', '#0', 'hello', 'D-1234567890']) assert.equal(parseCode(t), null, t);
});
