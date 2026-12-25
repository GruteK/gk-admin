// GK Launcher Admin: gör sidan installerbar och öppningsbar utan nät.
// Nätet först, så att nya versioner (PAGE_VERSION) alltid hämtas när det går. Cachen används bara offline.
const CACHE = 'gk-admin-v40';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'manifest.webmanifest', 'icons/icon-192.png'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  // Bara sidans egna filer. Anrop till Apps Script och annat går orört förbi.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.searchParams.has('nocache')) return; // versionskollen ska alltid gå mot nätet
  // Startsidan sparas som './'. Andra sidor (t.ex. ronny.html) sparas under sitt eget namn, så att de inte skriver över den.
  const start = req.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname);
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(start ? './' : req, copy)); }
    return res;
  }).catch(() => caches.match(start ? './' : req, { ignoreSearch: req.mode === 'navigate' })));
});
