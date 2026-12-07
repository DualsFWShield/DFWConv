const CACHE_NAME = 'dfwconv-static-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-monochrome.svg',
  './css/app.css',
  './js/main.js',
  './js/zip-reader.js',
  './js/parser.js',
  './js/demo-data.js',
  './js/analytics.js',
  './js/charts.js',
  './js/chat-ui.js',
  './js/stats-ui.js',
  './js/unique-features.js',
  './js/llm-studio.js',
  './dfws-core/css/dfws-core.css',
  './dfws-core/css/dfws-tokens.css',
  './dfws-core/css/dfws-components.css',
  './dfws-core/css/themes/presets.css',
  './dfws-core/css/themes/style-standard.css',
  './dfws-core/css/themes/style-liquid-glass.css',
  './dfws-core/css/themes/style-nothing.css',
  './dfws-core/css/themes/style-flat.css',
  './dfws-core/css/themes/style-neon.css',
  './dfws-core/js/dfws-bootstrap.js',
  './dfws-core/js/dfws-engine.js',
  './dfws-core/js/dfws-shell.js',
  './dfws-core/apps-registry.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      });
    })
  );
});
