const PREFIX = 'ipa-market-';
const VERSION = PREFIX + 'v1.9.1';
const CORE = ['./index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png',
  './market.css', './catalog.js', './library.js', './market.js', './detail.css', './detail.js'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(PREFIX) && key !== VERSION).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;

  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    if (request.destination === 'image') {
      const cached = await cache.match(request);
      if (cached) return cached;
    }
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone()).catch(() => {});
      return response;
    } catch (_) {
      const cached = await cache.match(request);
      if (cached) return cached;
      if (url.href === self.registration.scope) return (await cache.match('./index.html')) || Response.error();
      return Response.error();
    }
  })());
});
