// Pins which puzzle each date gets. If this fails, a code change altered a day's puzzle.
// Rule: a date that has already been someone's "today" must never change. Changes to
// generation or selection go behind a dated switch that starts in the future (see
// SELECTION_V2_FROM in src/daily.js), and only then may values for dates after the switch be added.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GOLDEN_DATES, fingerprint } from '../scripts/fingerprint.js';

const GOLDEN = {
  // Selection v1 (verified identical to the launched code on main).
  '2026-12-17': 'd697c5f4',
  '2026-12-18': '49df9ff6',
  '2026-12-19': 'b62d41a8',
  '2026-12-20': '48c88adc',
  '2026-12-21': '3381de0',
  '2026-12-22': 'cc242bb9',
  '2026-12-23': 'a8e2c857',
  // Selection v2 (from 2026-12-24).
  '2026-12-24': 'aa33c493',
  '2026-12-27': '7a96ef05', // differs from v1: v1 picked a deep day with no "what if" step
  '2027-01-01': '8916af84',
  // Coal Saturdays (from 2027-01-02). Jan 2 changed when coal was added on 2026-12-28,
  // before it was anyone's "today" (it had been '63848545', a plain Deep day).
  '2027-01-02': 'cf33924f',
  '2027-01-09': 'f5717488',
  '2027-06-12': '6951cbb3',
  // Fault Sundays (from 2027-01-03). Mar 14 and Jul 4 changed when faults were added on
  // 2026-12-17, long before either was anyone's "today".
  '2027-01-03': 'bb3803eb',
  '2027-03-14': '380b7202',
  '2027-07-04': '702fa480',
  '2028-02-29': '5a86b51c',
};

test('daily puzzles are pinned', () => {
  for (const d of GOLDEN_DATES) assert.equal(fingerprint(d), GOLDEN[d], `puzzle for ${d} changed`);
});
