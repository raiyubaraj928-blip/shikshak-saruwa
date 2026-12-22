const CACHE_NAME = 'shikshak-saruwa-v16';
const FONT_CACHE_NAME = 'shikshak-saruwa-fonts-v5';
const MAX_DYNAMIC_ENTRIES = 50;
const NAVIGATE_TIMEOUT_MS = 1800;
const PRELOAD_TIMEOUT_MS = 1500;

// Ultra-light install footprint (<10KB) so Service Worker installs instantaneously on 2G/3G data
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

function fetchWithTimeout(req, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('network-timeout')), timeoutMs);
    fetch(req)
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function refreshShellInBackground(req, cache) {
  void fetchWithTimeout(req, 5000)
    .then((fresh) => {
      if (fresh && fresh.ok) void cache.put('/', fresh.clone());
    })
    .catch(() => undefined);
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

  // Never intercept API streams, Firestore, Auth, Google sign-in, or Vite dev module URLs
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/__vite') ||
    url.searchParams.has('v') ||
    url.searchParams.has('t') ||
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.hostname.includes('securetoken.googleapis.com') ||
    url.hostname.includes('firebase') ||
    url.hostname.includes('accounts.google.com')
  ) {
    return;
  }

  // Strict Cache-First for Google Fonts (zero repeat cellular data usage)
  if (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.open(FONT_CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetchWithTimeout(req, 4000)
            .then((res) => {
              if (res && res.ok) void cache.put(req, res.clone());
              return res;
            })
            .catch(() => cached || Response.error());
        })
      )
    );
    return;
  }

  // Only handle same-origin requests below
  if (url.origin !== self.location.origin) return;

  // Adaptive Navigation Handling:
  // - Save-Data mode with cached shell: serve 0ms instant shell & silently refresh in background
  // - Normal mode: fast 1.8s race against network so fluctuating tower handoffs never freeze the screen
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedShell = (await cache.match('/')) || (await caches.match(req));

        if (cachedShell && saveData) {
          refreshShellInBackground(req, cache);
          return cachedShell;
        }

        try {
          const preloadTimer = new Promise((resolve) =>
            setTimeout(() => resolve(undefined), PRELOAD_TIMEOUT_MS)
          );
          const preloaded = await Promise.race([event.preloadResponse, preloadTimer]);
          if (preloaded && preloaded.ok) {
            void cache.put('/', preloaded.clone());
            return preloaded;
          }
          const res = await fetchWithTimeout(req, NAVIGATE_TIMEOUT_MS);
          if (res && res.ok) {
            void cache.put('/', res.clone());
          }
          return res;
        } catch {
          if (cachedShell) {
            refreshShellInBackground(req, cache);
            return cachedShell;
          }
          return Response.error();
        }
      })()
    );
    return;
  }

  // Content-hashed immutable bundles (/assets/*): STRICT Cache-First (saves ~320KB on every repeat visit)
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetchWithTimeout(req, 8000)
            .then((res) => {
              if (res && res.ok) {
                void cache
                  .put(req, res.clone())
                  .then(() => trimCache(CACHE_NAME, MAX_DYNAMIC_ENTRIES));
              }
              return res;
            })
            .catch(() => cached || Response.error());
        })
      )
    );
    return;
  }

  // Other same-origin static files (icons, manifest): Cache-first in Save-Data mode, SWR otherwise
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((cached) => {
        if (cached && saveData) return cached;
        const networkFetch = fetchWithTimeout(req, 5000)
          .then((res) => {
            if (res && res.ok) {
              void cache
                .put(req, res.clone())
                .then(() => trimCache(CACHE_NAME, MAX_DYNAMIC_ENTRIES));
            }
            return res;
          })
          .catch(() => cached || Response.error());
        return cached || networkFetch;
      })
    )
  );
});
