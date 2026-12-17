/** Offline shell. Network first, so visitors never run a mix of old and new engine files. */
const CACHE = 'chainlens-5.0.0';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  const key = e.request.mode === 'navigate' ? u.origin + u.pathname : e.request;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); } return r; }).catch(async () => (await caches.match(key)) || Response.error()));
});
