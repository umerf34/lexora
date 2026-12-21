// Change the version for each release. A waiting worker activates after all old tabs close.
const prefix = 'wordora-' + new URL(self.registration.scope).pathname + '-',
  version = prefix + '1';
const assets = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'dictionary.worker.js',
  'icons.js',
  'inter.woff2',
  'data.json',
  'credits.txt',
  'manifest.webmanifest',
  ...[
    'seed',
    'ui',
    'learning',
    'catalog',
    'questions',
    'speech',
    'reading',
  ].map((n) => n + '.js'),
  ...[
    'mark.svg',
    'lake.svg',
    'cards.svg',
    'puzzle.svg',
    'clock.svg',
    '192.png',
    '512.png',
    'mask.png',
  ],
];
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) =>
        c.addAll(assets.map((x) => new Request(x, { cache: 'reload' }))),
      ),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith(prefix) && k !== version) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(version),
        cached = await cache.match(r, { ignoreSearch: true });
      if (cached) return cached;
      try {
        return await fetch(r);
      } catch {
        return r.mode === 'navigate' ? cache.match('./') : Response.error();
      }
    })(),
  );
});
