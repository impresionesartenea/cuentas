const VER = "cuentas-20";
'use strict';
/* Datos: S.m['2027-01'] = { ok, r: lo que sobró, inc:{id:{n,a,f}}, fix:{id:{n,a,k,p,r,f,u}}, cat:{id:{n,a}}, tx:{id:{d,a,c,n,t}} }
   fix.k: f factura, d deuda, a ahorro · p pagado · r importe real · f:0 no se repite · u último mes */
const $ = id => document.getElementById(id), KEY = 'cuentas-datos', GK = 'cuentas-gh', BK = 'cuentas-base';
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
const fresh = () => ({ v: 1, set: { d: 25 }, m: {} });
let S = read(KEY, null) || fresh(), gh = read(GK, null), K, view = 'mes', step = 'inc', kind = 'g', pickCat = '', filter = '', query = '', drawn = '';
const clone = o => JSON.parse(JSON.stringify(o)), vals = o => Object.values(o || {}), ents = o => Object.entries(o || {});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), cap = s => s[0].toUpperCase() + s.slice(1);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6), pad = n => String(n).padStart(2, '0'), r2 = n => Math.round(n * 100) / 100;
const nf = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
const eur = n => nf.format(r2(n) || 0) + ' €', val = n => n ? nf.format(n).replace(/\./g, '') : '';
const sumBy = (a, f) => r2(a.reduce((t, x) => t + (f(x) || 0), 0));
function num(t) { t = String(t).replace(/[^\d,.-]/g, ''); if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); const n = parseFloat(t); return Number.isFinite(n) ? r2(n) : 0; }

/* meses: con inicio después del 15, «enero» empieza en diciembre */
const shift = (k, n) => { const [y, m] = k.split('-').map(Number), d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const name = (k, y) => MES[+k.slice(5) - 1] + (y ? ' ' + k.slice(0, 4) : '');
function span(k) { const [y, m] = k.split('-').map(Number), d = S.set.d, o = d > 15 ? 2 : 1; return [new Date(y, m - o, d), new Date(y, m - o + 1, d - 1)]; }
function keyOf(dt) { const k = dt.getFullYear() + '-' + pad(dt.getMonth() + 1), d = dt.getDate(); return S.set.d > 15 ? (d >= S.set.d ? shift(k, 1) : k) : (d < S.set.d ? shift(k, -1) : k); }
const shortD = d => d.getDate() + ' ' + MES[d.getMonth()].slice(0, 3);
K = keyOf(new Date());

const eff = x => x.p && x.r ? x.r : x.a || 0;
function totals(m) {
  const fx = k => sumBy(vals(m?.fix).filter(x => x.k === k && x.p), eff), t = { inc: sumBy(vals(m?.inc), x => x.a), rem: m?.r || 0, f: fx('f'), d: fx('d'), a: fx('a'), sp: sumBy(vals(m?.tx), x => x.a), by: {} };
  for (const x of vals(m?.tx)) t.by[x.c] = r2((t.by[x.c] || 0) + x.a);
  t.in = r2(t.inc + t.rem); t.fix = r2(t.f + t.d + t.a); t.left = r2(t.in - t.fix - t.sp); t.all = sumBy(vals(m?.fix), eff); t.due = sumBy(vals(m?.fix).filter(x => !x.p), x => x.a);
  t.lim = sumBy(vals(m?.cat), x => x.a); t.room = sumBy(ents(m?.cat).filter(([, c]) => c.a), ([id, c]) => c.a - (t.by[id] || 0)); t.end = r2(t.in - t.all - sumBy(ents(m?.cat), ([id, c]) => Math.max(c.a || 0, t.by[id] || 0)) - sumBy(ents(t.by).filter(([id]) => !m.cat[id]), e => e[1])); return t;
}
const M = () => S.m[K], prevKey = k => Object.keys(S.m).filter(x => x < k && S.m[x].ok).sort().pop();
function save(quiet) { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { note('No queda sitio para guardar en este dispositivo.'); } plan(); if (!quiet) { if ($('toast').querySelector('button')) $('toast').hidden = true; later(); } }
let tT; function note(t, undo) { const el = $('toast'); el.innerHTML = `<span>${esc(t)}</span>${undo ? '<button type="button">Deshacer</button>' : ''}`; el.hidden = true; void el.offsetWidth; el.hidden = false; if (undo) el.querySelector('button').onclick = () => { undo(); el.hidden = true; }; clearTimeout(tT); tT = setTimeout(() => el.hidden = true, undo ? 7000 : 3800); }
function change(text, fn) { const old = JSON.stringify(S); fn(); save(); render(); note(text, () => { S = JSON.parse(old); save(); render(); }); }

/* tarro impreso por capas: lo verde es lo que queda */
function jar(t) {
  const el = $('jar'), W = el.clientWidth || 340, H = 236, N = 41, st = 5.4, cx = Math.min(W * .27, 150), hw = Math.min(W * .25, 118);
  const parts = [['Queda', Math.max(0, t.left), '#baecc9'], ['Gastos', t.sp, '#f2ecf8'], ['Ahorro', t.a, '#8fd0e8'], ['Deudas', t.d, '#ff9dbd'], ['Facturas', t.f, '#a384dc']].filter(p => p[1] > 0), tot = parts.reduce((s, p) => s + p[1], 0);
  let acc = 0, from = 0; for (const p of parts) { acc += p[1]; p.i = from; p.j = Math.max(from + 1, Math.round(acc / tot * N)); from = p.j; }
  const w = i => { const u = i / (N - 1); return hw * (u < .06 ? .86 + u * 2.3 : u < .7 ? 1 : u < .86 ? 1 - .36 * (1 - Math.cos((u - .7) / .16 * Math.PI)) / 2 : u > .93 ? .72 : .64); }, y = i => H - 6 - i * st;
  let s = ''; for (let i = 0; i < N; i++) { const p = parts.find(p => i >= p.i && i < p.j); s += `<path class="ly" style="--n:${i}" d="M${cx - w(i)} ${y(i)}H${cx + w(i)}" stroke="${p ? p[2] : '#ffffff24'}" stroke-width="4" stroke-linecap="round"/>`; }
  let last = H + 30; const X = cx + hw + Math.min(34, W * .07);
  for (const [n, p] of parts.entries()) { const mid = (p.i + Math.min(p.j, N) - 1) / 2; p.y = Math.min(y(mid), last - 41, H - 22); p.y = Math.max(p.y, 14 + (parts.length - 1 - n) * 41); last = p.y; s += `<path d="M${cx + w(mid) + 7} ${y(mid)}L${X - 7} ${p.y}" stroke="#ffffff55" fill="none"/><circle cx="${X}" cy="${p.y - 1}" r="4" fill="${p[2]}"/><text x="${X + 12}" y="${p.y + 1}">${p[0]}</text><text class="v" x="${X + 12}" y="${p.y + 19}">${eur(p[1])}</text>`; }
  if (!parts.length) s += `<text x="${X}" y="${H / 2 - 6}">Vacío: pon primero</text><text x="${X}" y="${H / 2 + 14}">lo que entra</text>`;
  el.setAttribute('viewBox', `0 0 ${W} ${H}`); el.innerHTML = s; el.setAttribute('aria-label', parts.map(p => p[0] + ' ' + eur(p[1])).join(', ') || 'Tarro vacío');
  el.classList.toggle('build', drawn !== K); drawn = K; // solo se imprime al cambiar de mes
}
function hero() { const t = totals(M()), past = K < keyOf(new Date()); $('plabel').textContent = t.left < 0 ? 'Te has pasado' : past ? `En ${name(K)} te quedaron` : `Te quedan en ${name(K)}`; $('left').textContent = eur(t.left); $('left').className = t.left < 0 ? 'neg' : ''; $('k1').textContent = eur(t.in); $('k2').textContent = eur(t.fix); $('k3').textContent = eur(t.sp); jar(t); }

/* editor de ingresos, fijos y límites */
const KN = { f: 'Facturas', d: 'Deudas', a: 'Ahorro' };
/* grupos de facturas: se deducen del nombre salvo que se elija uno (x.g). Manda el primero que encaja */
const GR = [
  ['alq', 'Alquiler', /\b(alquiler|renta)\b/],
  ['dis', 'Distribuidoras', /\b(luz|gas|agua|electric\w*|endesa|iberdrola|naturgy|repsol|totalenergies|holaluz|octopus|canal)\b/],
  ['tel', 'Teléfono e internet', /\b(movil|telefono|internet|fibra|movistar|vodafone|orange|yoigo|masmovil|digi|o2|pepephone|lowi|jazztel|simyo)\b/],
  ['sub', 'Suscripciones', /\b(hbo|max|netflix|disney|amazon|prime|spotify|apple|icloud|google|youtube|chat ?gpt|claude|crunchyroll|patreon|dazn|filmin|revolut|xbox|playstation|nintendo|canva|adobe|microsoft|office|n3d|suscripcion\w*|membresia)\b/],
  ['seg', 'Seguros', /\b(seguros?|apple ?care|mapfre|mutua|allianz|axa|sanitas|adeslas|ocaso|santalucia|linea directa)\b/],
  ['casa', 'Casa y locales', /\b(hipoteca|comunidad|garaje|trastero|local|casa|piso|alarma)\b/],
  ['car', 'Coche', /\b(coche|race|moto|itv|taller|parking|peaje|renting)\b/],
  ['pre', 'Préstamos', /\b(prestamo|credito|deuda\w*|financiacion|cetelem|cofidis)\b/],
  ['sal', 'Salud y deporte', /\b(gimnasio|gym|fitboxing|crossfit|yoga|piscina|dentista|medico|fisio\w*|psicolog\w*)\b/],
  ['imp', 'Impuestos', /\b(ibi|impuestos?|hacienda|autonomos?|irpf|iva|tasas?|multas?|gestoria)\b/],
  ['otr', 'Otras', /^/]];
const GN = Object.fromEntries(GR), flat = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function guess(n) { const s = flat(n); if (GR.find(g => g[0] === 'seg')[2].test(s)) return 'seg'; return GR.find(g => g[2].test(s))[0]; }
const grp = x => x.g === 'casa' && guess(x.n) === 'alq' ? 'alq' : GN[x.g] ? x.g : guess(x.n), opened = new Set();
/* lista de partida: facturas corrientes sin importe */
const SG = { alq: ['Alquiler'], dis: ['Luz', 'Gas'], sub: ['HBO', 'Amazon', 'Spotify', 'Apple 1', 'Apple 2', 'ChatGPT', 'Revolut', 'Crunchyroll', 'Disney', 'N3D', 'Patreon'], seg: ['Seguro', 'Seguro 2', 'Seguro coche', 'Seguro coche 2', 'Apple Care'], casa: ['Garaje', 'Trastero', 'Local'], car: ['Coche', 'RACE'], pre: ['Préstamo'], sal: ['Gimnasio', 'Fitboxing'], otr: ['Cine'] };
const bare = s => flat(s).replace(/[^a-z0-9]/g, ''), starter = have => { const h = new Set(vals(have).map(x => bare(x.n))), o = {}; for (const [g, L] of ents(SG)) for (const n of L) if (!h.has(bare(n))) o['b-' + bare(n)] = { n, a: 0, k: 'f', g }; return o; };
function bills(m) {
  return GR.map(([g, n]) => { const L = ents(m.fix).filter(([, x]) => x.k === 'f' && grp(x) === g); if (!L.length && !SG[g]) return '';
    return `<details class="gr" data-gr="${g}" ${opened.has(g) ? 'open' : ''}><summary><span>${n}<small data-t="n:${g}"></small><small class="ok" data-t="q:${g}"></small></span><b data-t="g:${g}"></b></summary>${L.map(([i, x]) => row('fix', i, x)).join('')}<button type="button" class="link" data-new="f" data-in="${g}">Añadir aquí</button></details>`; }).join('');
}
/* bancos: S.set.b = { id: nombre }; cada fijo o límite lleva el suyo en x.b */
const banks = () => S.set.b || { b1: 'Banco 1', b2: 'Banco 2', b3: 'Banco 3', b4: 'Banco 4', b5: 'Banco 5' }, bankOf = x => x.b && banks()[x.b] ? x.b : '';
const bankOpts = v => `<option value="">Sin banco</option>${ents(banks()).map(([i, n]) => `<option value="${esc(i)}" ${v === i ? 'selected' : ''}>${esc(n)}</option>`).join('')}`;
/* vale para este mes y los siguientes que ya estén preparados */
function setAll(g, id, f, v) { const o = M()[g][id]; for (const [k, m] of ents(S.m)) if (k >= K) for (const x of k === K || m[g][id] ? [m[g][id]] : vals(m[g]).filter(y => y.k === o.k && bare(y.n) === bare(o.n))) if (v) x[f] = v; else delete x[f]; }
function bankMap() { const o = {}; for (const k of Object.keys(S.m).sort()) for (const g of ['fix', 'cat']) for (const x of vals(S.m[k][g])) if (x.b || x.dd) o[g + bare(x.n)] = { ...(x.b ? { b: x.b } : {}), ...(x.dd ? { dd: x.dd } : {}) }; return o; }
function editBanks() {
  ask(`<h2>Tus bancos</h2><div class="grid">${ents(banks()).map(([i, n], j) => `<label class="w2">Cuenta ${j + 1}<input data-b="${esc(i)}" value="${esc(n)}" autocomplete="off" maxlength="40"></label>`).join('')}<label class="w2">Añadir otra<input data-b="${uid()}" autocomplete="off" maxlength="40"></label></div><p class="hint">Pon solo el nombre del banco, sin el número de cuenta. Si dejas uno vacío, se quita y sus pagos quedan sin banco.</p>`,
    () => { const o = {}; $('dform').querySelectorAll('[data-b]').forEach(e => { if (e.value.trim()) o[e.dataset.b] = e.value.trim(); }); change('Bancos guardados', () => { S.set.b = o; }); });
}
function assign() {
  const m = M(), L = [...ents(m.fix).map(e => ['fix', ...e]), ...ents(m.cat).map(e => ['cat', ...e])].filter(([, , x]) => x.n || x.a), am = (g, x) => g === 'fix' ? eff(x) : x.a;
  const ln = ([g, i, x]) => `<label class="asg"><span>${esc(x.n || 'Sin nombre')}<small>${am(g, x) ? eur(am(g, x)) : 'Sin importe'}${g === 'cat' ? ', límite del día a día' : ''}</small></span><select data-g="${g}" data-i="${esc(i)}">${bankOpts(bankOf(x))}</select></label>`;
  const A = L.filter(([g, , x]) => am(g, x)), B = L.filter(([g, , x]) => !am(g, x));
  ask(`<h2>¿Desde qué banco se paga?</h2>${A.map(ln).join('') || '<p>Todavía no hay pagos con importe.</p>'}${B.length ? `<details ${A.length ? '' : 'open'}><summary>Sin importe todavía (${B.length})</summary>${B.map(ln).join('')}</details>` : ''}`,
    () => { const C = [...$('dform').querySelectorAll('select')].filter(e => e.value !== bankOf(m[e.dataset.g][e.dataset.i])); if (C.length) change('Bancos asignados', () => C.forEach(e => setAll(e.dataset.g, e.dataset.i, 'b', e.value))); });
}
/* día de cobro: x.dd = 1 a 31. Cae dentro del mes de cuentas; en meses cortos, el último día */
const dayOf = v => { const n = Math.round(num(v)); return n >= 1 && n <= 31 ? n : 0; }, day0 = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }, lead = () => S.set.av ?? 2;
function dueDate(x, k) { if (!x.dd) return null; const [a, b] = span(k); for (const z of [a, b]) { const y = z.getFullYear(), m = z.getMonth(), d = new Date(y, m, Math.min(x.dd, new Date(y, m + 1, 0).getDate())); if (d >= a && d <= b) return d; } return null; }
function dueTxt(x, k = K) { const d = dueDate(x, k); if (!d) return null; const n = Math.round((d - day0()) / 864e5); return { d, soon: n <= lead(), t: n < 0 ? 'Tocaba el ' + shortD(d) : n === 0 ? 'Se cobra hoy' : n === 1 ? 'Se cobra mañana' : 'Se cobra el ' + shortD(d) }; }
function setDays() {
  const m = M(); if (!m) return note('Prepara primero el mes.'); const L = ents(m.fix).filter(([, x]) => x.n || x.a), A = L.filter(([, x]) => eff(x)), B = L.filter(([, x]) => !eff(x));
  const ln = ([i, x]) => `<label class="asg dy"><span>${esc(x.n || 'Sin nombre')}<small>${eff(x) ? eur(eff(x)) : 'Sin importe'}</small></span><input data-i="${esc(i)}" inputmode="numeric" value="${+x.dd || ''}" placeholder="Día" aria-label="Día de cobro de ${esc(x.n)}" autocomplete="off"></label>`;
  ask(`<h2>¿Qué día te lo cobran?</h2><p>Pon solo el día del mes, del 1 al 31. Se repite en los meses siguientes.</p>${A.map(ln).join('')}${B.length ? `<details ${A.length ? '' : 'open'}><summary>Sin importe todavía (${B.length})</summary>${B.map(ln).join('')}</details>` : ''}`,
    () => { const E = [...$('dform').querySelectorAll('input[data-i]')], bad = E.find(e => e.value.trim() && !dayOf(e.value)); if (bad) { note('El día tiene que ser del 1 al 31.'); bad.focus(); return false; }
      const C = E.filter(e => dayOf(e.value) !== (m.fix[e.dataset.i].dd || 0)); if (C.length) change('Días de cobro guardados', () => C.forEach(e => setAll('fix', e.dataset.i, 'dd', dayOf(e.value)))); });
}
/* cobros sin pagar de este mes y del siguiente; si el siguiente no está preparado, se deduce del último */
function dues() {
  const now = keyOf(new Date()), out = [];
  for (const k of [now, shift(now, 1)]) { const pk = S.m[k] ? k : Object.keys(S.m).filter(x => x < k).sort().pop(); if (!pk) continue;
    for (const [i, x0] of ents(S.m[pk].fix)) { if (pk !== k && (x0.f === 0 || (x0.u && x0.u < k))) continue; const x = pk === k ? x0 : { ...x0, p: 0 }, d = dueDate(x, k); if (!d || x.p || !(x.n || x.a)) continue; const f = new Date(d); f.setDate(f.getDate() - lead()); out.push({ id: k + '/' + i, i, x, k, n: x.n || 'Un pago', a: x.a || 0, d: iso(d), from: iso(f), b: bankOf(x) ? banks()[x.b] : '' }); } }
  return out.sort((a, b) => a.d.localeCompare(b.d));
}
/* cuánto enviar a cada cuenta: sus fijos, pagados o no, y los límites que se gastan desde ella */
/* resumen de un grupo de fijos: lo que falta va primero; lo retenido no falta, pero tampoco está cobrado */
function owed(L) {
  const s = f => sumBy(L.filter(f), eff), due = s(x => !x.p), held = s(x => x.p && x.h), paid = s(x => x.p && !x.h);
  return !L.length ? '' : (due ? `<small class="due">Falta por pagar: ${eur(due)}</small>` : held ? '' : '<small class="ok">Todo pagado</small>') + (held ? `<small>Retenido: ${eur(held)}</small>` : '') + (paid && (due || held) ? `<small>Ya pagado: ${eur(paid)}</small>` : '');
}
const dueFirst = L => [...L].sort((a, b) => !!a.p - !!b.p || (a.p ? 0 : (dueDate(a, K) || 9e15) - (dueDate(b, K) || 9e15)));
function byBank(m) {
  const L = [...dueFirst(vals(m.fix).filter(x => eff(x))).map(x => ({ n: x.n, a: eff(x), b: bankOf(x), p: x.p && !x.h, s: x.p ? paidTxt(x) : dueTxt(x)?.t || 'Por pagar' })), ...vals(m.cat).filter(x => x.a).map(x => ({ n: x.n, a: x.a, b: bankOf(x), s: 'Límite del día a día' }))];
  const box = (id, n) => { const I = L.filter(x => x.b === id), F = vals(m.fix).filter(x => eff(x) && bankOf(x) === id); if (!id && !I.length) return '';
    return `<details class="gr" data-gr="bk-${esc(id)}" ${opened.has('bk-' + id) ? 'open' : ''}><summary><span class="${id ? '' : 'warn'}">${esc(n)}${owed(F) || `<small>${I.length ? 'Solo límites del día a día' : 'Nada asignado'}</small>`}</span><b>${eur(sumBy(I, x => x.a))}</b></summary>${I.length ? `<ul>${I.map(x => `<li class="ln ${x.p ? 'on' : ''}"><span>${esc(x.n || 'Sin nombre')}<small>${x.s}</small></span><b>${eur(x.a)}</b></li>`).join('')}</ul>` : '<p class="hint" style="margin:0 4px 14px">Pulsa «Asignar pagos a los bancos».</p>'}</details>`; };
  return `<div class="gh"><h3>Enviar a cada banco</h3><b>${eur(sumBy(L.filter(x => x.b), x => x.a))}</b></div><div class="owed">${owed(vals(m.fix).filter(x => eff(x)))}</div><button type="button" class="link ed" data-banks>Cambiar nombres</button>${ents(banks()).map(([i, n]) => box(i, n)).join('')}${box('', 'Sin banco')}<button type="button" class="btn" data-asg>Asignar pagos a los bancos</button>`;
}
function newBill() {
  ask(`<h2>Nueva factura</h2><div class="grid"><label class="w2">Nombre<input id="e-n" autocomplete="off"></label><label>Importe<input id="e-a" inputmode="decimal" placeholder="0,00"></label><label>Grupo<select id="e-g"><option value="">Automático</option>${GR.map(([g, n]) => `<option value="${g}">${n}</option>`).join('')}</select></label><label>Banco<select id="e-b">${bankOpts('')}</select></label><label>Día en que se cobra<input id="e-dd" inputmode="numeric" placeholder="1 a 31" autocomplete="off"></label></div>`,
    () => { const n = $('e-n').value.trim(); if (!n) { note('Pon un nombre.'); return false; } const x = { n, a: num($('e-a').value), k: 'f' }; if ($('e-g').value) x.g = $('e-g').value; if ($('e-b').value) x.b = $('e-b').value; const dd = dayOf($('e-dd').value); if (dd) x.dd = dd; M().fix[uid()] = x; opened.add(grp(x)); save(); render(); hero(); });
}
function row(g, id, x) { const l = esc(x.n || 'nueva línea'); return `<div class="row ${g === 'fix' ? 'ck' : ''} ${x.p ? 'paid' : ''}" data-g="${g}" data-id="${esc(id)}">${g === 'fix' ? `<input type="checkbox" data-p ${x.p ? 'checked' : ''} aria-label="Pagado: ${l}">` : ''}<input data-f="n" value="${esc(x.n)}" placeholder="Nombre" aria-label="Nombre" autocomplete="off"><input class="am" data-f="a" value="${val(g === 'fix' ? eff(x) : x.a)}" placeholder="0,00" inputmode="decimal" aria-label="Importe de ${l}" autocomplete="off"><button type="button" class="ic" data-more aria-label="Opciones de ${l}">⋯</button></div>`; }
function editor() {
  const m = M(), seg = [['inc', 'Ingresos'], ['fix', 'Fijos'], ['cat', 'Límites']].map(([k, n]) => `<button type="button" data-step="${k}" aria-pressed="${step === k}">${n}</button>`).join('');
  let h = `<div class="seg">${seg}</div><div class="rep" aria-live="polite"></div>`;
  if (step === 'inc') {
    const pk = prevKey(K), pl = pk ? totals(S.m[pk]).left : 0;
    h += `<label class="remb"><span><b>Remanente</b><small>Lo que sobró del mes anterior</small></span><input id="rem" value="${val(m.r)}" placeholder="0,00" inputmode="decimal" autocomplete="off"></label>${pk && pl > 0 && !m.r ? `<button type="button" class="link" data-rem="${pl}">Usar ${eur(pl)} que quedaron en ${name(pk)}</button>` : ''}
      <div class="gh"><h3>Entra todos los meses</h3><b data-t="always"></b></div>${ents(m.inc).filter(([, x]) => x.f !== 0).map(([i, x]) => row('inc', i, x)).join('')}<button type="button" class="link" data-new="inc">Añadir ingreso fijo</button><p class="hint" style="margin-top:0">Se copian solos al preparar cada mes.</p>
      <div class="gh"><h3>Solo este mes</h3><b data-t="extra"></b></div>${ents(m.inc).filter(([, x]) => x.f === 0).map(([i, x]) => row('inc', i, x)).join('')}<button type="button" class="link" data-new="extra">Añadir ingreso suelto</button>`;
  } else if (step === 'fix') {
    h += '<p class="hint" style="margin-top:16px">No se quitan de lo que tienes hasta que marcas la casilla.</p>';
    h += `<div class="gh"><h3>${KN.f}</h3><b data-t="f"></b></div>${bills(m)}<button type="button" class="link" data-bill>Añadir factura</button>${vals(m.fix).filter(x => x.k === 'f').length < 6 ? '<button type="button" class="btn" data-fill>Poner la lista de facturas habituales</button>' : ''}`;
    for (const k of 'da') h += `<div class="gh"><h3>${KN[k]}</h3><b data-t="${k}"></b></div>${ents(m.fix).filter(([, x]) => x.k === k).map(([i, x]) => row('fix', i, x)).join('')}<button type="button" class="link" data-new="${k}">Añadir ${{ d: 'deuda', a: 'ahorro' }[k]}</button>`;
  } else h += `<div class="gh"><h3>Cuánto quieres gastar como mucho</h3><b data-t="cat"></b></div>${ents(m.cat).map(([i, x]) => row('cat', i, x)).join('')}<button type="button" class="link" data-new="cat">Añadir categoría</button><p class="hint">Lo que te queda ya cuenta todos los fijos, estén pagados o no.</p>`;
  return h;
}
/* reparto: lo que entra menos todos los fijos (pagados o no) y los límites; si un límite se pasa, cuenta lo gastado */
const repName = t => t.end < 0 ? 'Has repartido más de lo que entra' : 'Te queda después de repartir';
const repBar = t => `<span>${repName(t)}</span><b class="${t.end < 0 ? 'warn' : ''}">${eur(t.end)}</b>`;
function split(m, t) {
  const k = x => sumBy(vals(m.fix).filter(y => y.k === x), eff), over = r2(t.in - t.all - t.lim - t.end);
  const L = [['Facturas', k('f')], ['Deudas', k('d')], ['Ahorro', k('a')], ['Límites del día a día', t.lim], ['Gastado por encima de los límites', over]].filter(x => x[1]);
  return `<div class="split"><small>${repName(t)}</small><b class="${t.end < 0 ? 'warn' : ''}">${eur(t.end)}</b><dl><div><dt>Ingresos</dt><dd>${eur(t.inc)}</dd></div><div><dt>Remanente</dt><dd>${eur(t.rem)}</dd></div>${L.map(([n, a]) => `<div><dt>${n}</dt><dd>−${eur(a)}</dd></div>`).join('')}</dl></div>`;
}
function sums(host) { const m = M(), t = totals(m), rb = host.querySelector('.rep'); if (rb) rb.innerHTML = repBar(t); const o = { always: eur(sumBy(vals(m.inc).filter(x => x.f !== 0), x => x.a)), extra: eur(sumBy(vals(m.inc).filter(x => x.f === 0), x => x.a)), ...Object.fromEntries([...'fda'].map(k => [k, eur(sumBy(vals(m.fix).filter(x => x.k === k), eff))])), cat: eur(sumBy(vals(m.cat), x => x.a)) }; for (const [g] of GR) { const L = vals(m.fix).filter(x => x.k === 'f' && grp(x) === g), p = L.filter(x => x.p && !x.h).length; o['g:' + g] = eur(sumBy(L, eff)); o['n:' + g] = L.map(x => x.n || 'Sin nombre').join(', ') || 'Sin facturas'; o['q:' + g] = !p ? '' : p === L.length ? 'Todo pagado' : `${p} de ${L.length} pagadas`; } host.querySelectorAll('[data-t]').forEach(e => e.textContent = o[e.dataset.t]); }
function prepare() {
  const pk = prevKey(K), p = S.m[pk], keep = o => Object.fromEntries(ents(o).filter(([, x]) => x.f !== 0 && (!x.u || x.u >= K)).map(([i, x]) => { const y = { ...x }; delete y.p; delete y.r; delete y.pd; delete y.h; delete y.q; return [i, y]; }));
  S.m[K] = p ? { inc: keep(p.inc), fix: keep(p.fix), cat: clone(p.cat), tx: {} } : { inc: { sueldo: { n: 'Sueldo 1', a: 0 }, 'sueldo-2': { n: 'Sueldo 2', a: 0 } }, fix: starter(), cat: { comida: { n: 'Comida', a: 0 }, transporte: { n: 'Transporte', a: 0 }, varios: { n: 'Gastos varios', a: 0 } }, tx: {} };
  delete S.m[K].cat['sin-categoria']; step = 'inc'; save(); render();
}

function vMes() {
  const m = M(), now = keyOf(new Date()), el = $('mes'); hero();
  if (!m) { const pk = prevKey(K); el.innerHTML = `<div class="empty"><b>${cap(name(K))} está sin empezar</b><br>${pk ? `Parto de los ingresos y gastos fijos de ${name(pk)} y tú corriges lo que cambie.` : 'Primero pones lo que entra, después los gastos fijos y luego apuntas lo que vayáis gastando.'}</div><button type="button" class="btn go" data-prep>Preparar ${name(K)}</button>${Object.keys(S.m).length ? '' : '<label class="btn up" style="margin-top:10px"><input type="file" data-xls accept=".xlsx"><span>Cargar mi Excel</span></label>'}`; return; }
  if (!m.ok) { el.innerHTML = `<h2>Prepara ${name(K)}</h2>${editor()}<div class="do"><button type="button" class="btn go" data-next>${{ inc: 'Siguiente: gastos fijos', fix: 'Siguiente: límites', cat: `Empezar ${name(K)}` }[step]}</button></div>`; sums(el); return; }
  const t = totals(m), [, b] = span(K), days = Math.max(1, Math.ceil((b - new Date()) / 864e5) + 1);
  el.innerHTML = `<a class="btn go" href="#gastos">Apuntar un gasto</a>
    ${split(m, t)}
    <div class="sum"><div><small>Fijos por pagar</small><b>${eur(t.due)}</b></div><div><small>Cuando los pagues, quedan</small><b class="${t.left < t.due ? 'warn' : ''}">${eur(t.left - t.due)}</b></div>${K === now ? `<div class="all"><small>Podéis gastar al día hasta el ${shortD(b)}, dejando apartados los fijos</small><b>${eur(Math.max(0, t.left - t.due) / days)}</b></div>` : ''}</div>
    ${calCard()}${heldBox()}${payments(m)}
    <h3>Cuánto queda hasta el límite</h3>${limits(m, t)}`;
}
/* pagos del mes: se pulsa Pagar y se quedan marcados con la fecha */
const payDay = x => x.pd ? ' el ' + shortD(new Date(x.pd + 'T12:00')) : '';
const paidTxt = x => (x.h ? 'Retenido' : 'Pagado') + payDay(x);
function setPaid(x, on) { if (on) { x.p = 1; x.pd = iso(new Date()); } else { delete x.p; delete x.pd; } delete x.h; }
let doneOpen = true;
function payments(m) {
  const kindOf = x => x.k === 'f' ? GN[grp(x)] : x.k === 'd' ? 'Deuda' : 'Ahorro', L = ents(m.fix).filter(([, x]) => x.n || x.a), todo = L.filter(([, x]) => !x.p && x.a).sort(([, a], [, b]) => (dueDate(a, K) || 9e15) - (dueDate(b, K) || 9e15)), noDay = todo.filter(([, x]) => !x.dd).length, done = L.filter(([, x]) => x.p && !x.h), blank = L.filter(([, x]) => !x.p && !x.a).length;
  const line = ([i, x]) => `<li class="pay ${x.p ? 'on' : ''}"><span><b>${esc(x.n || 'Sin nombre')}</b><small>${kindOf(x)}${bankOf(x) ? ', ' + esc(banks()[x.b]) : ''}</small>${!x.p && dueTxt(x) ? `<small class="${dueTxt(x).soon ? 'warn' : ''}">${dueTxt(x).t}</small>` : ''}</span><span class="im">${eur(eff(x))}</span><button type="button" data-paid="${esc(i)}" aria-pressed="${!!x.p}" aria-label="${x.p ? 'Quitar pagado de' : 'Marcar como pagado:'} ${esc(x.n)}">${x.p ? '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.500 4.500L19 7.500"/></svg>Pagado' : 'Pagar'}</button>${x.p && x.pd ? `<small class="when">Pagado${payDay(x)}</small>` : ''}</li>`;
  const part = (n, f, none) => { const A = vals(m.fix).filter(x => f(x) && eff(x)), T = todo.filter(e => f(e[1])); return A.length ? `<div class="gh"><h3>${n}</h3><b>${eur(sumBy(A, eff))}</b></div><div class="owed">${owed(A)}</div>${T.length ? `<ul>${T.map(line).join('')}</ul>` : ''}` : none; };
  return `${part('Facturas', x => x.k === 'f', '<h3>Facturas</h3><p class="hint">Pon el importe de tus facturas en Plan, Fijos, y saldrán aquí.</p>')}${part('Deudas y ahorro', x => x.k !== 'f', '')}
    ${L.some(([, x]) => !x.p) ? '<button type="button" class="link" data-hold>Marcar uno como retenido</button><br>' : ''}${noDay ? `<button type="button" class="link" data-days>Poner el día de cobro (faltan ${noDay})</button><br>` : ''}${blank ? `<button type="button" class="link" data-pay>${blank} sin importe: ponérselo en Plan</button>` : ''}
    ${done.length ? `<details class="gr done" ${doneOpen ? 'open' : ''}><summary><span>Ya pagado<small>${done.length} ${done.length === 1 ? 'pago' : 'pagos'}</small></span><b>${eur(sumBy(done, e => eff(e[1])))}</b></summary><ul>${done.map(line).join('')}</ul></details>` : ''}`;
}
/* límites: cada gasto del día a día resta del de su categoría */
function limits(m, t) {
  const L = ents(m.cat); if (!L.length) return '<p class="hint">Añade categorías en Plan, Límites.</p>';
  const all = t.lim ? `<div class="cat tot"><div><b>En total</b><span class="${t.room < 0 ? 'warn' : ''}">${t.room < 0 ? 'Pasado en ' + eur(-t.room) : 'Quedan ' + eur(t.room)}</span></div>${bar(t.lim - t.room, t.lim)}<small>${eur(t.lim - t.room)} gastados de ${eur(t.lim)}</small></div>` : '';
  return all + L.map(([i, c]) => { const s = t.by[i] || 0, o = c.a && s > c.a; return `<button type="button" class="cat" data-lim="${esc(i)}"><div><b>${esc(c.n || 'Sin nombre')}</b><span class="${o ? 'warn' : ''}">${!c.a ? 'Poner límite' : o ? 'Pasado en ' + eur(s - c.a) : 'Quedan ' + eur(c.a - s)}</span></div>${bar(s, c.a)}<small>${eur(s)} gastados${c.a ? ' de ' + eur(c.a) : ', sin límite'}</small></button>`; }).join('');
}
const bar = (s, a) => `<span class="lvl ${a && s > a ? 'over' : ''}"><u style="width:${a ? Math.max(0, Math.min(100, s / a * 100)) : 0}%"></u></span>`;
function room() { const el = $('q-room'), m = M(); if (!el) return; const c = m.cat[pickCat]; if (!c) { el.innerHTML = '<small>Elige una categoría y verás lo que te queda.</small>'; return; }
  const s = totals(m).by[pickCat] || 0, a = num($('q-a').value), q = r2(c.a - s), z = r2(q - a);
  el.innerHTML = !c.a ? `<b>${esc(c.n)} no tiene límite</b><small>Llevas ${eur(s)} este mes.</small>` : `<b class="${z < 0 ? 'warn' : ''}">${a ? z < 0 ? `Con este gasto te pasas en ${eur(-z)}` : `Después te quedarán ${eur(z)}` : q < 0 ? `Pasado en ${eur(-q)}` : `Te quedan ${eur(q)}`}</b>${bar(s + a, c.a)}<small>${esc(c.n)}: ${eur(s)} gastados de ${eur(c.a)}</small>`; }
/* retenidos: tx.h = 1 mientras el banco no lo cobra. Ya restan como cualquier gasto; se ven los de todos los meses */
const NC = 'sin-categoria', txN = (x, m) => x.n || (x.h ? 'Sin identificar' : m.cat[x.c]?.n || 'Sin categoría'), heldTag = x => x.h ? `Retenido${bankOf(x) ? ' en ' + esc(banks()[x.b]) : ''}` : '';
/* un fijo retenido lleva p y h: el dinero ya no está, pero aún no se ha cobrado del todo */
const holds = () => Object.keys(S.m).flatMap(k => { const m = S.m[k]; return [...ents(m.tx).filter(([, x]) => x.h).map(([i, x]) => ({ k, i, g: 'tx', a: x.a, d: x.d, b: bankOf(x), n: txN(x, m), s: '' })), ...ents(m.fix).filter(([, x]) => x.h && x.p).map(([i, x]) => ({ k, i, g: 'fix', a: eff(x), d: x.pd || iso(span(k)[0]), b: bankOf(x), n: x.n || 'Sin nombre', s: { f: 'Factura', d: 'Deuda', a: 'Ahorro' }[x.k] + ', ' }))]; });
/* fijos sin pagar, primero los que más se parecen al importe */
const fixOpts = (m, a, none) => `<option value="">${none}</option>${ents(m.fix).filter(([, x]) => !x.p && x.n).sort(([, p], [, q]) => !p.a - !q.a || (a ? Math.abs(p.a - a) - Math.abs(q.a - a) : 0)).map(([i, x]) => `<option value="${esc(i)}">${esc(x.n)}${x.a ? ', ' + eur(x.a) : ''}</option>`).join('')}`;
function holdFix(k, id, a, b, d, h) { const x = S.m[k].fix[id]; x.p = 1; x.pd = d; delete x.r; if (a && !x.a) x.a = a; else if (a && a !== x.a) x.r = a; if (b) x.b = b; if (h) x.h = 1; else delete x.h; }
function newHold() {
  const m = M(); ask(`<h2>¿Qué te han retenido?</h2><div class="grid"><label class="w2">Factura o gasto fijo<select id="q-fx">${fixOpts(m, 0, 'Elige uno')}</select></label><label>Importe<input id="q-a" inputmode="decimal" placeholder="0,00" autocomplete="off"></label><label>Banco<select id="q-b">${bankOpts('')}</select></label></div><p class="hint">Se resta ya de lo que te queda.</p>`,
    () => { const i = $('dform').querySelector('#q-fx').value, a = num($('dform').querySelector('#q-a').value); if (!i || !a) { note(i ? 'Pon un importe.' : 'Elige qué pago es.'); return false; } const b = $('dform').querySelector('#q-b').value; change(m.fix[i].n + ': retenido', () => holdFix(K, i, a, b, iso(new Date()), 1)); });
}
function editHold(k, id) {
  const x = S.m[k].fix[id];
  ask(`<h2>${esc(x.n || 'Pago retenido')}</h2><p>Pon el importe que te han cobrado al final.</p><div class="grid"><label class="w2 big">Importe<input id="e-a" inputmode="decimal" value="${val(eff(x))}"></label><label>Banco<select id="e-b">${bankOpts(bankOf(x))}</select></label><label>Fecha<input id="e-d" type="date" value="${x.pd || iso(new Date())}"></label><label class="chk w2"><input type="checkbox" id="e-h"><span>Sigue retenido</span></label></div>`,
    () => { const a = num($('e-a').value), h = $('e-h').checked, b = $('e-b').value, d = $('e-d').value || iso(new Date()); if (!a) { note('Pon un importe.'); return false; } change(h ? 'Guardado: sigue retenido' : (x.n || 'Pago') + ': pagado', () => { const y = S.m[k].fix[id]; delete y.b; holdFix(k, id, a, b, d, h); }); },
    ['Me lo han devuelto: vuelve a estar por pagar', () => change('Vuelve a estar por pagar', () => { const y = S.m[k].fix[id]; setPaid(y, false); delete y.r; })]);
}
function heldBox() {
  const H = holds(); if (!H.length) return '';
  const T = day0(), ago = x => { const n = Math.round((day0() - new Date(x.d + 'T00:00')) / 864e5); return `${shortD(new Date(x.d + 'T12:00'))}${n > 0 ? n === 1 ? ', hace 1 día' : `, hace ${n} días` : ''}`; }, old = x => (T - new Date(x.d + 'T00:00')) / 864e5 >= 15;
  return `<div class="gh"><h3>Retenido por el banco</h3><b>${eur(sumBy(H, h => h.a))}</b></div><p class="hint">Ya está restado de lo que te queda.</p>${[...ents(banks()), ['', 'Sin banco']].map(([b, n]) => { const L = H.filter(h => h.b === b).sort((p, q) => p.d.localeCompare(q.d)); return L.length ? `<div class="day"><span>${esc(n)}</span><span>${eur(sumBy(L, h => h.a))}</span></div><ul>${L.map(h => `<li class="pay"><span><b>${esc(h.n)}</b><small class="${old(h) ? 'warn' : ''}">${h.s}${ago(h)}</small></span><span class="im">${eur(h.a)}</span><button type="button" data-held="${esc(h.i)}" data-k="${h.k}" data-g="${h.g}" aria-label="Revisar ${esc(h.n)}, ${eur(h.a)}">Revisar</button></li>`).join('')}</ul>` : ''; }).join('')}`;
}
function vGastos() { vDia(); vLista(); }
function vDia() {
  const m = M(), el = $('dia'), now = keyOf(new Date()), [a, b] = span(K); if (!m) { el.innerHTML = `<div class="empty"><b>${cap(name(K))} está sin empezar</b></div><button type="button" class="btn go" data-prep>Preparar ${name(K)}</button>`; return; }
  const t = totals(m), cats = ents(m.cat); if (!m.cat[pickCat]) pickCat = '';
  el.innerHTML = `<div class="seg"><button type="button" data-kind="g" aria-pressed="${kind === 'g'}">Gasto</button><button type="button" data-kind="i" aria-pressed="${kind === 'i'}">Ingreso extra</button></div>
    <form id="add"><label class="big" style="margin-top:16px">Importe<input id="q-a" inputmode="decimal" placeholder="0,00" autocomplete="off"></label>
    ${kind === 'g' ? `<div class="chips" role="group" aria-label="Categoría">${cats.map(([i, c]) => `<button type="button" data-cat="${esc(i)}" aria-pressed="${i === pickCat}">${esc(c.n || 'Sin nombre')}</button>`).join('')}</div><div id="q-room" aria-live="polite"></div>` : ''}
    <div class="grid" style="margin-top:14px;${kind === 'i' ? 'grid-template-columns:1fr' : ''}"><label>${kind === 'g' ? 'Dónde o en qué' : 'De dónde viene'}<input id="q-n" autocomplete="off"></label>${kind === 'g' ? `<label>Fecha<input id="q-d" type="date" value="${K === now ? iso(new Date()) : iso(K < now ? b : a)}"></label>` : ''}</div>
    ${kind === 'g' ? `<label class="chk" style="margin-top:8px"><input type="checkbox" id="q-h"><span>El banco lo tiene retenido<small>Si no sabes qué es, deja vacío lo demás.</small></span></label><div class="grid" id="q-bl" hidden><label class="w2">Qué es<select id="q-fx">${fixOpts(m, 0, 'Gasto del día a día, o no lo sé')}</select></label><label class="w2">Banco<select id="q-b">${bankOpts('')}</select></label></div>` : ''}
    <div class="do"><button class="btn go">${kind === 'g' ? 'Apuntar gasto' : 'Sumar ingreso'}</button></div></form>${heldBox()}
    <h3 style="margin-top:0">Cuánto queda hasta el límite</h3>${limits(m, t)}`; room();
}
function vLista() {
  const m = M(), el = $('gastos'); if (!m) { el.innerHTML = ''; return; }
  const t = totals(m), ids = Object.keys(t.by).sort((a, b) => t.by[b] - t.by[a]); if (!(filter in t.by)) filter = '';
  if (!$('g-q')) el.innerHTML = '<h3>Gastos apuntados</h3><input id="g-q" type="search" placeholder="Busca: mercadona, farmacia…" aria-label="Buscar gasto"><div class="chips line" id="g-c"></div><div id="g-l"></div>';
  if ($('g-q').value !== query) $('g-q').value = query; const cn = c => m.cat[c]?.n || 'Sin categoría';
  $('g-c').innerHTML = `<button type="button" data-fil="" aria-pressed="${!filter}">Todos</button>` + ids.map(i => `<button type="button" data-fil="${esc(i)}" aria-pressed="${filter === i}">${esc(cn(i))}</button>`).join('');
  const q = flat(query), L = ents(m.tx).filter(([, x]) => (!filter || x.c === filter) && (!q || flat(txN(x, m) + ' ' + cn(x.c) + ' ' + heldTag(x)).includes(q))).sort(([, a], [, b]) => b.d.localeCompare(a.d) || b.t - a.t);
  let h = `<div class="day" style="color:var(--ink)"><span>${L.length} ${L.length === 1 ? 'gasto' : 'gastos'}</span><span>${eur(sumBy(L, e => e[1].a))}</span></div>`, d = '';
  for (const [i, x] of L) { if (x.d !== d) { d = x.d; const D = new Date(d + 'T12:00'); h += `<div class="day"><span>${cap(D.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }))}</span><span>${eur(sumBy(L.filter(e => e[1].d === d), e => e[1].a))}</span></div>`; } h += `<div class="txr"><button type="button" class="tx" data-tx="${esc(i)}"><span><b>${esc(txN(x, m))}</b>${x.n || x.h ? `<small>${esc(cn(x.c))}${x.h ? ', ' + heldTag(x).replace('R', 'r') : ''}</small>` : ''}</span><span>${eur(x.a)}</span></button><button type="button" class="ic" data-txdel="${esc(i)}" aria-label="Eliminar ${esc(txN(x, m))}, ${eur(x.a)}">×</button></div>`; }
  $('g-l').innerHTML = L.length ? h : `<div class="empty">${query || filter ? 'No hay gastos con esa búsqueda.' : 'Todavía no hay ninguno.'}</div>`;
}
function vPlan() { const el = $('plan'); if (!M()) { el.innerHTML = `<div class="empty"><b>${cap(name(K))} está sin empezar</b></div><button type="button" class="btn go" data-prep>Preparar ${name(K)}</button>`; return; } el.innerHTML = editor() + `<div class="do"><button type="button" class="link warn" data-delm>Borrar ${name(K, 1)}</button></div>`; sums(el); }
/* vista general: todos los apartados del mes en una pantalla */
function vGeneral() {
  const m = M(), el = $('general'), start = `<a class="btn go" href="#mes">Preparar ${name(K)}</a>`;
  if (!m) { el.innerHTML = `<div class="empty"><b>${cap(name(K))} está sin empezar</b></div>${start}`; return; }
  const t = totals(m), li = (n, s, a, c = '') => `<li class="ln ${c}"><span>${esc(n)}${s ? `<small>${s}</small>` : ''}</span><b>${eur(a)}</b></li>`;
  const head = (n, a, go) => `<div class="gh"><h3>${n}</h3><b>${a}</b></div><button type="button" class="link ed" data-go="${go}">${go === 'gastos' ? 'Ver todos' : 'Cambiar'}</button>`;
  const inc = vals(m.inc).filter(x => x.a), fix = vals(m.fix).filter(x => eff(x)), tot = L => eur(sumBy(L, eff));
  const box = (g, n, L) => { if (!L.length) return ''; const p = L.filter(x => x.p && !x.h).length; return `<details class="gr" data-gr="${g}" ${opened.has(g) ? 'open' : ''}><summary><span>${n}<small class="${p === L.length ? 'ok' : ''}">${p === L.length ? 'Todo pagado' : p ? `${p} de ${L.length} pagadas` : 'Sin pagar'}</small></span><b>${tot(L)}</b></summary><ul>${dueFirst(L).map(x => li(x.n || 'Sin nombre', x.p ? paidTxt(x) : dueTxt(x)?.t || 'Por pagar', eff(x), x.p && !x.h ? 'on' : '')).join('')}</ul></details>`; };
  const F = fix.filter(x => x.k === 'f'), D = fix.filter(x => x.k === 'd'), A = fix.filter(x => x.k === 'a'), tx = ents(m.tx).sort(([, a], [, b]) => b.d.localeCompare(a.d) || b.t - a.t);
  const none = s => `<p class="hint">${s}</p>`;
  el.innerHTML = `${m.ok ? '' : start}<div class="sum four"><div><small>Tienes ahora</small><b class="${t.left < 0 ? 'warn' : ''}">${eur(t.left)}</b></div><div><small>Pagado</small><b>${eur(t.fix)}</b></div><div><small>Por pagar</small><b>${eur(t.due)}</b></div><div><small>Gastado día a día</small><b>${eur(t.sp)}</b></div></div>
    ${calCard()}<div class="cols"><div>${split(m, t)}
      ${posSum(m) ? posBox(m, t) + '<button type="button" class="link ed" data-go="posibles">Cambiar posibles ingresos</button>' : ''}
      ${byBank(m)}
      ${head('Ingresos', eur(t.in), 'inc')}${`<ul>${li('Remanente', 'Del mes anterior', m.r || 0)}${inc.map(x => li(x.n || 'Sin nombre', x.f === 0 ? 'Solo este mes' : '', x.a)).join('')}</ul>`}
      ${head('Facturas', tot(F), 'fix')}${GR.map(([g, n]) => box(g, n, F.filter(x => grp(x) === g))).join('') || none('Sin importes todavía.')}
      ${head('Deudas y ahorro', tot([...D, ...A]), 'fix')}${box('d', 'Deudas', D) + box('a', 'Ahorro', A) || none('Sin deudas ni ahorro.')}</div>
    <div>${heldBox()}${head('Límites del día a día', eur(t.lim), 'cat')}${limits(m, t)}
      ${head('Últimos gastos', eur(t.sp), 'gastos')}${tx.slice(0, 6).map(([i, x]) => `<button type="button" class="tx" data-tx="${esc(i)}"><span><b>${esc(txN(x, m))}</b><small>${esc(m.cat[x.c]?.n || 'Sin categoría')}, ${shortD(new Date(x.d + 'T12:00'))}</small></span><span>${eur(x.a)}</span></button>`).join('') || none('Todavía no hay ninguno.')}</div></div>`;
}
/* posibles ingresos: m.pos = { id: { n, a } }. No entran en ningún total hasta que se marcan como recibidos: entonces pasan a m.inc con q:1 */
const posSum = m => sumBy(vals(m?.pos), x => x.a), gotL = m => ents(m?.inc).filter(([, x]) => x.q && x.f === 0);
function posBox(m, t) { const p = posSum(m), z = r2(t.end + p); return `<div class="maybe"><small>Posibles ingresos, sin contar</small><b>${eur(p)}</b><dl>${gotL(m).length ? `<div><dt>Recibido, ya sumado a tus ingresos</dt><dd>${eur(sumBy(gotL(m), ([, x]) => x.a))}</dd></div>` : ''}<div><dt>Te queda sin contarlos</dt><dd class="${t.end < 0 ? 'warn' : ''}">${eur(t.end)}</dd></div><div><dt>Si llegan todos</dt><dd class="${z < 0 ? 'warn' : ''}">${eur(z)}</dd></div></dl></div>`; }
function vPosibles() {
  const m = M(), el = $('posibles'); if (!m) { el.innerHTML = `<div class="empty"><b>${cap(name(K))} está sin empezar</b></div><a class="btn go" href="#mes">Preparar ${name(K)}</a>`; return; }
  const ln = (g, [i, x]) => { const l = esc(x.n || 'posible ingreso'), on = g === 'inc'; return `<div class="pos"><div class="row ${on ? 'paid' : ''}" data-g="${g}" data-id="${esc(i)}"><input data-f="n" value="${esc(x.n)}" placeholder="De dónde vendría" aria-label="De dónde vendría" autocomplete="off"><input class="am" data-f="a" value="${val(x.a)}" placeholder="0,00" inputmode="decimal" aria-label="Importe de ${l}" autocomplete="off"><button type="button" class="ic" data-posdel="${esc(i)}" aria-label="Quitar ${l}">×</button></div><label class="chk"><input type="checkbox" data-got="${esc(i)}" ${on ? 'checked' : ''} aria-label="Recibido: ${l}"><span>${on ? 'Recibido' : 'Marcar como recibido'}</span></label></div>`; };
  const L = ents(m.pos), R = gotL(m);
  el.innerHTML = `<p class="hint">Dinero que quizá llegue este mes. Al marcarlo como recibido, se suma a lo que tienes.</p><div id="pos-t">${posBox(m, totals(m))}</div>
    ${L.length ? '<h3>Lo que puede llegar</h3>' : ''}${L.map(x => ln('pos', x)).join('')}
    <button type="button" class="btn" data-new="pos" style="margin-top:14px">Añadir posible ingreso</button>
    ${R.length ? '<h3>Ya recibidos</h3>' : ''}${R.map(x => ln('inc', x)).join('')}`;
}
/* marcar o desmarcar un posible ingreso como recibido: cambia de sitio con el mismo id */
function setGot(id, on) {
  const m = M(), x = m[on ? 'pos' : 'inc']?.[id]; if (!x) return render(); if (on && !x.a) { render(); return note('Pon primero el importe.'); }
  change(on ? eur(x.a) + ' sumados a lo que tienes' : eur(x.a) + ' vuelven a posibles', () => { const m = M(); if (on) { m.inc[id] = { n: x.n.trim() || 'Ingreso extra', a: x.a, f: 0, q: 1 }; delete m.pos[id]; } else { (m.pos ||= {})[id] = { n: x.n, a: x.a }; delete m.inc[id]; } });
}
function vAnio() {
  const y = K.slice(0, 4), ks = Object.keys(S.m).filter(k => k.startsWith(y)).sort(), el = $('anio');
  $('ymon').innerHTML = arrows(y, 'data-y');
  if (!ks.length) { el.innerHTML = `<div class="empty"><b>Sin meses en ${y}</b></div>`; return; }
  const R = ks.map(k => ({ k, ...totals(S.m[k]) })), out = x => r2(x.fix + x.sp), I = sumBy(R, x => x.in - x.rem), O = sumBy(R, out), by = {}, bg = {};
  for (const k of ks) { const m = S.m[k], add = (n, a) => { if (a) { const i = n.trim().toLowerCase(); (by[i] ||= [n.trim(), 0])[1] += a; } }; vals(m.fix).filter(x => x.p).forEach(x => { add(x.n, eff(x)); if (x.k === 'f') bg[grp(x)] = (bg[grp(x)] || 0) + eff(x); }); vals(m.tx).forEach(x => add(m.cat[x.c]?.n || 'Sin categoría', x.a)); }
  const top = vals(by).sort((a, b) => b[1] - a[1]).slice(0, 10), max = top[0]?.[1] || 1;
  el.innerHTML = `<div class="sum four"><div><small>Ha entrado</small><b>${eur(I)}</b></div><div><small>Ha salido</small><b>${eur(O)}</b></div><div><small>Diferencia</small><b class="${I < O ? 'warn' : ''}">${eur(I - O)}</b></div><div><small>Ahorrado</small><b>${eur(sumBy(R, x => x.a))}</b></div></div>
   <h3>Mes a mes</h3><p class="lg"><span><i style="background:var(--s1)"></i>Entra</span><span><i style="background:var(--s2)"></i>Sale</span></p><svg id="chart" role="img" aria-label="Lo que entra y lo que sale cada mes. Los datos están en la tabla."></svg>
   <div class="scroll"><table><tr><th>Mes</th><th>Entra</th><th>Sale</th><th>Queda</th></tr>${R.map(x => `<tr><td>${cap(name(x.k))}</td><td>${eur(x.in)}</td><td>${eur(out(x))}</td><td class="${x.left < 0 ? 'warn' : ''}">${eur(x.left)}</td></tr>`).join('')}</table></div>
   <p class="hint">«Sale» cuenta los gastos y los fijos marcados como pagados. «Entra» incluye el remanente del mes anterior.</p>
   <h3>Facturas por grupo</h3>${ents(bg).sort((a, b) => b[1] - a[1]).map(([g, a], i, L) => `<div class="cat"><div><b>${GN[g]}</b><span>${eur(a)}</span></div><span class="lvl"><u style="width:${a / L[0][1] * 100}%"></u></span></div>`).join('') || '<p class="hint">Sin facturas pagadas este año.</p>'}
   <h3>En qué se va más</h3>${top.map(([n, a]) => `<div class="cat"><div><b>${esc(n)}</b><span>${eur(a)}</span></div><span class="lvl"><u style="width:${a / max * 100}%"></u></span></div>`).join('')}`;
  const c = $('chart'), W = c.clientWidth || 340, H = 210, hi = Math.max(1, ...R.map(x => Math.max(x.in, out(x)))), stp = [250, 500, 1000, 2000, 5000, 10000, 50000].find(s => hi / s <= 4) || hi, topv = Math.ceil(hi / stp) * stp, Y = v => H - 24 - Math.max(0, v) / topv * (H - 40), L = 44, sw = (W - L) / R.length, bw = Math.min(16, sw / 2 - 3);
  let s = ''; for (let v = 0; v <= topv; v += stp) s += `<path d="M${L} ${Y(v)}H${W}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v.toLocaleString('es-ES')}</text>`;
  const bar = (x, v, col) => { const h = Y(0) - Y(v), r = Math.min(4, h); return h > 0 ? `<path fill="${col}" d="M${x} ${Y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>` : ''; };
  R.forEach((x, i) => { const cx = L + sw * (i + .5); s += `<g><title>${cap(name(x.k))}: entra ${eur(x.in)}, sale ${eur(out(x))}</title>${bar(cx - bw - 1, x.in, 'var(--s1)')}${bar(cx + 1, out(x), 'var(--s2)')}<text x="${cx}" y="${H - 6}" text-anchor="middle">${cap(name(x.k).slice(0, sw < 30 ? 1 : 3))}</text></g>`; });
  c.setAttribute('viewBox', `0 0 ${W} ${H}`); c.innerHTML = s;
}
const arrows = (t, a) => `<button type="button" ${a}="-1" aria-label="Anterior"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><b>${t}</b><button type="button" ${a}="1" aria-label="Siguiente"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>`;
function setHint() { const [a, b] = span(K); $('s-dh').textContent = `${cap(name(K))} va del ${shortD(a)} al ${shortD(b)}.`; }
function vAjustes() { avState(); if (document.activeElement !== $('s-d')) $('s-d').value = S.set.d; setHint(); $('gh-off').hidden = !!gh; $('gh-on').hidden = !gh; if (gh) $('gh-n').textContent = gh.repo; }
function render() {
  document.querySelectorAll('[data-mon]').forEach(e => e.innerHTML = arrows(cap(name(K, 1)), 'data-m'));
  ({ mes: vMes, general: vGeneral, gastos: vGastos, plan: vPlan, posibles: vPosibles, anio: vAnio, ajustes: vAjustes })[view]();
}
function route() { const v = location.hash.slice(1), all = ['mes', 'general', 'gastos', 'plan', 'posibles', 'anio', 'ajustes']; view = all.includes(v) ? v : 'mes'; all.forEach((x, i) => { $('v-' + x).hidden = x !== view; const a = document.querySelector(`nav a[href="#${x}"]`); x === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); if (x === view) a.parentNode.style.setProperty('--i', i); }); $('main').scrollTo(0, 0); render(); }

/* ventanas */
let onSave; function ask(html, fn, del) { $('dform').innerHTML = html + `<div class="foot"><button type="button" class="btn" data-close>Cancelar</button><button class="btn go" value="ok">Guardar</button>${del ? `<button type="button" class="link warn" data-del>${del[0]}</button>` : ''}</div>`; onSave = fn; $('dform').querySelector('[data-del]')?.addEventListener('click', () => { $('dlg').close(); del[1](); }); $('dlg').showModal(); }
$('dform').onsubmit = e => { e.preventDefault(); if (onSave() !== false) $('dlg').close(); };
function editTx(id, k = K, rev) {
  const m = S.m[k], x = m.tx[id], opts = ents(m.cat); if (!m.cat[x.c]) opts.push([x.c, { n: 'Sin categoría' }]);
  ask(`<h2>${rev ? '¿Qué ha pasado con este pago?' : 'Cambiar gasto'}</h2>${rev ? '<p>Pon el importe que te han cobrado al final y, si ya lo sabes, el comercio.</p>' : ''}<div class="grid"><label class="w2 big">Importe<input id="e-a" inputmode="decimal" value="${val(x.a)}"></label><label class="w2">Qué es<select id="e-fx">${fixOpts(m, x.a, 'Gasto del día a día')}</select></label><label class="w2 dd">Categoría<select id="e-c">${opts.map(([i, c]) => `<option value="${esc(i)}" ${i === x.c ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</select></label><label class="dd">Dónde o en qué<input id="e-n" value="${esc(x.n)}" autocomplete="off"></label><label>Fecha<input id="e-d" type="date" value="${x.d}"></label><label class="w2">Banco<select id="e-b">${bankOpts(bankOf(x))}</select></label><label class="chk w2"><input type="checkbox" id="e-h" ${x.h && !rev ? 'checked' : ''}><span>${rev ? 'Sigue retenido' : 'El banco lo tiene retenido'}</span></label></div>`,
    () => { const a = num($('e-a').value); if (!a) { note('Pon un importe.'); return false; } const fx = $('e-fx')?.value; if (fx) { const h = $('e-h').checked, b = $('e-b').value, d = $('e-d').value || x.d; return void change(m.fix[fx].n + (h ? ': retenido' : ': pagado'), () => { holdFix(k, fx, a, b, d, h); delete S.m[k].tx[id]; }); } Object.assign(x, { a, c: $('e-c').value, n: $('e-n').value.trim(), d: $('e-d').value || x.d }); if ($('e-b').value) x.b = $('e-b').value; else delete x.b; const was = x.h; if ($('e-h').checked) x.h = 1; else delete x.h; save(); render(); if (was && !x.h) note('Cobrado: ya no está retenido'); }, rev ? ['Me lo han devuelto: quitarlo', () => change('Pago quitado', () => delete S.m[k].tx[id])] : ['Eliminar gasto', () => change('Gasto eliminado', () => delete S.m[k].tx[id])]);
}
/* borrar una categoría con gastos: primero se elige qué pasa con ellos */
function delCat(id) {
  const m = M(), c = m.cat[id], L = vals(m.tx).filter(x => x.c === id), one = L.length === 1;
  ask(`<h2>Borrar ${esc(c.n || 'categoría sin nombre')}</h2><p>Tiene ${one ? '1 gasto apuntado' : L.length + ' gastos apuntados'}, ${eur(sumBy(L, x => x.a))} en total.</p><div class="grid"><label class="w2">Qué hago con ${one ? 'ese gasto' : 'esos gastos'}<select id="e-to"><option value="">Elige una opción</option><option value="!">${one ? 'Eliminarlo' : 'Eliminarlos'} también</option>${ents(m.cat).filter(([i, y]) => i !== id && y.n).map(([i, y]) => `<option value="${esc(i)}">Pasar a ${esc(y.n)}</option>`).join('')}</select></label></div><p class="hint">Si ahora lo llevas como factura o gasto fijo, elimínalo${one ? '' : 's'} para no contarlo dos veces.</p>`,
    () => { const to = $('e-to').value; if (!to) { note('Elige qué hacer con los gastos.'); return false; } change((c.n || 'Categoría') + ': borrada', () => { const m = M(); for (const [i, x] of ents(m.tx)) if (x.c === id) { if (to === '!') delete m.tx[i]; else x.c = to; } delete m.cat[id]; }); });
  $('dform').querySelector('.go').textContent = 'Borrar';
}
function editLine(g, id) {
  const m = M(), x = m[g][id], used = g === 'cat' && vals(m.tx).some(t => t.c === id), rep = g !== 'cat';
  let ms = ''; for (let i = 0; i < 37; i++) { const k = shift(K, i); ms += `<option value="${k}" ${x.u === k ? 'selected' : ''}>${cap(name(k, 1))}</option>`; }
  ask(`<h2>${esc(x.n || 'Sin nombre')}</h2><div class="grid">${g === 'fix' ? `<label>Previsto<input id="e-a" inputmode="decimal" value="${val(x.a)}"></label><label>Pagado de verdad<input id="e-r" inputmode="decimal" value="${val(x.r)}" placeholder="Igual"></label><label class="w2">Tipo<select id="e-k">${ents(KN).map(([k, n]) => `<option value="${k}" ${x.k === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="w2">Grupo, si es factura<select id="e-g">${GR.map(([k, n]) => `<option value="${k}" ${grp(x) === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : `<label class="w2">${g === 'cat' ? 'Límite del mes' : 'Importe'}<input id="e-a" inputmode="decimal" value="${val(x.a)}"></label>`}
    ${g === 'inc' ? '' : `<label class="${g === 'cat' ? 'w2' : ''}">Banco<select id="e-b">${bankOpts(bankOf(x))}</select></label>${g === 'fix' ? `<label>Día en que se cobra<input id="e-dd" inputmode="numeric" value="${+x.dd || ''}" placeholder="1 a 31" autocomplete="off"></label>` : ''}`}${rep ? `<label class="chk w2"><input type="checkbox" id="e-f" ${x.f !== 0 ? 'checked' : ''}><span>Se repite todos los meses</span></label>` : ''}${g === 'fix' ? `<label class="w2">Último mes que se paga<select id="e-u"><option value="">Sin fecha final</option>${ms}</select></label>` : ''}</div>${used ? '<p class="hint">Tiene gastos apuntados. Si la borras, eliges qué hacer con ellos.</p>' : ''}`,
    () => { x.a = num($('e-a').value); if (g !== 'inc' && $('e-b').value !== bankOf(x)) setAll(g, id, 'b', $('e-b').value); if (g === 'fix' && dayOf($('e-dd').value) !== (x.dd || 0)) setAll(g, id, 'dd', dayOf($('e-dd').value)); if (rep) { if ($('e-f').checked) delete x.f; else x.f = 0; } if (g === 'fix') { const r = num($('e-r').value); if (r) { x.r = r; if (!x.p) setPaid(x, true); } else delete x.r; x.k = $('e-k').value; const og = grp(x); if (x.k === 'f' && $('e-g').value !== og) x.g = $('e-g').value; if (x.k === 'f') opened.add(grp(x)); const u = $('e-u').value; if (u) x.u = u; else delete x.u; } save(); render(); if (view === 'plan') hero(); },
    used ? ['Borrar categoría', () => delCat(id)] : ['Borrar', () => change('Borrado', () => delete M()[g][id])]);
}

/* eventos */
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, m = M();
  if (d.m) { K = shift(K, +d.m); render(); } else if (d.y) { K = shift(K, 12 * d.y); render(); }
  else if ('prep' in d) prepare();
  else if (d.step) { step = d.step; render(); }
  else if ('next' in d) { if (step === 'cat') { m.ok = 1; for (const g of ['inc', 'fix', 'cat']) for (const [i, x] of ents(m[g])) if (!x.n.trim() || (g === 'inc' && !x.a)) delete m[g][i]; step = 'inc'; save(); note(`${cap(name(K))} en marcha`); } else step = step === 'inc' ? 'fix' : 'cat'; render(); $('main').scrollTo({ top: view === 'mes' && innerWidth < 900 && !m.ok ? $('mes').offsetTop : 0 }); }
  else if (d.new) { const g = 'fda'.includes(d.new) ? 'fix' : d.new === 'extra' ? 'inc' : d.new, id = uid(); m[g] ||= {}; m[g][id] = { n: '', a: 0, ...(g === 'fix' ? { k: d.new, ...(d.in ? { g: d.in } : {}) } : d.new === 'extra' ? { f: 0 } : {}) }; save(); render(); document.querySelector(`#v-${view} [data-id="${id}"] [data-f=n]`)?.focus(); }
  else if ('bill' in d) newBill(); else if ('fill' in d) change('Lista añadida', () => Object.assign(m.fix, starter(m.fix)));
  else if ('pay' in d) { step = 'fix'; if (view === 'plan') render(); else location.hash = '#plan'; }
  else if (d.go) { if (d.go === 'gastos' || d.go === 'posibles') location.hash = '#' + d.go; else { step = d.go; location.hash = '#plan'; } }
  else if (d.posdel) { const g = m.pos?.[d.posdel] ? 'pos' : 'inc'; change(g === 'pos' ? 'Posible ingreso quitado' : 'Ingreso quitado', () => delete M()[g][d.posdel]); }
  else if ('cal' in d) calOpen(calNew()); else if ('days' in d) setDays(); else if ('banks' in d) editBanks(); else if ('asg' in d) assign();
  else if (d.lim) editLine('cat', d.lim);
  else if (d.paid) { const x = m.fix[d.paid], on = !x.p, n = x.n || 'Pago'; change(on ? n + ': pagado' : n + ': vuelve a estar por pagar', () => setPaid(m.fix[d.paid], on)); } else if ('more' in d) { const r = b.closest('.row').dataset; editLine(r.g, r.id); }
  else if (d.rem) { m.r = +d.rem; save(); render(); }
  else if (d.kind) { kind = d.kind; render(); }
  else if (d.cat) { pickCat = d.cat; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); room(); }
  else if ('fil' in d) { filter = d.fil; vLista(); }
  else if (d.txdel) { const x = m.tx[d.txdel]; change(`${txN(x, m)}, ${eur(x.a)}: eliminado`, () => delete M().tx[d.txdel]); }
  else if (d.tx) editTx(d.tx); else if (d.held) d.g === 'fix' ? editHold(d.k, d.held) : editTx(d.held, d.k, 1); else if ('hold' in d) newHold();
  else if ('delm' in d) change(`${cap(name(K, 1))} borrado`, () => delete S.m[K]);
  else if ('close' in d) $('dlg').close();
});
document.addEventListener('input', e => {
  const el = e.target, r = el.closest('.row'), m = M();
  if (r && el.dataset.f) { const x = m[r.dataset.g][r.dataset.id]; if (el.dataset.f === 'n') { if (x.k === 'f' && !x.g) x.g = grp(x); x.n = el.value; } else if (x.p && x.r) x.r = num(el.value); else x.a = num(el.value); }
  else if (el.id === 'rem') m.r = num(el.value); else if (el.id === 'g-q') { query = el.value; vLista(); return; } else if (el.id === 'q-a') { room(); return; } else return;
  save(); if (view === 'posibles') { $('pos-t').innerHTML = posBox(m, totals(m)); return; } hero(); sums($(view === 'mes' ? 'mes' : 'plan'));
});
document.addEventListener('change', e => {
  const el = e.target, r = el.closest('.row');
  if (el.id === 'q-h') $('q-bl').hidden = !el.checked;
  else if (el.id === 'q-fx') { const x = M().fix[el.value], f = el.form; if (x) { const a = f.querySelector('#q-a'); if (!num(a.value)) a.value = val(x.a); if (bankOf(x)) f.querySelector('#q-b').value = x.b; if (f.id === 'add') room(); } }
  else if (el.id === 'e-fx') $('dform').querySelectorAll('.dd').forEach(e => e.hidden = !!el.value);
  else if (r && 'p' in el.dataset) { const x = M()[r.dataset.g][r.dataset.id]; setPaid(x, el.checked); r.classList.toggle('paid', el.checked); r.querySelector('.am').value = val(eff(x)); save(); hero(); sums($(view === 'mes' ? 'mes' : 'plan')); }
  else if (el.dataset.got) setGot(el.dataset.got, el.checked);
  else if ('xls' in el.dataset && el.files[0]) { const f = el.files[0]; el.value = ''; openXls(f); }
  else if (el.id === 's-d') { const n = Math.round(num(el.value)); S.set.d = Math.min(28, Math.max(1, n || 1)); K = keyOf(new Date()); el.value = S.set.d; save(); setHint(); }
});
document.addEventListener('toggle', e => { if (e.target.classList?.contains('done')) doneOpen = e.target.open; const g = e.target.dataset?.gr; if (g) opened[e.target.open ? 'add' : 'delete'](g); }, true);
document.addEventListener('submit', e => {
  if (e.target.id !== 'add') return; e.preventDefault(); const m = M(), a = num($('q-a').value), n = $('q-n').value.trim(); if (!a) { note('Pon un importe.'); $('q-a').focus(); return; }
  if (kind === 'i') return change(`${eur(a)} sumados`, () => { m.inc[uid()] = { n: n || 'Ingreso extra', a, f: 0 }; kind = 'g'; });
  const h = $('q-h').checked, bk = $('q-b').value, fx = h && $('q-fx').value; if (fx) return change(m.fix[fx].n + ': retenido', () => { holdFix(K, fx, a, bk, $('q-d').value || iso(new Date()), 1); pickCat = ''; }); if (!pickCat && !h) return note('Elige una categoría.');
  const d = $('q-d').value || iso(new Date()), c = pickCat || NC; change(h ? `${eur(a)} apuntados como retenidos` : `${eur(a)} en ${m.cat[c].n}`, () => { m.tx[uid()] = { d, a, c, n, t: Date.now(), ...(h ? { h: 1, ...(bk ? { b: bk } : {}) } : {}) }; pickCat = ''; });
});

/* Excel: plantilla de presupuesto con una hoja por mes */
async function unzip(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf); let p = buf.byteLength - 22; while (p >= 0 && v.getUint32(p, true) !== 0x06054b50) p--; if (p < 0) throw Error('zip');
  const F = {}, n = v.getUint16(p + 10, true); let o = v.getUint32(p + 16, true);
  for (let i = 0; i < n; i++) { const nl = v.getUint16(o + 28, true), nm = new TextDecoder().decode(u.subarray(o + 46, o + 46 + nl)); F[nm] = { c: v.getUint16(o + 10, true), s: v.getUint32(o + 20, true), o: v.getUint32(o + 42, true) }; o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true); }
  return async nm => { const f = F[nm]; if (!f) return null; const st = f.o + 30 + v.getUint16(f.o + 26, true) + v.getUint16(f.o + 28, true), raw = u.subarray(st, st + f.s); return new DOMParser().parseFromString(f.c ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(raw), 'text/xml'); };
}
const UP = new Set(['hbo', 'bbva', 'race', 'gpt', 'kfc', 'dia', 'ikea']), nice = s => String(s || '').trim().replace(/\s+/g, ' ').split(' ').map(w => UP.has(w.toLowerCase()) ? w.toUpperCase() : w === w.toUpperCase() ? w[0] + w.slice(1).toLowerCase() : w).join(' ');
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-') || 'x';
async function readXls(file) {
  const get = await unzip(await file.arrayBuffer()), ss = [...(await get('xl/sharedStrings.xml'))?.getElementsByTagName('si') || []].map(x => [...x.getElementsByTagName('t')].map(t => t.textContent).join(''));
  const wb = await get('xl/workbook.xml'), rel = Object.fromEntries([...(await get('xl/_rels/workbook.xml.rels')).getElementsByTagName('Relationship')].map(r => [r.getAttribute('Id'), r.getAttribute('Target')])), out = [];
  for (const sh of wb.getElementsByTagName('sheet')) {
    const nm = sh.getAttribute('name'), mi = MES.findIndex(x => nm.toLowerCase().includes(x)); if (mi < 0) continue;
    const doc = await get('xl/' + rel[sh.getAttribute('r:id')].replace(/^\/?(xl\/)?/, '')), C = {}; let mx = 0;
    for (const c of doc.getElementsByTagName('c')) { const w = c.getElementsByTagName('v')[0]?.textContent ?? c.getElementsByTagName('t')[0]?.textContent; if (w == null || w === '') continue; const ref = c.getAttribute('r'); C[ref] = c.getAttribute('t') === 's' ? ss[+w] : w; mx = Math.max(mx, +ref.replace(/\D/g, '')); }
    if (!/factur/i.test(C.L14) || !/ingres/i.test(C.E24)) continue;
    const N = r => { const n = parseFloat(C[r]); return Number.isFinite(n) ? r2(n) : 0; }, s = { nm, mi, copy: /^copia/i.test(nm), r: N('H15'), inc: [], fix: [], cat: [], tx: [] };
    const list = (a, b, n, m, to, k) => { for (let i = a; i <= b; i++) { const t = C[n + i], ok = t && !/^\s*(0|#REF!)?\s*$/.test(t), v = N(m + i), h = k === 'd' && N('AF' + i); if (ok || v) to.push({ n: ok ? nice(t) : 'Sin nombre', a: v, ...(k ? { k } : {}), ...(h ? { h } : {}) }); } };
    list(25, 43, 'E', 'H', s.inc); list(15, 43, 'M', 'P', s.fix, 'f'); list(15, 26, 'AA', 'AD', s.fix, 'd'); list(31, 43, 'AA', 'AD', s.fix, 'a'); list(15, 43, 'T', 'V', s.cat);
    let ld = 0; for (let i = 60; i <= mx; i++) { const a = N('P' + i); if (!a) continue; ld = N('E' + i) || ld; s.tx.push({ a, g: C['G' + i] || '', c: nice(C['K' + i]), n: nice(C['Q' + i]), d: ld }); }
    out.push(s);
  }
  if (!out.length) throw Error('hojas');
  /* el año sale de los gastos de la última hoja y se cuenta hacia atrás */
  const real = out.filter(s => !s.copy), z = real[real.length - 1] || out[out.length - 1], ds = z.tx.map(x => x.d).filter(Boolean).sort((a, b) => a - b), day = n => new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 864e5), md = ds.length ? day(ds[ds.length >> 1]) : new Date();
  let Y = md.getUTCFullYear(); if (z.mi === 0 && md.getUTCMonth() === 11) Y++; const cnt = {}; for (const s of real) for (const n of new Set(s.inc.map(x => slug(x.n)))) cnt[n] = (cnt[n] || 0) + 1;
  for (const s of out) {
    s.k = (s.mi > z.mi ? Y - 1 : Y) + '-' + pad(s.mi + 1); const m = s.m = { ok: 1, inc: {}, fix: {}, cat: {}, tx: {} }; if (s.r) m.r = s.r;
    const put = (o, x) => { let id = slug(x.n), i = 2; const b = id; while (o[id]) id = b + '-' + i++; o[id] = x; return id; };
    for (const x of s.inc) if (x.a) put(m.inc, cnt[slug(x.n)] > 1 ? x : { ...x, f: 0 }); for (const x of s.fix) put(m.fix, x); for (const x of s.cat) if (!m.cat[slug(x.n)]) put(m.cat, x);
    const mid = +new Date(+s.k.slice(0, 4), s.mi, 8); let q = 0;
    for (const x of s.tx) {
      const kd = /factur/i.test(x.g) ? 'f' : /deuda/i.test(x.g) ? 'd' : /ahorr/i.test(x.g) ? 'a' : '';
      if (/ingres/i.test(x.g)) { put(m.inc, { n: x.n || x.c || 'Ingreso', a: x.a, f: 0 }); continue; }
      if (kd) { const c = vals(m.fix).filter(y => y.k === kd && slug(y.n) === slug(x.c)), y = c.filter(y => !y.r).sort((a, b) => Math.abs(a.a - x.a) - Math.abs(b.a - x.a))[0] || c[0]; if (y) { y.r = r2((y.r || 0) + x.a); y.p = 1; } else put(m.fix, { n: x.c || x.n || KN[kd], a: x.a, r: x.a, p: 1, k: kd, f: 0 }); continue; }
      const id = x.c ? slug(x.c) : 'sin-categoria'; m.cat[id] ||= { n: x.c || 'Sin categoría', a: 0 };
      let dt = x.d ? day(x.d) : span(s.k)[0], best = [dt.getUTCDate(), dt.getUTCMonth()]; if (!x.d) best = [dt.getDate(), dt.getMonth()];
      const yy = [-1, 0, 1].map(o => +s.k.slice(0, 4) + o).sort((a, b) => Math.abs(new Date(a, best[1], best[0]) - mid) - Math.abs(new Date(b, best[1], best[0]) - mid))[0];
      m.tx['x' + s.k.replace('-', '') + '-' + q] = { d: yy + '-' + pad(best[1] + 1) + '-' + pad(best[0]), a: x.a, c: id, n: x.n, t: q++ };
    }
    for (const x of vals(m.fix)) { if (x.h && !x.r) { x.r = x.h; x.p = 1; } delete x.h; } /* deudas pagadas que se escribieron a mano */
    for (const [i, x] of ents(m.fix)) if (!x.a && !x.r) delete m.fix[i]; else if (!x.a) x.a = x.r;
  }
  return out;
}
async function openXls(file) {
  note('Leyendo el Excel…'); let L; try { L = await readXls(file); } catch (e) { return note(e.message === 'hojas' ? 'No encuentro hojas con tu plantilla de meses.' : 'No he podido leer ese archivo. Tiene que ser .xlsx.'); } $('toast').hidden = true;
  ask(`<h2>Meses del Excel</h2><p>Marca los que quieras traer. Las copias van sin marcar.</p>${L.map((s, i) => `<label class="chk"><input type="checkbox" data-i="${i}" data-k="${s.k}" ${s.copy ? '' : 'checked'}><span>${esc(nice(s.nm))} ${s.k.slice(0, 4)}<small>${Object.keys(s.m.tx).length} gastos, ${eur(totals(s.m).in)} de ingresos${S.m[s.k] ? '. Sustituye al que ya tienes' : ''}</small></span></label>`).join('')}`,
    () => { const on = [...$('dform').querySelectorAll('[data-i]:checked')]; if (!on.length) { note('Marca algún mes.'); return false; } change(`${on.length} ${on.length === 1 ? 'mes cargado' : 'meses cargados'}`, () => { const bm = bankMap(); for (const c of on) { const pos = S.m[c.dataset.k]?.pos, m = S.m[c.dataset.k] = L[c.dataset.i].m; if (pos) m.pos = pos; for (const g of ['fix', 'cat']) for (const x of vals(m[g])) { Object.assign(x, bm[g + bare(x.n)]); } } }); location.hash = '#mes'; });
  $('dform').querySelector('.go').textContent = 'Cargar'; $('dform').onchange = e => { const c = e.target; if (c.dataset?.i && c.checked) $('dform').querySelectorAll(`[data-k="${c.dataset.k}"]`).forEach(o => { if (o !== c) o.checked = false; }); };
}

/* avisos de cobro. La lista se deja en la caché «avisos» para que sw.js pueda avisar también con la app cerrada */
const AV = 'cuentas-av', avOn = () => localStorage.getItem(AV) === '1' && 'Notification' in window && Notification.permission === 'granted';
let aT; function plan() { clearTimeout(aT); aT = setTimeout(putPlan, 400); }
async function putPlan() { if (!avOn() || !('caches' in window)) return; const c = await caches.open('avisos'); await c.put('plan', new Response(JSON.stringify(dues().map(({ id, n, a, d, from, b }) => ({ id, n, a, d, from, b }))))); }
async function remind() { if (!avOn()) return; await putPlan(); const r = await navigator.serviceWorker?.getRegistration(); r?.active?.postMessage('avisos'); }
async function background() { try { const r = await navigator.serviceWorker.getRegistration(); if (!r?.periodicSync) return false; await r.periodicSync.register('avisos', { minInterval: 432e5 }); return true; } catch { return false; } }
async function avState() {
  const on = avOn(), n = vals(M()?.fix).filter(x => x.dd).length; $('av-n').value = lead(); $('av-go').textContent = on ? 'Quitar los avisos de este dispositivo' : 'Activar avisos en este dispositivo'; $('av-d').textContent = n ? `Días de cobro (${n} puestos)` : 'Poner los días de cobro';
  $('av-st').textContent = !on ? '' : await background() ? 'Activados. Con la app cerrada, el navegador lo comprueba cuando él decide, como mucho un par de veces al día. Puede retrasarse.' : 'Activados. En este dispositivo solo pueden salir cuando abres la app. Para que te avise siempre, usa el calendario.';
}
$('av-n').onchange = e => { S.set.av = +e.target.value; save(); avState(); };
$('av-go').onclick = async () => {
  if (avOn()) { localStorage.removeItem(AV); caches.delete('avisos'); return avState(); }
  const reg = await navigator.serviceWorker?.getRegistration(); if (!('Notification' in window) || !reg) return note(/iPhone|iPad/.test(navigator.userAgent) ? 'En iPhone, añade antes la app a la pantalla de inicio y ábrela desde ahí.' : 'Este navegador no deja enviar avisos. Usa el calendario.');
  if (await Notification.requestPermission() !== 'granted') return note('Los avisos están bloqueados. Permítelos en los ajustes del navegador para esta página.');
  localStorage.setItem(AV, '1'); await putPlan(); reg.showNotification('Avisos activados', { body: 'Así te avisaré antes de cada cobro.', icon: 'icono-192.png', tag: 'prueba' }); avState();
};
/* calendario: un evento que se repite por cada cobro, a las 9:00, con su alarma */
const CAL = 'cuentas-cal', iOS = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const calSig = c => [c.n, c.a, c.x.dd, c.b, c.x.f === 0 ? c.d : '', c.x.u || '', lead()].join('|');
function calAll() { const T = iso(day0()), seen = new Set(); return dues().filter(c => c.d >= T && !seen.has(c.i) && seen.add(c.i)); }
function calNew() { const old = read(CAL, {}); return calAll().filter(c => old[c.i] !== calSig(c)); }
function calCard() { const n = calNew().length; return n ? `<div class="cal"><b>${n === 1 ? 'Hay 1 cobro nuevo o cambiado' : `Hay ${n} cobros nuevos o cambiados`}</b><small>Pásalo${n === 1 ? '' : 's'} a tu calendario para que te avise.</small><button type="button" class="btn go" data-cal>Añadir al calendario</button></div>` : ''; }
const calFile = L => new File([ics(L)], 'cobros.ics', { type: 'text/calendar' });
function calSent(L) { const o = read(CAL, {}); L.forEach(c => o[c.i] = calSig(c)); try { localStorage.setItem(CAL, JSON.stringify(o)); } catch {} render(); }
function calOpen(L) {
  if (!L.length) return note('Pon antes el día de cobro de algún pago.');
  const a = document.createElement('a'); a.href = URL.createObjectURL(calFile(L)); a.download = 'cobros.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  calSent(L); note(iOS ? 'Pulsa «Añadir todos» para guardarlos en tu calendario.' : 'Archivo descargado. Ábrelo o impórtalo en tu calendario.');
}
async function calShare() { const L = calAll(); if (!L.length) return note('Pon antes el día de cobro de algún pago.'); try { await navigator.share({ files: [calFile(L)] }); calSent(L); } catch (e) { if (e.name !== 'AbortError') note('No se ha podido compartir el archivo.'); } }
function ics(L) {
  const E = [], p = s => s.replace(/-/g, ''), q = s => String(s).replace(/[\\;,]/g, '\\$&').replace(/\s+/g, ' '), st = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  for (const c of L) { const x = c.x, dd = x.dd, days = dd > 28 ? Array.from({ length: dd - 27 }, (_, i) => 28 + i).join(',') + ';BYSETPOS=-1' : dd, un = x.u ? ';UNTIL=' + p(iso(span(x.u)[1])) + 'T235959' : '';
    E.push('BEGIN:VEVENT', `UID:${bare(c.i)}@cuentas`, 'DTSTAMP:' + st, 'SEQUENCE:' + Math.floor(Date.now() / 6e4), `DTSTART:${p(c.d)}T090000`, `DTEND:${p(c.d)}T091500`, ...(x.f === 0 ? [] : [`RRULE:FREQ=MONTHLY;BYMONTHDAY=${days}${un}`]), `SUMMARY:${q(`Cobro: ${c.n}${c.a ? ', ' + eur(c.a) : ''}`)}`, ...(c.b ? ['DESCRIPTION:' + q('Se cobra en ' + c.b)] : []), 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + q('Cobro: ' + c.n), lead() ? `TRIGGER:-P${lead()}D` : 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT'); }
  const fold = l => { const o = []; let r = '', n = 0; for (const ch of l) { const w = new TextEncoder().encode(ch).length; if (n + w > 73) { o.push(r); r = ' '; n = 1; } r += ch; n += w; } return [...o, r].join('\r\n'); };
  return E.length ? ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cuentas//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Cobros', ...E, 'END:VCALENDAR', ''].map(fold).join('\r\n') : '';
}
$('av-ics').onclick = () => calOpen(calAll()); $('av-sh').onclick = calShare; try { $('av-sh').hidden = !(iOS && navigator.canShare?.({ files: [new File([''], 'a.ics', { type: 'text/calendar' })] })); } catch {}

/* copia de seguridad */
const valid = o => o && o.v === 1 && o.set && Number.isFinite(o.set.d) && o.m && typeof o.m === 'object' && ents(o.m).every(([k, m]) => /^\d{4}-\d\d$/.test(k) && m && ['inc', 'fix', 'cat', 'tx', 'pos'].every(g => !m[g] || typeof m[g] === 'object'));
function norm(o) { for (const m of vals(o.m)) for (const g of ['inc', 'fix', 'cat', 'tx']) m[g] ||= {}; return o; }
$('bk').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = `cuentas-${iso(new Date())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); };
$('rs').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; let o; try { o = JSON.parse(await f.text()); } catch {} if (!valid(o)) return note('Ese archivo no es una copia de esta app.'); change('Copia recuperada', () => { S = norm(o); }); };
$('wipe').onclick = () => { ask(`<h2>¿Borrar todo?</h2><p>Se borran todos los meses${gh ? ' también en tus otros dispositivos sincronizados' : ' de este dispositivo'}.</p>`, () => change('Todo borrado', () => { S = fresh(); K = keyOf(new Date()); })); $('dform').querySelector('.go').textContent = 'Borrar'; };

/* sincronización con un repositorio privado: mezcla lo de cada dispositivo */
const FILE = 'cuentas-casa.json', plainO = o => o && typeof o === 'object', canon = o => JSON.stringify(o, (k, v) => plainO(v) ? Object.fromEntries(Object.keys(v).sort().map(x => [x, v[x]])) : v);
function merge3(b, l, r) { const cl = canon(l), cr = canon(r), cb = canon(b); if (cl === cr || cr === cb) return l; if (cl === cb) return r; if (plainO(l) && plainO(r)) { const o = {}; for (const k of new Set([...Object.keys(r), ...Object.keys(l)])) { const v = merge3(b?.[k], l[k], r[k]); if (v !== undefined) o[k] = v; } return o; } return l === undefined ? r : l; }
const b64 = t => { let s = ''; for (const c of new TextEncoder().encode(t)) s += String.fromCharCode(c); return btoa(s); }, unb64 = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, '')), c => c.charCodeAt(0)));
const api = async (path, o = {}, c = gh) => { const r = await fetch(`https://api.github.com/repos/${c.repo}${path}`, { method: o.method || 'GET', cache: 'no-store', headers: { Authorization: 'Bearer ' + c.token, Accept: o.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' }, body: o.body && JSON.stringify(o.body) }); if (!r.ok) throw Object.assign(Error('gh'), { st: r.status }); return o.raw ? r.text() : r.json(); };
let busy = false, again = false, gT; const say = (t, bad) => { $('gh-st').textContent = t; $('gh-st').className = 'hint' + (bad ? ' warn' : ''); }, later = (ms = 3000) => { if (gh) { clearTimeout(gT); gT = setTimeout(sync, ms); } };
async function sync() {
  if (!gh) return; if (busy) { again = true; return; } if ($('dlg').open) return later(5000); if (!navigator.onLine) return say('Sin conexión. Se sincronizará al volver.'); busy = true; say('Sincronizando…');
  try {
    let L, m; for (let i = 0; ; i++) {
      L = clone(S); let f = null; try { f = await api('/contents/' + FILE); } catch (e) { if (e.st !== 404) throw e; }
      const rem = f && JSON.parse(f.content ? unb64(f.content) : await api('/git/blobs/' + f.sha, { raw: 1 })); if (rem && !valid(rem)) throw Error('formato');
      m = rem ? norm(merge3(read(BK, null) || fresh(), L, rem)) : L; if (rem && canon(rem) === canon(m)) break;
      try { await api('/contents/' + FILE, { method: 'PUT', body: { message: 'Cuentas', content: b64(JSON.stringify(m)), ...(f ? { sha: f.sha } : {}) } }); break; } catch (e) { if (i < 3 && (e.st === 409 || e.st === 422)) continue; throw e; }
    }
    const fin = canon(S) === canon(L) ? m : norm(merge3(L, S, m)), dif = canon(fin) !== canon(S); localStorage.setItem(BK, JSON.stringify(m)); S = fin; save(true); if (dif && !document.activeElement?.matches('input,select') && !$('dlg').open) render(); if (canon(fin) !== canon(m)) again = true;
    const n = new Date(); say(`Sincronizado a las ${pad(n.getHours())}:${pad(n.getMinutes())}`);
  } catch (e) { say(e.st === 401 ? 'La clave ya no vale. Desconecta y pon una nueva.' : e.st === 403 ? 'GitHub no deja escribir con esa clave. Revisa sus permisos.' : e.st === 404 ? 'No encuentro el repositorio, o la clave no tiene acceso.' : e.message === 'formato' ? 'El archivo del repositorio no es de esta app.' : 'No he podido sincronizar. Lo intentaré de nuevo.', true); if (!e.st || e.st >= 500) later(6e4); }
  busy = false; if (again) { again = false; later(1500); }
}
$('gh-go').onclick = async () => {
  const repo = $('gh-r').value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/(\.git)?\/*$/, ''), token = $('gh-k').value.trim(); if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !/^[\w-]{20,}$/.test(token)) return say('Revisa el repositorio (usuario/nombre) y la clave.', true);
  say('Comprobando…'); try { if ((await api('', {}, { repo, token })).private !== true) return say('Ese repositorio es público y se verían tus cuentas. Hazlo privado y vuelve a probar.', true); } catch (e) { return say(e.st === 401 ? 'La clave no es correcta.' : e.st === 404 ? 'No encuentro ese repositorio con esa clave.' : 'No he podido conectar con GitHub.', true); }
  gh = { repo, token }; localStorage.setItem(GK, JSON.stringify(gh)); localStorage.removeItem(BK); $('gh-k').value = ''; vAjustes(); sync();
};
$('gh-now').onclick = sync; $('gh-out').onclick = () => { gh = null; localStorage.removeItem(GK); localStorage.removeItem(BK); vAjustes(); say('Desconectado. Tus cuentas siguen en este dispositivo.'); };

/* meses a medio preparar de la primera version: tenian un solo sueldo */
for (const m of vals(S.m)) if (!m.ok && m.inc?.sueldo && Object.keys(m.inc).length === 1) m.inc['sueldo-2'] = { n: 'Sueldo 2', a: 0 };

/* instalar y arrancar */
let inst; addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; $('inst').hidden = $('inst-b').hidden = false; $('inst-t').textContent = 'Ábrela como una app más, también sin conexión.'; });
$('inst-b').onclick = async () => { inst.prompt(); await inst.userChoice; $('inst').hidden = true; };
if (/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone) { $('inst').hidden = false; $('inst-t').textContent = 'En Safari, pulsa Compartir y luego «Añadir a pantalla de inicio».'; }
addEventListener('hashchange', () => { route(); $('main').focus({ preventScroll: true }); });
/* el iPhone puede dejar la pantalla corrida al cerrar el teclado */
addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches('input,select')) scrollTo(0, 0); }, 60)); let rw = innerWidth; addEventListener('resize', () => { if (innerWidth === rw) return; rw = innerWidth; if (view === 'mes') hero(); if (view === 'anio') vAnio(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { later(300); remind(); } }); addEventListener('online', () => later(300));
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { S = JSON.parse(e.newValue); if (!document.activeElement?.matches('input,select')) render(); } });
navigator.storage?.persist?.(); route(); later(300);
if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!document.activeElement?.matches('input,select') && !$('dlg').open) location.reload(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { remind(); if (avOn()) background(); }).catch(() => {});
