// Service worker: guarda la aplicación en el dispositivo para usarla sin conexión.
const VERSION = 'diligencias-v7';
const ASSETS = [
  './', './index.html', './app.js', './fill.js', './template.js', './template_completo.js',
  './vendor/jszip.min.js', './manifest.json', './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) { return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); })); })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.match(event.request).then(function (r) { return r || fetch(event.request); }));
});
