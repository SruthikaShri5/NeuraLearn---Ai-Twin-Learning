/* NeuraLearn Service Worker v9 — OpenDyslexic offline cache */
const CACHE_NAME = 'neuralearn-v9';
const API_CACHE = 'neuralearn-api-v9';

const SHELL_ASSETS = ['/manifest.json', '/mascot.svg'];

// CDN fonts to cache for offline use
const FONT_URLS = [
  'https://cdn.jsdelivr.net/npm/open-dyslexic@1.0.3/open-dyslexic-regular.css',
  'https://cdn.jsdelivr.net/npm/open-dyslexic@1.0.3/fonts/OpenDyslexic-Regular.otf',
];

// Install: cache shell assets + OpenDyslexic font for offline use
self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then((cache) =>
        cache.addAll(SHELL_ASSETS).catch(() => {})
      ),
      caches.open(CACHE_NAME).then((cache) =>
        Promise.all(
          FONT_URLS.map((url) =>
            fetch(url, { mode: 'cors' })
              .then((res) => { if (res.ok) cache.put(url, res); })
              .catch(() => {}) // silently skip if offline at install time
          )
        )
      ),
    ])
  );
  self.skipWaiting();
});

// Activate: clean old caches immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== API_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;

  // API: network-only
  if (url.hostname.includes('onrender.com') || url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request).catch(() =>
        new Response(JSON.stringify({ error: 'offline' }), { headers: { 'Content-Type': 'application/json' } })
      )
    );
    return;
  }

  // HTML navigation: network-first, fallback to cache (NEVER serve stale index.html first)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(request, clone));
          return res;
        })
        .catch(() => caches.match('/index.html').then((r) => r || fetch('/index.html')))
    );
    return;
  }

  // CDN fonts (OpenDyslexic): cache-first so they work offline
  if (url.hostname.includes('jsdelivr.net') || url.hostname.includes('cdn.jsdelivr.net')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(request, clone));
          }
          return res;
        }).catch(() => new Response('', { status: 503 }));
      })
    );
    return;
  }

  // JS/CSS/images: cache-first (these are content-hashed so safe to cache)
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((res) => {
        if (res.ok && url.pathname.match(/\.(js|css|png|svg|woff2|woff|ttf)$/)) {
          const cloned = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(request, cloned));
        }
        return res;
      }).catch(() => new Response('', { status: 503 }));
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-quiz-results') {
    event.waitUntil(
      self.clients.matchAll().then((clients) =>
        clients.forEach((c) => c.postMessage({ type: 'SYNC_QUIZZES' }))
      )
    );
  }
});
