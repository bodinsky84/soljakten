const CACHE_NAME = 'soljakten-v3';
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/php/filters.php'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(urlsToCache);
    })
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Cache strategy: Stale-While-Revalidate for map tiles and API calls
  if (url.origin.includes('tile.openstreetmap.org') || url.pathname.includes('/php/')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache => {
        return cache.match(event.request).then(response => {
          const fetchPromise = fetch(event.request).then(networkResponse => {
            cache.put(event.request, networkResponse.clone());
            return networkResponse;
          });
          return response || fetchPromise;
        });
      })
    );
  } else {
    // Default strategy: Cache first, fallback to network
    event.respondWith(
      caches.match(event.request).then(response => {
        return response || fetch(event.request);
      })
    );
  }
});
