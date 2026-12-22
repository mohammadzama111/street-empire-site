/* Street Empire — offline shell. Bump CACHE when the site changes. */
var CACHE = 'street-empire-v2';
var SHELL = [
  '/', '/index.html', '/styles.css', '/app.js',
  '/assets/keyart.jpg', '/assets/icon-192.png',
  '/game/index.html', '/game/js/main.js', '/game/js/Sky.js', '/game/js/three.module.min.js'
];
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL).catch(function () {}); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  var path = new URL(req.url).pathname;
  var immutable = path.indexOf('/game/') === 0 || path.indexOf('/assets/') === 0;

  if (immutable) {
    e.respondWith(caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      });
    }));
    return;
  }

  // shell: network first so a deploy is picked up, cache as the offline fallback
  e.respondWith(fetch(req).then(function (res) {
    var copy = res.clone();
    caches.open(CACHE).then(function (c) { c.put(req, copy); });
    return res;
  }).catch(function () {
    return caches.match(req).then(function (m) { return m || (req.mode === 'navigate' ? caches.match('/index.html') : undefined); });
  }));
});
