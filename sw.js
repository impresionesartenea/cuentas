// Guarda la app para usarla sin conexión. La misma versión va en index.html (meta version) y en la primera línea de app.js.
const VER = 'cuentas-15', FILES = ['./', 'app.js', 'icono.svg', 'icono-192.png', 'icono-512.png', 'app.webmanifest'];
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

/* avisos de cobro: la app deja la lista en la caché «avisos» y aquí se avisa una sola vez de cada cobro */
let turno = Promise.resolve();
const avisar = () => turno = turno.then(async () => {
  const c = await caches.open('avisos'), P = await c.match('plan'); if (!P || Notification.permission !== 'granted') return;
  const f = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), h = new Date(), t = f(h), m = f(new Date(h.getFullYear(), h.getMonth(), h.getDate() + 1));
  const L = await P.json(), V = await c.match('vistos'), seen = new Set(V ? await V.json() : []), key = x => x.id + '|' + x.d, N = L.filter(x => x.from <= t && t <= x.d && !seen.has(key(x))); if (!N.length) return;
  const eur = n => n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €', when = d => d === t ? 'hoy' : d === m ? 'mañana' : 'el ' + new Date(d + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
  const x = N[0], one = N.length === 1, sum = N.reduce((s, y) => s + y.a, 0);
  await registration.showNotification(one ? x.n + (x.a ? ': ' + eur(x.a) : '') : `${N.length} cobros próximos: ${eur(sum)}`, { body: one ? `Se cobra ${when(x.d)}${x.b ? ' en ' + x.b : ''}` : N.map(y => `${y.n}${y.a ? ', ' + eur(y.a) : ''}, ${when(y.d)}`).join('\n'), icon: 'icono-192.png', tag: 'cobros-' + t + '-' + x.id });
  await c.put('vistos', new Response(JSON.stringify([...L.map(key).filter(k => seen.has(k)), ...N.map(key)])));
}).catch(() => {});
addEventListener('message', e => { if (e.data === 'avisos') e.waitUntil(avisar()); });
addEventListener('periodicsync', e => { if (e.tag === 'avisos') e.waitUntil(avisar()); });
addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(w => w[0] ? w[0].focus() : clients.openWindow('./#mes'))); });
