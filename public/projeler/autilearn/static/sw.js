const CACHE = 'autilearn-static-v20';
const ROOT = '/projeler/autilearn/';
const BASE = '/projeler/autilearn/static/';
const ASSETS = [
  BASE + 'logo.svg',
  BASE + 'favicon.svg',
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('autilearn-static-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (ev) => {
  if (ev.request.method !== 'GET') return;
  const url = new URL(ev.request.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(ROOT)) return;

  // Never serve stale cached HTML pages (ensures consistent navbar & assets across all routes)
  if (ev.request.mode === 'navigate') return;

  // 1. Versioned static assets (?v=...) -> Cache-First (0 ms repeat load, immutable per version)
  if (url.pathname.startsWith(BASE) && url.searchParams.has('v')) {
    ev.respondWith(
      caches.match(ev.request).then((hit) => {
        if (hit) return hit;
        return fetch(ev.request).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(ev.request, copy)).catch(() => {});
          }
          return res;
        });
      })
    );
    return;
  }

  // 2. Unversioned JSON lesson/model data -> Stale-While-Revalidate
  if (url.pathname.startsWith(ROOT + 'data/') || url.pathname.startsWith(ROOT + 'models/')) {
    ev.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(ev.request).then((cached) => {
          const network = fetch(ev.request).then((res) => {
            if (res && res.ok) cache.put(ev.request, res.clone()).catch(() => {});
            return res;
          }).catch(() => cached);
          return cached || network;
        })
      )
    );
  }
});
