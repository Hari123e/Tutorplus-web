// Minimal service worker: lets the site install to the home screen and open fast.
// HTML/JS/CSS are fetched network-first so new deployments show up immediately; assets are cached.
const VERSION = 'bindu-web-v1';
const SHELL = ['app.html', 'index.html', 'css/base.css', 'css/app.css', 'css/landing.css', 'assets/logo.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;           // never touch Firebase / Google traffic
  const isAsset = url.pathname.includes('/assets/');
  e.respondWith(
    isAsset
      ? caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); return res; }))
      : fetch(req).then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); return res; }).catch(() => caches.match(req).then((hit) => hit || caches.match('app.html')))
  );
});
