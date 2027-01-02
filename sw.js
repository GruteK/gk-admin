// GK Launcher Admin: gör sidan installerbar och öppningsbar utan nät.
// Sidorna: nätet först, så att nya versioner (PAGE_VERSION) alltid hämtas när det går. Cachen används bara offline.
// Filer med ?v= har samma innehåll så länge adressen är densamma: de visas direkt ur cachen, och hämtas om i bakgrunden när
// kopian är äldre än tio minuter (om en ändring råkat behålla numret).
const CACHE = 'gk-admin-v47';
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
  if (url.searchParams.has('v') && req.mode !== 'navigate') { e.respondWith(numrerad(e, req, url)); return; }
  const start = req.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname);
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(start ? './' : req, copy)); }
    return res;
  }).catch(() => caches.match(start ? './' : req, { ignoreSearch: req.mode === 'navigate' })));
});
async function numrerad(e, req, url){
  const c = await caches.open(CACHE), hit = await c.match(req);
  const hamta = async () => {
    const res = await fetch(req, { cache:'no-cache' });
    if (res.ok) {
      const copy = res.clone();
      e.waitUntil((async () => {
        await c.put(req, copy);
        // Bara den senaste versionen av varje fil sparas.
        for (const k of await c.keys()) { const u = new URL(k.url); if (u.pathname === url.pathname && u.search !== url.search) await c.delete(k); }
      })().catch(() => {}));
    }
    return res;
  };
  if (!hit) return hamta();
  if (!(Date.now() - Date.parse(hit.headers.get('date')) < 600000)) e.waitUntil(hamta().catch(() => {}));
  return hit;
}
