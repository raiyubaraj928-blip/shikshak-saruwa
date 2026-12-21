const CACHE_NAME = 'shikshak-saruwa-v7';
const FONT_CACHE_NAME = 'shikshak-saruwa-fonts-v4';
const MAX_DYNAMIC_ENTRIES = 60;
// Ultra-light install footprint (<10KB) so Service Worker installs effortlessly on 2G/3G cellular data
const CORE_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/icon.svg',
];

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxEntries) {
      const overflow = keys.length - maxEntries;
      await Promise.all(keys.slice(0, overflow).map((req) => cache.delete(req)));
    }
  } catch {
    // Ignore cleanup errors
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      caches.keys().then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k !== FONT_CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      ),
      self.registration.navigationPreload
        ? self.registration.navigationPreload.enable().catch(() => undefined)
        : Promise.resolve(),
    ])
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const saveData = req.headers.get('Save-Data') === 'on';

  // Cache-first for Google Fonts (zero repeat cellular data usage)
  if (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.open(FONT_CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req)
            .then((res) => {
              if (res.ok) cache.put(req, res.clone());
              return res;
            })
            .catch(() => cached || Response.error());
        })
      )
    );
    return;
  }

  // Never intercept API streams, Firestore, or Auth endpoints
  if (
    url.pathname.startsWith('/api/') ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('firebase') ||
    url.hostname.includes('google.com')
  ) {
    return;
  }

  // Network-first with Navigation Preload for HTML (instant deploy updates + fallback when offline)
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const preloaded = await event.preloadResponse;
          if (preloaded) {
            const clone = preloaded.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
            return preloaded;
          }
          const res = await fetch(req);
          const clone = res.clone();
          void caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          return res;
        } catch {
          return (await caches.match('/')) || Response.error();
        }
      })()
    );
    return;
  }

  // Same-origin static assets: Cache-first in Data-Saver mode, Stale-While-Revalidate normally
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached && saveData) return cached;
          const networkFetch = fetch(req)
            .then((res) => {
              if (res.ok) {
                void cache.put(req, res.clone()).then(() => trimCache(CACHE_NAME, MAX_DYNAMIC_ENTRIES));
              }
              return res;
            })
            .catch(() => cached);
          return cached || networkFetch;
        })
      )
    );
  }
});
