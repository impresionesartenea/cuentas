// Guarda la app para usarla sin conexión. La misma versión va en index.html (meta version) y en la primera línea de app.js.
const VER = 'cuentas-10', FILES = ['./', 'app.js', 'icono.svg', 'icono-192.png', 'icono-512.png', 'app.webmanifest'];
async function install() {
  const got = await Promise.all(FILES.map(async f => { const r = await fetch(new Request(f, { cache: 'reload' })); if (!r.ok || ((f === './' || f === 'app.js') && !(await r.clone().text()).includes(VER + '"'))) throw Error(f); return [f, r]; }));
  const c = await caches.open(VER); await Promise.all(got.map(([f, r]) => c.put(f, r)));
}
addEventListener('install', e => e.waitUntil(install().then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('cuentas-') && x !== VER).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url), own = u.origin === location.origin; if (e.request.method !== 'GET' || !(own || /(^|\.)(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  e.respondWith(caches.open(VER).then(async c => { const h = await c.match(e.request, { ignoreSearch: own }); if (h) return h; const r = await fetch(e.request); if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }));
});