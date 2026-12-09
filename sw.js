/* Cache do próprio app para abrir offline. Chamadas a outros domínios (Google, cotações) não passam por aqui. */
var V = 'inv-v2';
var FILES = ['./', 'index.html', 'engine.js', 'storage.js', 'quotes.js', 'app.js', 'manifest.webmanifest', 'icon.svg', 'lib/jspdf.umd.min.js', 'lib/jspdf.plugin.autotable.min.js'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    var cp = r.clone(); caches.open(V).then(function (c) { c.put(e.request, cp); }); return r;
  }).catch(function () { return caches.match(e.request); }));
});
