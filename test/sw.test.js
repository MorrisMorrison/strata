import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readSw, assetsOf, versionOf, computeVersion } from '../scripts/stamp.js';

test('service worker caches every app file', () => {
  const assets = assetsOf(readSw());
  const src = readdirSync(fileURLToPath(new URL('../src', import.meta.url))).filter((f) => f.endsWith('.js'));
  for (const f of src) assert.ok(assets.includes(`src/${f}`), `sw.js ASSETS is missing src/${f}`);
  for (const f of ['./', 'index.html', 'style.css', 'icon.svg']) assert.ok(assets.includes(f), `missing ${f}`);
});

test('service worker version matches the assets (run `npm run stamp`)', () => {
  const sw = readSw();
  assert.equal(versionOf(sw), computeVersion(sw), 'assets changed: run `npm run stamp` and commit sw.js');
});
