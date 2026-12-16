// Pins generator output. If this fails, a code change altered which puzzle a date gets,
// which would change puzzles people have already played or shared.
// Don't update these values; introduce GENERATOR_VERSION 2 behind a dated switch instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GOLDEN_DATES, fingerprint } from '../scripts/fingerprint.js';

const GOLDEN = {
  '2026-12-17': 'd697c5f4',
  '2026-12-21': '3381de0',
  '2027-01-01': '8916af84',
  '2027-03-14': 'df5a5d76',
  '2027-07-04': '585969f1',
  '2028-02-29': '5a86b51c',
};

test('daily puzzles are pinned (GENERATOR_VERSION 1)', () => {
  for (const d of GOLDEN_DATES) assert.equal(fingerprint(d), GOLDEN[d], `puzzle for ${d} changed`);
});
