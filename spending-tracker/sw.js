const scope = new URL(self.registration.scope);
const shell = new URL('./', scope).href;
const indexPath = new URL('index.html', scope).pathname;
const prefix = 'spending-tracker-shell:' + scope.href + ':';
const cacheName = prefix + '4';
const assets = new Set(['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs']
  .map(path => new URL(path, scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([shell, ...assets].map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin) return;
  if (request.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === indexPath)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      try {
        const response = await fetch(request, { cache: 'no-cache' });
        if (response.ok) {
          try { await cache.put(shell, response.clone()); } catch {}
          return response;
        }
      } catch {}
      return (await cache.match(shell)) || Response.error();
    })());
  } else if (assets.has(url.href)) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: 'no-cache' });
        if (response.ok) return response;
      } catch {}
      return (await caches.match(request, { cacheName })) || Response.error();
    })());
  }
});
