const cache = 'lexora-v2',
  paths = [
    './',
    'index.html',
    'style.css',
    'app.js',
    'data.json',
    'icons.js',
    'trail.svg',
    'inter.woff2',
    'credits.txt',
  ];
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(cache)
      .then((c) => c.addAll(paths))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (
    e.request.method === 'GET' &&
    new URL(e.request.url).origin === location.origin
  )
    e.respondWith(
      fetch(e.request).catch(() =>
        caches.match(e.request).then((r) => r || caches.match('./')),
      ),
    );
});
