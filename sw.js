const RELEASE = 'v4';
const CACHE_PREFIX = 'future-self-shell:' + self.registration.scope + ':';
const CACHE = CACHE_PREFIX + RELEASE;
const SHELL_VERSION_URL = new URL('./index.html?release=' + RELEASE, self.registration.scope);
const SHELL_KEY = new URL('./index.html', self.registration.scope);
const ASSETS = ['./manifest.webmanifest','./icon-192.png','./icon-512.png'];
const versionOf = async response => Number((await response.clone().text()).match(/<html[^>]*\bdata-release="v(\d+)"/)?.[1] || 0);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const response = await fetch(SHELL_VERSION_URL,{cache:'reload'});
    if (!response.ok || await versionOf(response) !== Number(RELEASE.slice(1))) throw new Error('App shell is not ready yet');
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(path => new Request(new URL(path,self.registration.scope),{cache:'reload'})));
    await cache.put(SHELL_KEY, response);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith(CACHE_PREFIX) && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data === 'get-release') event.ports[0]?.postMessage(RELEASE);
});

self.addEventListener('fetch',event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate' && (url.pathname === new URL(self.registration.scope).pathname || url.pathname === SHELL_KEY.pathname)) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, {cache:'no-cache'});
        if (response.ok && await versionOf(response) >= Number(RELEASE.slice(1))) return response;
      } catch {}
      return (await caches.match(SHELL_KEY, {cacheName:CACHE})) || Response.error();
    })());
  } else if (ASSETS.some(path => new URL(path,self.registration.scope).href === url.href)) {
    event.respondWith((async () => (await caches.match(request, {cacheName:CACHE})) || fetch(request))());
  }
});
