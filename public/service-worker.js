// Soljakten Service Worker
// Strategi:
//   - HTML-navigering: network-first med offline-fallback till cachat /index.html
//   - Statisk app-shell (precache): /, /index.html, /manifest.json, ikoner
//   - OSM kartdata: stale-while-revalidate (bilder cachas, max 200 entries)
//   - /api/ GET-trafik (utom auth/ai/admin): stale-while-revalidate, kort TTL
//   - Allt annat (cross-origin scripts, CDN): network-only — vi cachar inte tredjepart
const VERSION = 'v4';
const APP_CACHE = `soljakten-app-${VERSION}`;
const TILES_CACHE = `soljakten-tiles-${VERSION}`;
const API_CACHE = `soljakten-api-${VERSION}`;

const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon.svg',
  '/icons/icon-maskable.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(APP_CACHE).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = new Set([APP_CACHE, TILES_CACHE, API_CACHE]);
    const names = await caches.keys();
    await Promise.all(names.filter((n) => !keep.has(n)).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

const TILE_MAX_ENTRIES = 200;
async function trimCache(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  if (keys.length <= max) return;
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

function isApiCacheable(url) {
  if (!url.pathname.startsWith('/api/')) return false;
  // Cacha aldrig känsliga/personliga endpoints — alltid live.
  const blocked = ['/api/auth/', '/api/ai/', '/api/admin/', '/api/favorites', '/api/routes'];
  return !blocked.some((p) => url.pathname.startsWith(p));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 1) HTML-navigering (SPA-route): network-first, fallback till index.html
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(APP_CACHE);
        cache.put('/index.html', fresh.clone());
        return fresh;
      } catch {
        const cache = await caches.open(APP_CACHE);
        return (await cache.match('/index.html')) || Response.error();
      }
    })());
    return;
  }

  // 2) OSM-tiles: stale-while-revalidate
  if (url.hostname.endsWith('tile.openstreetmap.org')) {
    event.respondWith((async () => {
      const cache = await caches.open(TILES_CACHE);
      const cached = await cache.match(req);
      const fetchPromise = fetch(req).then((res) => {
        if (res.ok) {
          cache.put(req, res.clone());
          trimCache(TILES_CACHE, TILE_MAX_ENTRIES);
        }
        return res;
      }).catch(() => cached);
      return cached || fetchPromise;
    })());
    return;
  }

  // 3) Egna /api/ GET (utom känsliga): stale-while-revalidate
  if (url.origin === self.location.origin && isApiCacheable(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(API_CACHE);
      const cached = await cache.match(req);
      const fetchPromise = fetch(req).then((res) => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => cached);
      return cached || fetchPromise;
    })());
    return;
  }

  // 4) Same-origin statiska assets (Vite-hashade chunks etc): cache-first
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(APP_CACHE);
      const cached = await cache.match(req);
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res.ok && res.type === 'basic') cache.put(req, res.clone());
        return res;
      } catch {
        return cached || Response.error();
      }
    })());
    return;
  }
  // Allt annat (cross-origin) — låt browsern hantera direkt
});
