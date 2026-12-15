// KegelBuddy Service Worker – macht die App offline nutzbar.
// Bei neuer Version CACHE hochzählen (passend zur APP_VERSION).
const CACHE = 'kegelbuddy-v0.15';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'css/app.css',
  'js/app.js', 'js/ui.js', 'js/icons.js', 'js/i18n.js', 'js/i18n-en.js', 'js/theme.js', 'js/seed-games.js', 'js/sounds-data.js',
  'mp/mp.js', 'mp/api.js', 'mp/engines.js', 'mp/engines-more.js', 'mp/engine-utils.js', 'mp/config.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
// Aus dem Cache sofort antworten, im Hintergrund aktualisieren.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith('http')) return;
  // Nur eigene Dateien und den Supabase-Client (CDN) zwischenspeichern. Anfragen an die
  // Supabase-API (Spielstände!) dürfen NIE aus dem Cache kommen.
  const u = new URL(req.url);
  if (u.origin !== self.location.origin && u.hostname !== 'cdn.jsdelivr.net') return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      const net = fetch(req)
        .then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })
        .catch(() => hit);
      return hit || net;
    })
  );
});
