// Service worker: serves the whole app from one versioned cache, so a page never runs a
// mix of old and new files, and the game works offline once loaded.
//
// VERSION is a hash of the files below, written by `npm run stamp`. A test fails if it's stale,
// so every change to an asset ships with a new version. Don't edit it by hand.
const VERSION = 'strata-f53c05d0';
const ASSETS = [
  './',
  'index.html',
  'style.css',
  'icon.svg',
  'src/ui.js',
  'src/daily.js',
  'src/generator.js',
  'src/human.js',
  'src/model.js',
  'src/rng.js',
  'src/solver.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      // cache: 'reload' skips the HTTP cache, so the set is fresh and consistent.
      .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('strata-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // ignoreSearch: "?date=…" pages are the same document.
  event.respondWith(
    caches.open(VERSION).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((hit) => hit ?? fetch(req)),
    ),
  );
});
