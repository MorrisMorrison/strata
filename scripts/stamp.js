// Stamps sw.js with a hash of every cached asset: `npm run stamp`.
// Line endings are normalised so Windows and CI compute the same hash.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('..', import.meta.url));
const SW = join(root, 'sw.js');

export function readSw() {
  return readFileSync(SW, 'utf8');
}

export function assetsOf(sw) {
  const list = sw.match(/const ASSETS = \[([\s\S]*?)\];/)[1];
  return [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

export function versionOf(sw) {
  return sw.match(/const VERSION = '([^']+)';/)[1];
}

export function computeVersion(sw = readSw()) {
  const hash = createHash('sha256');
  for (const asset of assetsOf(sw)) {
    if (asset === './') continue; // same file as index.html
    hash.update(asset);
    hash.update(readFileSync(join(root, asset), 'utf8').replace(/\r\n/g, '\n'));
  }
  return `strata-${hash.digest('hex').slice(0, 8)}`;
}

if (import.meta.main) {
  const sw = readSw();
  const next = computeVersion(sw);
  writeFileSync(SW, sw.replace(/const VERSION = '[^']+';/, `const VERSION = '${next}';`));
  console.log(next);
}
