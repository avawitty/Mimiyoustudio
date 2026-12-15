const CACHE_NAME = 'mimi-pocket-shell-v4';
const APP_SHELL_ASSETS = [
  '/',
  '/manifest.json',
  '/favicon.ico',
  '/favicon-16x16.png',
  '/favicon-32x32.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/assets/aistudio/Mimi.You_Logo_be5cddc0.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || /^\/(z|s|embed)(\/|$)/.test(url.pathname) || url.pathname === '/live') {
    // Hosted publications/embeds must never enter the offline shell cache or bypass revocation.
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          if (url.pathname === '/' && response.ok && !/no-store/i.test(response.headers.get('Cache-Control') || '')) {
            caches.open(CACHE_NAME).then((cache) => cache.put('/', copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('/') || caches.match('/index.html'))
    );
    return;
  }

  const MAX_RUNTIME_CACHE_BYTES = 1_500_000;
  if (
    APP_SHELL_ASSETS.includes(url.pathname) ||
    /\.(?:png|svg|ico|woff2?)$/i.test(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const contentLength = Number(response.headers.get('content-length') || '0');
            const withinSizeBudget =
              APP_SHELL_ASSETS.includes(url.pathname) ||
              (Number.isFinite(contentLength) && contentLength > 0 && contentLength <= MAX_RUNTIME_CACHE_BYTES);
            if (response.ok && withinSizeBudget) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return response;
          })
      )
    );
  }
});
