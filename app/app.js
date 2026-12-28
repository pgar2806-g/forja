/* Forja, versión app instalable: los datos y fotos se guardan en el celular de cada persona.
   Forja (antes Kallpa): gym y comida. Todo el estado vive en S y se guarda en la cuenta (db) o, si no hay, en este navegador. */
{
const D = window.KALLPA_DATA;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => dstr(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return dstr(d); };
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const fmtD = s => { const d = parseD(s); return DIA[d.getDay()] + ' ' + d.getDate() + ' ' + MES[d.getMonth()]; };
const fmtTs = t => fmtD(dstr(new Date(t)));
const r0 = n => Math.round(+n || 0), r1 = n => Math.round((+n || 0) * 10) / 10;
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
const dur = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? h + ':' + pad(m) + ':' + pad(x) : m + ':' + pad(x); };
const clone = o => JSON.parse(JSON.stringify(o));
const fmtKg = n => (r1(n) + '').replace('.', ',');
const IC = window.BRIO_ICONS, exIc = e => IC.ex(e), fIc = n => IC.food(n);
/* fotos guardadas en el celular (IndexedDB) */
const STANDALONE = !self.claude?.use;
let instEv = null;
self.addEventListener?.('beforeinstallprompt', e => { e.preventDefault(); instEv = e; try { if (tab === 'perfil') render(); } catch { } });
const idb = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('brio-fotos', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (mode, fn) => { const d = await open(); return new Promise((res, rej) => { const t = d.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); };
  return { put: (k, v) => tx('readwrite', s => s.put(v, k)), get: k => tx('readonly', s => s.get(k)), del: k => tx('readwrite', s => s.delete(k)) };
})();
const idbAssets = { async upload(blob) { const id = 'idb-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); await idb.put(id, blob); return { id, url: '' }; } };
const urlCache = {}, loading = {};
const blobUrl = id => {
  if (!String(id).startsWith('idb-')) return '/_blob/' + encodeURIComponent(id);
  if (urlCache[id]) return urlCache[id];
  if (!loading[id]) { loading[id] = 1; idb.get(id).then(b => { if (b) { urlCache[id] = URL.createObjectURL(b); softRender(); } }).catch(() => { }); }
  return 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
};
const NOAI = 'La estimación con IA todavía no está activa en esta versión de Forja. Mientras tanto, regístralo con la búsqueda o a mano.';
/* dos botones: cámara directa y galería */
const photoBtns = (f, cam = 'Tomar foto', gal = 'Galería') => '<div class="grid2"><label class="btn pri">' + IC.svg('camara', 'ic big') + cam + '<input type="file" accept="image/*" capture="environment" data-f="' + f + '" class="hide"></label><label class="btn">' + gal + '<input type="file" accept="image/*" data-f="' + f + '" class="hide"></label></div>';

/* ---------- datos y guardado ---------- */
const DEF = { goals: { kcal: 2300, p: 150, c: 250, f: 70 }, water: 8, meals: ['Desayuno', 'Almuerzo', 'Cena', 'Snacks'], rest: 90 };
const COLS = ['routines', 'workouts', 'days', 'weights', 'exercises', 'foods', 'measures', 'plans'];
const S = { profile: clone(DEF), active: null };
COLS.forEach(c => S[c] = {});
let mode = 'loading', db = null, base = null;
const loaded = {};
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } },
};
const LS = 'kallpa-v1', LQ = 'kallpa-pending', LA = 'kallpa-active';
function cacheSave() { const o = { profile: S.profile }; COLS.forEach(c => o[c] = S[c]); ls.set(LS, o); }
function cacheLoad() {
  const o = ls.get(LS); if (!o) return;
  if (o.profile) S.profile = { ...clone(DEF), ...o.profile, goals: { ...DEF.goals, ...(o.profile.goals || {}) } };
  COLS.forEach(c => { if (o[c] && typeof o[c] === 'object') S[c] = o[c]; });
}
let pending = ls.get(LQ) || [];
const mark = k => { if (!pending.includes(k)) { pending.push(k); ls.set(LQ, pending); } };
const unmark = k => { pending = pending.filter(x => x !== k); ls.set(LQ, pending); };
const refOf = k => k === 'profile' ? db.doc(base + '/profile') : db.doc(base + '/profile/' + k);
const getK = k => { if (k === 'profile') return S.profile; const i = k.indexOf('/'); return S[k.slice(0, i)][k.slice(i + 1)] ?? null; };
const chains = {};
function push(k) {
  mark(k);
  if (mode !== 'db') return;
  chains[k] = (chains[k] || Promise.resolve()).then(async () => {
    const v = getK(k);
    try {
      if (v == null) await refOf(k).delete(); else await refOf(k).set(clone(v));
      if (getK(k) === v || JSON.stringify(getK(k)) === JSON.stringify(v)) unmark(k);
    } catch (e) {
      if (e?.code === 'quota_exceeded') toast('Tu espacio en la nube está lleno. Borra fotos o registros viejos.');
      else toast('No se pudo guardar en la nube; quedó en este equipo.');
    }
  });
}
function save(col, obj) { S[col][obj.id] = obj; cacheSave(); push(col + '/' + obj.id); softRender(); }
function removeItem(col, id) { delete S[col][id]; cacheSave(); push(col + '/' + id); softRender(); }
function saveProfile() { cacheSave(); push('profile'); softRender(); }
function flush() { pending.slice().forEach(push); }

function setMode(m) { mode = m; syncChip(); }
function syncChip() {
  const b = $('#sync'); if (!b) return;
  b.className = 'sync ' + (mode === 'db' ? 'db' : mode === 'local' ? 'local' : '');
  $('span', b).textContent = mode === 'db' ? (slow ? 'Conectando…' : 'Guardado') : mode === 'local' ? 'En este celular' : 'Conectando…';
}
let slow = false;
function startDb(d, id) {
  db = d; base = 'data/users/' + id; setMode('db'); slow = true; syncChip();
  const need = COLS.length + 1;
  const timer = setTimeout(() => { if (Object.keys(loaded).length < need) toast('La nube tarda en responder; puedes seguir usando la app.'); }, 10000);
  const done = (k, fromCache) => {
    if (!fromCache && !loaded[k]) {
      loaded[k] = 1;
      if (Object.keys(loaded).length === need) { clearTimeout(timer); slow = false; syncChip(); flush(); }
    }
    cacheSave(); softRender();
  };
  const fail = e => { clearTimeout(timer); console.warn('db', e); if (e?.code !== 'invalid_argument') { setMode('local'); toast('Sin conexión con tu cuenta: se guarda en este equipo.'); } };
  db.doc(base + '/profile').onSnapshot(s => {
    if (s.exists && !pending.includes('profile')) { const p = clone(s.data()); S.profile = { ...clone(DEF), ...p, goals: { ...DEF.goals, ...(p.goals || {}) } }; }
    done('profile', s.metadata.fromCache);
  }, fail);
  COLS.forEach(c => db.doc(base + '/profile').collection(c).onSnapshot(s => {
    const m = {};
    s.docs.forEach(x => { m[x.id] = clone(x.data()); });
    pending.filter(k => k.startsWith(c + '/')).forEach(k => { const id = k.slice(c.length + 1); if (S[c][id]) m[id] = S[c][id]; else delete m[id]; });
    S[c] = m; done(c, s.metadata.fromCache);
  }, fail));
}
async function boot() {
  const cl = self.claude;
  if (!cl?.use) { setMode('local'); return; }
  const t = setTimeout(() => { if (mode === 'loading') setMode('local'); }, 15000);
  try {
    const [d, u] = await Promise.all([cl.use('db'), cl.use('user')]);
    const id = d && u ? await u.id() : null;
    clearTimeout(t);
    if (d && id) startDb(d, id); else setMode('local');
  } catch (e) { clearTimeout(t); setMode('local'); }
}
const cap = {};
async function useCap(n) { if (STANDALONE && n === 'assets') return idbAssets; if (!(n in cap)) { try { cap[n] = self.claude?.use ? await self.claude.use(n) : null; } catch { cap[n] = null; } } return cap[n]; }

/* ---------- ejercicios y alimentos ---------- */
const allEx = () => [...D.ex, ...Object.values(S.exercises)];
const exById = id => D.ex.find(e => e.id === id) || S.exercises[id] || { id, n: 'Ejercicio', m: 'Otro', e: '', k: 'w' };
const MUSC = ['Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps', 'Cuádriceps', 'Femorales', 'Glúteos', 'Pantorrillas', 'Abdomen', 'Antebrazo', 'Cardio', 'Otro'];
const allFoods = () => [...Object.values(S.foods).map(f => ({ ...f, mine: 1 })), ...D.foods];
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/* ---------- entrenos: cálculos ---------- */
const wkList = () => Object.values(S.workouts).filter(w => w && w.start).sort((a, b) => b.start - a.start);
const e1rm = (kg, reps) => kg > 0 && reps > 0 ? kg * (1 + Math.min(reps, 30) / 30) : 0;
const workSet = s => s.done !== false && s.t !== 'c';
function wkVolume(w) { let v = 0; w.ex.forEach(e => e.sets.forEach(s => { if (workSet(s)) v += num(s.kg) * num(s.reps); })); return v; }
function wkSets(w) { let n = 0; w.ex.forEach(e => e.sets.forEach(s => { if (workSet(s)) n++; })); return n; }
function lastSets(eid, beforeTs = Infinity) {
  for (const w of wkList()) { if (w.start >= beforeTs) continue; const e = w.ex.find(x => x.eid === eid); if (e && e.sets.length) return e.sets; }
  return null;
}
function bests(eid, beforeTs = Infinity) {
  const b = { kg: 0, rm: 0, vol: 0, reps: 0, sec: 0, km: 0, n: 0 };
  for (const w of wkList()) {
    if (w.start >= beforeTs) continue;
    const e = w.ex.find(x => x.eid === eid); if (!e) continue; b.n++;
    e.sets.forEach(s => {
      if (!workSet(s)) return;
      const kg = num(s.kg), r = num(s.reps);
      b.kg = Math.max(b.kg, kg); b.rm = Math.max(b.rm, e1rm(kg, r)); b.vol = Math.max(b.vol, kg * r);
      b.reps = Math.max(b.reps, r); b.sec = Math.max(b.sec, num(s.sec)); b.km = Math.max(b.km, num(s.km));
    });
  }
  return b;
}
function prevTxt(kind, s) {
  if (!s) return '—';
  if (kind === 't') return s.sec ? s.sec + ' s' : '—';
  if (kind === 'c') return (s.min ? s.min + ' min' : '') + (s.km ? ' · ' + s.km + ' km' : '') || '—';
  if (kind === 'b') return (s.kg ? '+' + s.kg + ' × ' : '') + (s.reps || '—');
  return s.kg || s.reps ? (s.kg || 0) + ' × ' + (s.reps || 0) : '—';
}

/* ---------- comida: cálculos ---------- */
const day = d => S.days[d] || { id: d, items: [], water: 0 };
function totals(d) { const t = { kcal: 0, p: 0, c: 0, f: 0 }; day(d).items.forEach(i => { t.kcal += num(i.kcal); t.p += num(i.p); t.c += num(i.c); t.f += num(i.f); }); return t; }
function scale(per, q) { const k = num(q) / 100; return { kcal: r0(per.k * k), p: r1(per.p * k), c: r1(per.c * k), f: r1(per.f * k) }; }
function addItems(d, items) { const dd = clone(day(d)); dd.items.push(...items); save('days', dd); }

/* ---------- UI general ---------- */
let tab = 'hoy', foodDate = today(), progEx = null, needRender = false;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800); }
function softRender() {
  const a = document.activeElement;
  if (a && a.matches('input,textarea,select') && a.closest('#main,#sheets') && !a.closest('.sheet.out')) { needRender = true; return; }
  render();
}
document.addEventListener('focusout', () => setTimeout(() => { if (needRender && !(document.activeElement?.matches('input,textarea,select'))) { needRender = false; render(); } }, 50));
function render() {
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  const v = { hoy: vHoy, entrenar: vEntrenar, comida: vComida, progreso: vProgreso, perfil: vPerfil }[tab];
  $('#main').innerHTML = v();
  drawCharts();
  miniBar();
  syncChip();
}
function miniBar() {
  const m = $('#mini');
  if (S.active && $('#wk').hidden) { m.hidden = false; m.innerHTML = '<span class="grow">' + esc(S.active.name || 'Entreno') + '</span><span class="time" data-live="wk">' + dur(Date.now() - S.active.start) + '</span><span>Abrir</span>'; }
  else m.hidden = true;
}

/* sheets */
function sheet(title, body, opts = {}) {
  const w = document.createElement('div'); w.className = 'sheet';
  w.innerHTML = '<div role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="sh-h"><h2>' + esc(title) + '</h2><button class="ico" data-a="close" aria-label="Cerrar">✕</button></div><div class="sh-b">' + body + '</div></div>';
  w.addEventListener('click', e => { if (e.target === w) closeSheet(w); });
  if (opts.onClose) w._onClose = opts.onClose;
  $('#sheets').append(w);
  const f = $('input[autofocus]', w); if (f) setTimeout(() => f.focus(), 60);
  return w;
}
function closeSheet(w) { w = w || [...$$('#sheets>.sheet')].reverse().find(x => !x.classList.contains('out')); if (!w) return; w._onClose?.(); if (w.contains(document.activeElement)) document.activeElement.blur(); w.classList.add('out'); $$('[id]', w).forEach(e => e.removeAttribute('id')); setTimeout(() => w.remove(), 170); }
const topSheetEl = () => [...$$('#sheets>.sheet')].reverse().find(x => !x.classList.contains('out'));
const topSheet = () => topSheetEl();

/* gráficos */
const charts = {};
function lineChart(key, pts, unit) { charts[key] = { pts, unit }; return '<div class="chart" data-chart="' + key + '"></div>'; }
function drawCharts() {
  $$('[data-chart]').forEach(el => {
    const c = charts[el.dataset.chart]; if (!c) return;
    const W = el.clientWidth || 320, H = el.clientHeight || 190, P = { l: 40, r: 12, t: 12, b: 26 };
    const pts = c.pts;
    if (pts.length < 2) { el.innerHTML = '<p class="empty">Registra al menos dos días para ver la curva.</p>'; return; }
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
    let y0 = Math.min(...ys), y1 = Math.max(...ys); if (y0 === y1) { y0 -= 1; y1 += 1; }
    const padY = (y1 - y0) * 0.12; y0 -= padY; y1 += padY;
    const x0 = Math.min(...xs), x1 = Math.max(...xs) || x0 + 1;
    const X = x => P.l + (x - x0) / ((x1 - x0) || 1) * (W - P.l - P.r), Y = y => P.t + (1 - (y - y0) / (y1 - y0)) * (H - P.t - P.b);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' ');
    const ticks = [y0 + padY, (y0 + y1) / 2, y1 - padY];
    const last = pts[pts.length - 1];
    el.innerHTML = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="Gráfico de progreso">' +
      ticks.map(t => '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + Y(t) + '" y2="' + Y(t) + '" stroke="var(--line)"/><text x="' + (P.l - 6) + '" y="' + (Y(t) + 4) + '" text-anchor="end" font-size="11" fill="var(--mut)">' + esc(fmtKg(t)) + '</text>').join('') +
      '<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2ec4b6" stop-opacity=".35"/><stop offset="1" stop-color="#2ec4b6" stop-opacity="0"/></linearGradient></defs>' +
      '<path class="area" d="' + d + ' L' + X(last.x).toFixed(1) + ' ' + (H - P.b) + ' L' + X(pts[0].x).toFixed(1) + ' ' + (H - P.b) + ' Z" fill="url(#ga)"/>' +
      '<path d="' + d + '" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' +
      pts.map(p => '<circle cx="' + X(p.x) + '" cy="' + Y(p.y) + '" r="3" fill="var(--acc)"/>').join('') +
      '<text x="' + P.l + '" y="' + (H - 6) + '" font-size="11" fill="var(--mut)">' + esc(fmtTs(x0)) + '</text>' +
      '<text x="' + (W - P.r) + '" y="' + (H - 6) + '" text-anchor="end" font-size="11" fill="var(--mut)">' + esc(fmtTs(last.x)) + '</text>' +
      '</svg>';
  });
}
const ro = new ResizeObserver(() => drawCharts()); ro.observe(document.body);

/* ---------- vistas ---------- */
function ring(val, goal, label) {
  const p = Math.min(1, goal ? val / goal : 0), R = 56, C = 2 * Math.PI * R, over = val > goal;
  return '<div class="ring"><svg viewBox="0 0 132 132"><circle cx="66" cy="66" r="' + R + '" fill="none" stroke="var(--soft)" stroke-width="12"/><circle cx="66" cy="66" r="' + R + '" fill="none" stroke="' + (over ? 'var(--bad)' : 'var(--acc)') + '" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + (C * p).toFixed(1) + ' ' + C.toFixed(1) + '"/></svg><div><strong>' + r0(Math.abs(goal - val)) + '</strong><span class="xs mut">' + label + '</span></div></div>';
}
function macroBars(t, g) {
  return '<div class="macros">' + [['Proteína', t.p, g.p, 'var(--pro)'], ['Carbohidratos', t.c, g.c, 'var(--car)'], ['Grasa', t.f, g.f, 'var(--fat)']].map(([n, v, goal, col]) =>
    '<div class="mrow"><div class="row between"><span>' + n + '</span><span class="mut">' + r0(v) + ' / ' + r0(goal) + ' g</span></div><div class="bar"><i style="width:' + Math.min(100, goal ? v / goal * 100 : 0) + '%;background:' + col + '"></i></div></div>').join('') + '</div>';
}
function weekDots() {
  const t = today(), d = parseD(t), dow = (d.getDay() + 6) % 7, mon = addDays(t, -dow);
  const days = new Set(wkList().map(w => dstr(new Date(w.start))));
  return '<div class="week">' + ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((l, i) => { const ds = addDays(mon, i); return '<div><i class="' + (days.has(ds) ? 'on ' : '') + (ds === t ? 'today' : '') + '"></i>' + l + '</div>'; }).join('') + '</div>';
}
function weekStats() {
  const t = today(), mon = addDays(t, -((parseD(t).getDay() + 6) % 7)), ts = parseD(mon).getTime();
  const ws = wkList().filter(w => w.start >= ts);
  return { n: ws.length, vol: ws.reduce((a, w) => a + wkVolume(w), 0), sets: ws.reduce((a, w) => a + wkSets(w), 0) };
}
function nextRoutine() {
  const rs = Object.values(S.routines); if (!rs.length) return null;
  const last = {}; wkList().forEach(w => { if (w.routineId && !(w.routineId in last)) last[w.routineId] = w.start; });
  return rs.sort((a, b) => (last[a.id] || 0) - (last[b.id] || 0) || (a.order || 0) - (b.order || 0))[0];
}
function vHoy() {
  const t = today(), tt = totals(t), g = S.profile.goals, ws = weekStats(), nr = nextRoutine();
  const wl = Object.values(S.weights).sort((a, b) => a.id < b.id ? 1 : -1);
  const d = new Date(), h = d.getHours();
  const saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  return '<div class="row between"><div><h1>' + saludo + '</h1><p class="mut">' + esc(fmtD(t)) + '</p></div></div>' +
    '<section class="hero">' + (S.active
      ? '<p class="mut sm">Entreno en curso</p><h2>' + esc(S.active.name || 'Entreno') + '</h2><button class="btn" data-a="openWk">Continuar · <span data-live="wk">' + dur(Date.now() - S.active.start) + '</span></button>'
      : nr ? '<p class="mut sm">Te toca</p><h2>' + esc(nr.name) + '</h2><p class="mut sm">' + nr.ex.length + ' ejercicios · ' + nr.ex.reduce((a, e) => a + (+e.sets || 0), 0) + ' series</p><div class="row"><button class="btn grow" data-a="startR" data-id="' + esc(nr.id) + '">Empezar</button><button class="btn sec" data-a="startEmpty">Entreno libre</button></div>'
        : '<h2>Arma tu primera rutina</h2><p class="mut sm">Crea las que quieras, sin límite. También tienes el plan A/B listo para copiar.</p><div class="row"><button class="btn grow" data-a="tab" data-t="entrenar">Ver rutinas</button><button class="btn sec" data-a="startEmpty">Entreno libre</button></div>') + '</section>' +
    '<section class="card"><div class="row between"><h3>Esta semana</h3><span class="mut sm">' + ws.n + ' entreno' + (ws.n === 1 ? '' : 's') + '</span></div>' + weekDots() +
    '<div class="stats"><div class="stat"><b>' + ws.sets + '</b><span>series</span></div><div class="stat"><b>' + (ws.vol >= 1000 ? fmtKg(ws.vol / 1000) + ' t' : r0(ws.vol) + ' kg') + '</b><span>volumen</span></div><div class="stat"><b>' + (wl[0] ? fmtKg(wl[0].kg) : '—') + '</b><span>peso (kg)</span></div></div></section>' +
    '<section class="card"><div class="row between"><h3>Comida de hoy</h3><div class="row" style="gap:6px"><button class="btn sm" data-a="photoKcal" data-meal="" aria-label="Calorías por foto">' + IC.svg('camara', 'ic') + 'Foto</button><button class="btn sm" data-a="addFood" data-meal="">Registrar</button></div></div><div class="row" style="gap:16px;flex-wrap:nowrap">' + ring(tt.kcal, g.kcal, tt.kcal > g.kcal ? 'kcal de más' : 'kcal restantes') + macroBars(tt, g) + '</div></section>' +
    '<section class="card"><div class="row between"><h3>Peso corporal</h3><button class="btn sm" data-a="addWeight">Anotar</button></div><p class="mut sm">' + (wl[0] ? 'Último: ' + fmtKg(wl[0].kg) + ' kg el ' + esc(fmtD(wl[0].id)) : 'Aún no registras tu peso.') + '</p></section>';
}

function vEntrenar() {
  const rs = Object.values(S.routines).sort((a, b) => (a.order || 0) - (b.order || 0) || a.name.localeCompare(b.name));
  const have = new Set(rs.map(r => r.name));
  const tpl = D.templates.filter(t => !have.has(t.name));
  return '<div class="row between"><h1>Entrenar</h1><button class="btn pri" data-a="startEmpty">Entreno libre</button></div>' +
    '<div class="row between"><h2>Mis rutinas</h2><button class="btn sm" data-a="editR" data-id="">Nueva rutina</button></div>' +
    (rs.length ? '<div class="rgrid">' + rs.map(r => '<div class="rcard"><div class="row between" style="flex-wrap:nowrap"><h3>' + esc(r.name) + '</h3><button class="ico" data-a="rMenu" data-id="' + esc(r.id) + '" aria-label="Opciones de rutina">⋯</button></div><p>' + esc(r.ex.map(e => exById(e.eid).n).join(', ') || 'Sin ejercicios') + '</p><button class="btn pri" data-a="startR" data-id="' + esc(r.id) + '">Empezar</button></div>').join('') + '</div>'
      : '<p class="empty">Todavía no tienes rutinas. Crea una o copia una plantilla.</p>') +
    (tpl.length ? '<h2>Plantillas</h2><p class="mut sm">Plan de cuerpo completo A/B: pocas series, cerca del fallo, descansos largos. Cópialo y ajústalo a tu gusto.</p><div class="rgrid">' + tpl.map((t, i) => '<div class="rcard"><h3>' + esc(t.name) + '</h3><p>' + esc(t.ex.map(e => exById(e[0]).n).join(', ')) + '</p><button class="btn" data-a="copyTpl" data-i="' + D.templates.indexOf(t) + '">Copiar a mis rutinas</button></div>').join('') + '</div>' : '') +
    '<section class="card"><div class="row between"><h3>Últimos entrenos</h3><button class="btn ghost" data-a="tab" data-t="progreso">Ver todo</button></div>' + wkRows(wkList().slice(0, 4)) + '</section>';
}
function wkRows(ws) {
  if (!ws.length) return '<p class="empty">Aquí aparecerán tus entrenos terminados.</p>';
  return '<div class="list">' + ws.map(w => '<div class="item"><button class="lnk" data-a="wkDetail" data-id="' + esc(w.id) + '"><b>' + esc(w.name || 'Entreno') + '</b><span class="mut sm">' + esc(fmtTs(w.start)) + ' · ' + dur((w.end || w.start) - w.start) + ' · ' + wkSets(w) + ' series · ' + r0(wkVolume(w)) + ' kg</span></button>' + (w.prs?.length ? '<span class="tag pr">' + w.prs.length + ' récord' + (w.prs.length > 1 ? 's' : '') + '</span>' : '') + '</div>').join('') + '</div>';
}

function mealList(it) {
  if (!it.length) return '';
  const seen = new Set(); let out = '';
  it.forEach(i => {
    if (i.grp) {
      if (seen.has(i.grp)) return; seen.add(i.grp);
      const g = it.filter(x => x.grp === i.grp), t = g.reduce((s, x) => ({ k: s.k + num(x.kcal), p: s.p + num(x.p), c: s.c + num(x.c), f: s.f + num(x.f) }), { k: 0, p: 0, c: 0, f: 0 }), ph = g.find(x => x.photo)?.photo;
      out += '<button class="pcard' + (ph ? '' : ' nop') + '" data-a="viewGrp" data-g="' + esc(i.grp) + '">' + (ph ? '<img alt="" src="' + esc(blobUrl(ph)) + '">' : '') + '<span class="pov"><span class="tag est">aprox.</span><b>' + r0(t.k) + ' kcal</b><span class="sm">' + esc(i.plato || g.map(x => x.name).join(', ')) + '</span><span class="xs">' + g.length + ' alimento' + (g.length > 1 ? 's' : '') + ' · P ' + r0(t.p) + ' · C ' + r0(t.c) + ' · G ' + r0(t.f) + '</span></span></button>';
      return;
    }
    out += '<div class="item">' + (i.photo ? '<img class="thumb" alt="" src="' + esc(blobUrl(i.photo)) + '">' : '') + '<button class="lnk" data-a="editItem" data-id="' + esc(i.id) + '"><b>' + esc(i.name) + fIc(i.name) + '</b><span class="mut sm">' + (i.q ? r0(i.q) + ' g · ' : '') + 'P ' + r1(i.p) + ' · C ' + r1(i.c) + ' · G ' + r1(i.f) + '</span></button>' + (i.est ? '<span class="tag est">estimado</span>' : '') + '<span class="kc">' + r0(i.kcal) + '</span></div>';
  });
  return '<div class="list">' + out + '</div>';
}
function vComida() {
  const d = foodDate, dd = day(d), tt = totals(d), g = S.profile.goals;
  const label = d === today() ? 'Hoy' : d === addDays(today(), -1) ? 'Ayer' : fmtD(d);
  const meals = [...S.profile.meals]; dd.items.forEach(i => { if (!meals.includes(i.meal)) meals.push(i.meal); });
  return '<div class="row between"><h1>Comida</h1><div class="row" style="gap:2px"><button class="ico" data-a="fdate" data-n="-1" aria-label="Día anterior">‹</button><b style="min-width:80px;text-align:center">' + esc(label) + '</b><button class="ico" data-a="fdate" data-n="1" aria-label="Día siguiente">›</button></div></div>' +
    '<button class="btn pri blk photo-cta" data-a="photoKcal" data-meal="">' + IC.svg('camara', 'ic big') + 'Calorías por foto</button>' +
    '<section class="card"><div class="row" style="gap:16px;flex-wrap:nowrap">' + ring(tt.kcal, g.kcal, tt.kcal > g.kcal ? 'kcal de más' : 'kcal restantes') + macroBars(tt, g) + '</div><p class="mut xs">' + r0(tt.kcal) + ' de ' + r0(g.kcal) + ' kcal. Cambia tus metas en Perfil.</p></section>' +
    '<section class="card"><div class="row between"><h3>Agua</h3><span class="mut sm">' + (dd.water || 0) + ' de ' + S.profile.water + ' vasos</span></div><div class="row"><button class="btn sm" data-a="water" data-n="-1" aria-label="Quitar un vaso">−</button><div class="bar grow"><i style="width:' + Math.min(100, (dd.water || 0) / (S.profile.water || 8) * 100) + '%;background:var(--pro)"></i></div><button class="btn sm" data-a="water" data-n="1" aria-label="Añadir un vaso">+ vaso</button></div></section>' +
    meals.map(m => { const it = dd.items.filter(i => i.meal === m), k = it.reduce((a, i) => a + num(i.kcal), 0);
      return '<section class="card"><div class="mealh"><div><h3>' + esc(m) + '</h3><span class="mut sm">' + r0(k) + ' kcal</span></div><button class="btn sm" data-a="addFood" data-meal="' + esc(m) + '">+ Añadir</button></div>' +
        mealList(it) + '</section>';
    }).join('') +
    (!dd.items.length && day(addDays(d, -1)).items.length ? '<button class="btn" data-a="copyDay">Copiar las comidas del día anterior</button>' : '') +
    '<section class="card"><div class="row between"><h3>Plan de la semana</h3><button class="btn sm" data-a="planOpen">' + (planDoc() ? 'Ver' : 'Armar') + '</button></div><p class="mut sm">' + (planDoc() ? 'Menú de 7 días y lista de compras listos. ' + planDoc().compras.filter(c => !c.ok).length + ' cosas por comprar.' : 'Menú de 7 días con tus metas y la lista para el mercado.') + '</p></section>' +
    '<p class="mut xs">Los valores de la base son aproximados por 100 g. Lo marcado como estimado lo calculó Claude desde una foto o descripción; revísalo.</p>';
}

function vProgreso() {
  const ws = wkList();
  const used = {}; ws.forEach(w => w.ex.forEach(e => used[e.eid] = (used[e.eid] || 0) + 1));
  const exIds = Object.keys(used).sort((a, b) => used[b] - used[a]);
  if (!progEx || !used[progEx]) progEx = exIds[0] || null;
  // series por músculo, últimos 7 días
  const since = Date.now() - 7 * 864e5, mus = {};
  ws.filter(w => w.start >= since).forEach(w => w.ex.forEach(e => { const m = exById(e.eid).m; if (m === 'Cardio') return; e.sets.forEach(s => { if (workSet(s)) mus[m] = (mus[m] || 0) + 1; }); }));
  const mMax = Math.max(10, ...Object.values(mus));
  // calendario 12 semanas
  const t = today(), mon = addDays(t, -((parseD(t).getDay() + 6) % 7)), start = addDays(mon, -77);
  const dset = new Set(ws.map(w => dstr(new Date(w.start))));
  let cal = ''; for (let r = 0; r < 7; r++) for (let c = 0; c < 12; c++) { const ds = addDays(start, c * 7 + r); cal += '<i class="' + (dset.has(ds) ? 'on' : '') + (ds > t ? ' fut' : '') + '" title="' + esc(fmtD(ds)) + '"></i>'; }
  let exSec = '';
  if (progEx) {
    const ex = exById(progEx), b = bests(progEx), pts = [];
    ws.slice().reverse().forEach(w => { const e = w.ex.find(x => x.eid === progEx); if (!e) return; let v = 0; e.sets.forEach(s => { if (!workSet(s)) return; v = Math.max(v, ex.k === 't' ? num(s.sec) : ex.k === 'c' ? num(s.km) || num(s.min) : ex.k === 'b' && !num(s.kg) ? num(s.reps) : e1rm(num(s.kg), num(s.reps))); }); if (v) pts.push({ x: w.start, y: r1(v) }); });
    const lbl = ex.k === 't' ? 'Mejor tiempo (s)' : ex.k === 'c' ? 'Mejor distancia o tiempo' : ex.k === 'b' ? 'Mejores repeticiones o 1RM estimado' : '1RM estimado (kg)';
    exSec = '<section class="card"><h3>Progreso por ejercicio</h3><select data-f="progEx" aria-label="Ejercicio">' + exIds.map(id => '<option value="' + esc(id) + '"' + (id === progEx ? ' selected' : '') + '>' + esc(exById(id).n) + '</option>').join('') + '</select>' +
      '<p class="mut sm">' + lbl + '</p>' + lineChart('ex', pts) +
      (ex.k === 'w' || ex.k === 'b' ? '<div class="stats"><div class="stat"><b>' + fmtKg(b.kg) + '</b><span>mayor peso (kg)</span></div><div class="stat"><b>' + fmtKg(b.rm) + '</b><span>1RM estimado</span></div><div class="stat"><b>' + r0(b.vol) + '</b><span>mejor serie (kg×reps)</span></div></div>' : '') + '</section>';
  }
  const wl = Object.values(S.weights).sort((a, b) => a.id < b.id ? -1 : 1);
  return '<h1>Progreso</h1>' + exSec +
    '<section class="card"><h3>Series por músculo, últimos 7 días</h3>' + (Object.keys(mus).length ? '<div class="mbars">' + MUSC.filter(m => mus[m]).map(m => '<div class="r"><span>' + m + '</span><div class="bar"><i style="width:' + mus[m] / mMax * 100 + '%;background:var(--acc)"></i></div><b>' + mus[m] + '</b></div>').join('') + '</div>' : '<p class="empty">Sin series esta semana.</p>') + '</section>' +
    '<section class="card"><div class="row between"><h3>Peso corporal</h3><button class="btn sm" data-a="addWeight">Anotar</button></div>' + lineChart('peso', wl.map(w => ({ x: parseD(w.id).getTime(), y: num(w.kg) }))) + (wl.length ? '<p class="mut sm">Último: ' + fmtKg(wl[wl.length - 1].kg) + ' kg · ' + wl.length + ' registros</p>' : '') + '</section>' +
    measCard() +
    '<section class="card"><h3>Constancia, 12 semanas</h3><div class="cal" style="grid-auto-flow:column;grid-template-rows:repeat(7,1fr);grid-template-columns:none">' + cal + '</div></section>' +
    '<section class="card"><h3>Historial (' + ws.length + ')</h3>' + wkRows(ws) + '</section>';
}

function vPerfil() {
  const g = S.profile.goals;
  return '<h1>Perfil</h1>' +
    '<section class="card"><div class="row between"><h3>Metas diarias</h3><button class="btn sm" data-a="calc">Calcular</button></div><div class="grid2">' +
    [['kcal', 'Calorías (kcal)'], ['p', 'Proteína (g)'], ['c', 'Carbohidratos (g)'], ['f', 'Grasa (g)']].map(([k, l]) => '<label class="field"><span>' + l + '</span><input id="goal-' + k + '" inputmode="decimal" data-f="goal" data-k="' + k + '" value="' + esc(g[k]) + '"></label>').join('') +
    '<label class="field"><span>Agua (vasos)</span><input id="goal-water" inputmode="numeric" data-f="water" value="' + esc(S.profile.water) + '"></label><label class="field"><span>Descanso por defecto (s)</span><input id="goal-rest" inputmode="numeric" data-f="rest" value="' + esc(S.profile.rest) + '"></label></div></section>' +
    '<section class="card"><h3>Comidas del día</h3><input id="meals" data-f="meals" value="' + esc(S.profile.meals.join(', ')) + '" aria-label="Nombres de comidas separados por coma"><p class="mut xs">Sepáralas con comas. Puedes poner las que quieras.</p></section>' +
    '<section class="card"><h3>Herramientas</h3><div class="grid2"><button class="btn" data-a="tool" data-t="discos">Discos por lado</button><button class="btn" data-a="tool" data-t="calent">Calentamiento</button><button class="btn" data-a="tool" data-t="rm">1RM estimado</button><button class="btn" data-a="exLib">Mis ejercicios</button></div></section>' +
    '<section class="card"><h3>Mis alimentos</h3>' + (Object.keys(S.foods).length ? '<div class="list">' + Object.values(S.foods).map(f => '<div class="item"><div class="t"><b>' + esc(f.n) + fIc(f.n) + '</b><span class="mut sm">' + r0(f.k) + ' kcal · P ' + r1(f.p) + ' · C ' + r1(f.c) + ' · G ' + r1(f.f) + ' por 100 g</span></div><button class="ico mt-hold v" data-ms="900" data-hold="delFood" data-id="' + esc(f.id) + '" aria-label="Borrar alimento">✕</button></div>').join('') + '</div>' : '<p class="empty">Los alimentos que crees aparecerán aquí.</p>') + '<button class="btn" data-a="newFood">Crear alimento</button></section>' +
    '<section class="card"><h3>Tus datos</h3><p class="sm">' + (mode === 'db' ? 'Se guardan en tu cuenta de Claude: los ves en cualquier dispositivo donde abras esta app con tu cuenta. Nadie más los ve.' : mode === 'local' ? 'Se guardan solo en este celular: nadie más los ve, ni siquiera quien hizo la app. Descarga un respaldo de vez en cuando para no perderlos si cambias de celular o borras el navegador.' : 'Conectando con tu cuenta…') + '</p>' +
    (pending.length && mode === 'db' ? '<p class="mut xs">' + pending.length + ' cambio(s) esperando subir.</p>' : '') +
    (STANDALONE && instEv ? '<div class="row"><button class="btn grow pri" data-a="installApp">Instalar Forja en este celular</button></div>' : '') + (STANDALONE ? '<div class="row"><button class="btn grow" data-a="backupFile">Descargar respaldo</button><label class="btn grow">Restaurar archivo<input type="file" accept="application/json,.json" data-f="restoreFile" class="hide"></label></div>' : '') + '<div class="row"><button class="btn grow" data-a="backup">Copiar respaldo</button><button class="btn grow" data-a="restore">Restaurar</button></div></section>' +
    '<p class="mut xs" style="text-align:center">Forja · gratis, sin límites de rutinas ni historial.</p>';
}

/* ---------- entreno activo ---------- */
function persistActive() { ls.set(LA, S.active); }
function newSet(kind, prev) { return { t: prev?.t === 'c' ? 'c' : 'n', kg: '', reps: '', sec: '', min: '', km: '', done: false }; }
function startWorkout(r) {
  if (S.active) { toast('Ya tienes un entreno en curso.'); openWk(); return; }
  S.active = { id: uid(), name: r ? r.name : 'Entreno libre', routineId: r?.id || null, start: Date.now(), ex: [] };
  if (r) r.ex.forEach(e => { const prev = lastSets(e.eid) || []; const n = Math.max(1, +e.sets || 1); S.active.ex.push({ eid: e.eid, rest: +e.rest || S.profile.rest, note: '', target: e.reps || '', sets: Array.from({ length: n }, (_, i) => ({ ...newSet(), t: prev[i]?.t === 'c' ? 'c' : 'n' })) }); });
  persistActive(); openWk();
}
function openWk() { const w = $('#wk'); w.hidden = false; document.body.style.overflow = 'hidden'; renderWk(); miniBar(); }
function closeWk() { $('#wk').hidden = true; document.body.style.overflow = ''; render(); }
function renderWk() {
  const a = S.active, w = $('#wk'); if (!a) { w.hidden = true; return; }
  const st = w.scrollTop;
  w.innerHTML = '<div class="wkh"><button class="ico" data-a="minWk" aria-label="Minimizar">⌄</button><input id="wk-name" data-f="wkname" value="' + esc(a.name) + '" aria-label="Nombre del entreno"><span class="time" data-live="wk">' + dur(Date.now() - a.start) + '</span><button class="btn pri sm" data-a="finish">Terminar</button></div>' +
    '<div class="wkb">' + a.ex.map((e, ei) => exCard(e, ei)).join('') +
    '<button class="btn pri blk" data-a="pickEx" data-for="wk">+ Añadir ejercicio</button><button class="btn dang blk" data-a="discard">Descartar entreno</button></div>' + restBar();
  w.scrollTop = st;
}
function exCard(e, ei) {
  const ex = exById(e.eid), prev = lastSets(e.eid, S.active.start) || [], k = ex.k;
  let nN = 0;
  const hd = k === 't' ? '<div class="set t3 hd"><span>Serie</span><span>Anterior</span><span>Segundos</span><span>✓</span></div>'
    : '<div class="set hd"><span>Serie</span><span>Anterior</span><span>' + (k === 'c' ? 'Min' : k === 'b' ? '+kg' : 'kg') + '</span><span>' + (k === 'c' ? 'Km' : 'Reps') + '</span><span>✓</span></div>';
  const rows = e.sets.map((s, si) => {
    const lab = s.t === 'c' ? 'C' : s.t === 'f' ? 'F' : s.t === 'd' ? 'D' : ++nN;
    const p = prev[si], ph = f => p && p[f] ? ' placeholder="' + esc(p[f]) + '"' : '';
    const inp = (f, extra = '') => '<input id="s-' + ei + '-' + si + '-' + f + '" inputmode="decimal" data-f="set" data-ei="' + ei + '" data-si="' + si + '" data-k="' + f + '" value="' + esc(s[f]) + '"' + ph(f) + extra + ' aria-label="' + f + ' serie ' + (si + 1) + '">';
    const mid = k === 't' ? inp('sec') : k === 'c' ? inp('min') + inp('km') : inp('kg') + inp('reps');
    const jd = justDone === ei + '-' + si; if (jd) justDone = '';
    return '<div class="set' + (k === 't' ? ' t3' : '') + (s.done ? ' done' : '') + (jd ? ' just' : '') + '"><button class="ty ' + (s.t !== 'n' ? s.t : '') + '" data-a="stype" data-ei="' + ei + '" data-si="' + si + '" aria-label="Tipo de serie">' + lab + '</button><span class="prev">' + esc(prevTxt(k, p)) + '</span>' + mid + '<button class="ck" data-a="done" data-ei="' + ei + '" data-si="' + si + '" aria-label="Marcar serie">✓</button></div>';
  }).join('');
  return '<div class="excard"><div class="row between" style="flex-wrap:nowrap"><button class="nm" data-a="exInfo" data-id="' + esc(e.eid) + '">' + esc(ex.n) + exIc(ex) + '</button><button class="ico" data-a="exMenu" data-ei="' + ei + '" aria-label="Opciones del ejercicio">⋯</button></div>' +
    '<div class="row mut xs" style="gap:6px">' + (e.target ? '<span class="tag">Meta: ' + esc(e.target) + '</span>' : '') + suggest(e) + '<span class="tag">Descanso ' + (e.rest ? dur(e.rest * 1000) : 'apagado') + '</span><span>' + esc(ex.m) + '</span></div>' +
    '<input id="note-' + ei + '" data-f="exnote" data-ei="' + ei + '" value="' + esc(e.note) + '" placeholder="Nota (opcional)" style="padding:8px 10px;font-size:14px">' +
    '<div class="sets">' + hd + rows + '</div><button class="btn sm" data-a="addSet" data-ei="' + ei + '">+ Serie</button></div>';
}
/* descanso */
let rest = null, audio = null, justDone = '';
function restBar() {
  if (!rest) return '';
  const left = rest.end - Date.now();
  return '<div class="restbar"><i class="prog" style="width:' + Math.max(0, left / rest.total * 100) + '%"></i><span class="t" data-live="rest">' + dur(left) + '</span><button data-a="restAdj" data-n="-15">−15</button><button data-a="restAdj" data-n="15">+15</button><button data-a="restSkip">Saltar</button></div>';
}
function startRest(sec) {
  if (!sec) return;
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); } catch { }
  rest = { end: Date.now() + sec * 1000, total: sec * 1000 }; renderWk();
}
function beep() {
  try { if (!audio) return; [0, .25, .5].forEach(t => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = .15; o.connect(g); g.connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + .15); }); } catch { }
  try { navigator.vibrate?.([200, 100, 200]); } catch { }
}
setInterval(() => {
  if (S.active) $$('[data-live=wk]').forEach(el => el.textContent = dur(Date.now() - S.active.start));
  if (rest) {
    const left = rest.end - Date.now();
    if (left <= 0) { rest = null; beep(); toast('Descanso terminado'); if (!$('#wk').hidden) renderWk(); }
    else { const el = $('[data-live=rest]'); if (el) el.textContent = dur(left); const p = $('.restbar .prog'); if (p) p.style.width = (left / rest.total * 100) + '%'; }
  }
}, 500);

function finishWorkout() {
  const a = S.active;
  const doneSets = a.ex.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
  const undone = a.ex.reduce((n, e) => n + e.sets.filter(s => !s.done).length, 0);
  if (!doneSets) { sheet('Terminar entreno', '<p>No marcaste ninguna serie. Marca con ✓ las series que hiciste, o descarta el entreno.</p><button class="btn blk" data-a="close">Seguir entrenando</button><button class="btn dang blk" data-a="discardOk">Descartar entreno</button>'); return; }
  sheet('Terminar entreno', '<p>' + doneSets + ' series hechas' + (undone ? ', ' + undone + ' sin marcar (no se guardarán)' : '') + ' · ' + dur(Date.now() - a.start) + '.</p><button class="btn pri blk" data-a="finishOk">Guardar entreno</button><button class="btn blk" data-a="close">Seguir entrenando</button>');
}
function finishOk() {
  const a = S.active, w = { id: a.id, name: a.name || 'Entreno', routineId: a.routineId, start: a.start, end: Date.now(), ex: [], prs: [] };
  a.ex.forEach(e => {
    const ex = exById(e.eid), sets = e.sets.filter(s => s.done).map(s => { const o = { t: s.t }; ['kg', 'reps', 'sec', 'min', 'km'].forEach(f => { if (s[f] !== '' && s[f] != null) o[f] = num(s[f]); }); return o; });
    if (!sets.length) return;
    w.ex.push({ eid: e.eid, note: e.note || '', sets });
    const b = bests(e.eid, a.start); if (!b.n) return;
    let rm = 0, kg = 0, vol = 0, sec = 0, reps = 0;
    sets.forEach(s => { if (s.t === 'c') return; rm = Math.max(rm, e1rm(s.kg || 0, s.reps || 0)); kg = Math.max(kg, s.kg || 0); vol = Math.max(vol, (s.kg || 0) * (s.reps || 0)); sec = Math.max(sec, s.sec || 0); reps = Math.max(reps, s.reps || 0); });
    if (ex.k === 'w' || ex.k === 'b') {
      if (kg > b.kg && kg > 0) w.prs.push({ eid: e.eid, k: 'Mayor peso', v: fmtKg(kg) + ' kg' });
      if (rm > b.rm + 0.05 && rm > 0) w.prs.push({ eid: e.eid, k: '1RM estimado', v: fmtKg(rm) + ' kg' });
      else if (vol > b.vol && vol > 0) w.prs.push({ eid: e.eid, k: 'Mejor serie', v: r0(vol) + ' kg×reps' });
      if (ex.k === 'b' && !kg && reps > b.reps) w.prs.push({ eid: e.eid, k: 'Más repeticiones', v: reps + ' reps' });
    }
    if (ex.k === 't' && sec > b.sec) w.prs.push({ eid: e.eid, k: 'Mejor tiempo', v: sec + ' s' });
  });
  S.active = null; rest = null; persistActive(); closeSheet();
  $('#wk').hidden = true; document.body.style.overflow = '';
  save('workouts', w);
  sheet('Entreno guardado', '<div class="stats"><div class="stat"><b>' + dur(w.end - w.start) + '</b><span>duración</span></div><div class="stat"><b>' + wkSets(w) + '</b><span>series</span></div><div class="stat"><b>' + r0(wkVolume(w)) + '</b><span>kg de volumen</span></div></div>' +
    (w.prs.length ? '<h3>Récords nuevos</h3><div class="list">' + w.prs.map(p => '<div class="item"><div class="t"><b>' + esc(exById(p.eid).n) + exIc(exById(p.eid)) + '</b><span class="mut sm">' + esc(p.k) + '</span></div><span class="tag pr">' + esc(p.v) + '</span></div>').join('') + '</div>' : '<p class="mut sm">Sin récords nuevos esta vez. La constancia también cuenta.</p>') +
    (!w.routineId ? '<button class="btn blk" data-a="wkToRoutine" data-id="' + esc(w.id) + '">Guardar como rutina</button>' : '') + '<button class="btn pri blk" data-a="close">Listo</button>');
}

/* ---------- selector de ejercicios ---------- */
let pickState = null;
function pickEx(target) {
  pickState = { target, sel: [], q: '', m: '' };
  const s = sheet('Añadir ejercicios', '<input id="pick-q" data-f="pickq" placeholder="Buscar ejercicio" autofocus autocomplete="off"><div class="chips" id="pick-m"></div><div id="pick-list"></div><div style="position:sticky;bottom:0;background:var(--bg);padding-top:8px;display:grid;gap:8px"><button class="btn pri blk" data-a="pickOk" id="pick-ok" disabled>Añadir</button><button class="btn ghost" data-a="newEx">Crear ejercicio propio</button></div>', { onClose: () => { pickState = null; } });
  renderPick();
  return s;
}
function renderPick() {
  if (!pickState) return;
  $('#pick-m').innerHTML = ['', ...MUSC].map(m => '<button class="chip' + (pickState.m === m ? ' on' : '') + '" data-a="pickM" data-m="' + esc(m) + '">' + (m || 'Todos') + '</button>').join('');
  const q = norm(pickState.q);
  const list = allEx().filter(e => (!pickState.m || e.m === pickState.m) && (!q || norm(e.n + ' ' + e.m + ' ' + e.e).includes(q)));
  $('#pick-list').innerHTML = list.length ? list.map(e => { const on = pickState.sel.includes(e.id); return '<button class="pick' + (on ? ' on' : '') + '" data-a="pickT" data-id="' + esc(e.id) + '"><span class="t"><b>' + esc(e.n) + exIc(e) + '</b><span class="mut sm">' + esc(e.m) + ' · ' + esc(e.e) + '</span></span><span class="box">' + (on ? '✓' : '') + '</span></button>'; }).join('') : '<p class="empty">No hay ejercicios con ese nombre. Créalo abajo.</p>';
  const b = $('#pick-ok'); b.disabled = !pickState.sel.length; b.textContent = pickState.sel.length ? 'Añadir ' + pickState.sel.length : 'Añadir';
}

/* ---------- editor de rutina ---------- */
let rEdit = null;
function editRoutine(id) {
  rEdit = id && S.routines[id] ? clone(S.routines[id]) : { id: uid(), name: '', ex: [], order: Object.keys(S.routines).length };
  sheet(id ? 'Editar rutina' : 'Nueva rutina', '<input id="r-name" data-f="rname" placeholder="Nombre, por ejemplo: Empuje" value="' + esc(rEdit.name) + '"><div id="r-list"></div><button class="btn blk" data-a="pickEx" data-for="routine">+ Añadir ejercicios</button><button class="btn pri blk" data-a="rSave">Guardar rutina</button>', { onClose: () => { rEdit = null; } });
  renderREdit();
}
function renderREdit() {
  const el = $('#r-list'); if (!el || !rEdit) return;
  el.innerHTML = rEdit.ex.length ? rEdit.ex.map((e, i) => '<div class="card" style="background:var(--card);padding:12px;gap:8px"><div class="row between" style="flex-wrap:nowrap"><b>' + esc(exById(e.eid).n) + exIc(exById(e.eid)) + '</b><div class="row" style="gap:0;flex-wrap:nowrap"><button class="ico" data-a="rMove" data-i="' + i + '" data-n="-1" aria-label="Subir">↑</button><button class="ico" data-a="rMove" data-i="' + i + '" data-n="1" aria-label="Bajar">↓</button><button class="ico" data-a="rDel" data-i="' + i + '" aria-label="Quitar">✕</button></div></div><div class="grid4" style="grid-template-columns:repeat(3,minmax(0,1fr))"><label class="field"><span>Series</span><input id="r-' + i + '-sets" inputmode="numeric" data-f="rex" data-i="' + i + '" data-k="sets" value="' + esc(e.sets) + '"></label><label class="field"><span>Reps meta</span><input id="r-' + i + '-reps" data-f="rex" data-i="' + i + '" data-k="reps" value="' + esc(e.reps) + '"></label><label class="field"><span>Descanso (s)</span><input id="r-' + i + '-rest" inputmode="numeric" data-f="rex" data-i="' + i + '" data-k="rest" value="' + esc(e.rest) + '"></label></div></div>').join('') : '<p class="empty">Añade los ejercicios de esta rutina.</p>';
}

/* ---------- comida: hoja de añadir ---------- */
let fState = null;
function addFoodSheet(meal) {
  const meals = S.profile.meals;
  if (!meal) { const h = new Date().getHours(); meal = h < 11 ? meals[0] : h < 16 ? meals[1] || meals[0] : h < 22 ? meals[2] || meals[0] : meals[3] || meals[0]; }
  fState = { meal, tab: 'buscar', q: '', photo: null, photoBlob: null, ai: null, busy: false, hint: '' };
  sheet('Añadir comida', '<select id="f-meal" data-f="fmeal" aria-label="Comida">' + [...new Set([...meals, meal])].map(m => '<option' + (m === meal ? ' selected' : '') + '>' + esc(m) + '</option>').join('') + '</select><div class="seg" id="f-seg"></div><div id="f-body" style="display:grid;gap:12px"></div>', { onClose: () => { if (fState?.photo) URL.revokeObjectURL(fState.photo); fState = null; } });
  renderFood();
}
function renderFood() {
  if (!fState) return;
  $('#f-seg').innerHTML = [['buscar', 'Buscar'], ['foto', 'Plato'], ['etiqueta', 'Etiqueta'], ['manual', 'Manual']].map(([k, l]) => '<button class="' + (fState.tab === k ? 'on' : '') + '" data-a="ftab" data-t="' + k + '">' + l + '</button>').join('');
  const b = $('#f-body');
  if (fState.tab === 'buscar') {
    b.innerHTML = '<input id="f-q" data-f="fq" placeholder="Buscar: arroz, huevo, pollo…" autocomplete="off" value="' + esc(fState.q) + '"><div id="f-res"></div>';
    renderFoodRes(); setTimeout(() => $('#f-q')?.focus(), 60);
  } else if (fState.tab === 'foto') {
    b.innerHTML = fState.photo
      ? '<img class="photo" alt="Foto del plato" src="' + esc(fState.photo) + '"><input id="f-hint" data-f="fhint" placeholder="Detalle que no se ve (opcional): con arroz debajo, 2 huevos…" value="' + esc(fState.hint) + '"><div id="f-ai"></div>'
      : '<div class="drop"><b>Foto del plato</b><span class="mut sm">Claude estima qué hay y sus calorías. Tú lo revisas antes de guardar.</span>' + photoBtns('fphoto') + '</div>';
    if (fState.photo) renderAi();
  } else if (fState.tab === 'etiqueta') {
    b.innerHTML = fState.lphoto
      ? '<img class="photo" alt="Foto de la etiqueta" src="' + esc(fState.lphoto) + '"><div id="f-lab"></div>'
      : '<div class="drop"><b>Foto de la tabla nutricional</b><span class="mut sm">Toma la foto de frente y con buena luz. Claude lee los valores y los guarda en tus alimentos.</span>' + photoBtns('flabel') + '</div>';
    if (fState.lphoto) renderLabel();
  } else {
    b.innerHTML = '<input id="m-n" placeholder="Nombre" data-f="noop"><div class="grid2"><label class="field"><span>Calorías (kcal)</span><input id="m-k" inputmode="decimal"></label><label class="field"><span>Proteína (g)</span><input id="m-p" inputmode="decimal"></label><label class="field"><span>Carbohidratos (g)</span><input id="m-c" inputmode="decimal"></label><label class="field"><span>Grasa (g)</span><input id="m-f" inputmode="decimal"></label></div><button class="btn pri blk" data-a="manualAdd">Añadir</button>';
  }
}
function recents() {
  const seen = new Set(), out = [];
  for (let i = 0; i < 30 && out.length < 8; i++) {
    const dd = day(addDays(today(), -i));
    for (const it of dd.items.slice().reverse()) { if (it.per && !seen.has(it.name)) { seen.add(it.name); out.push({ id: 'rec-' + it.id, n: it.name, k: it.per.k, p: it.per.p, c: it.per.c, f: it.per.f, u: it.u || '', ug: it.ug || it.q || 100, rec: 1 }); } }
  }
  return out;
}
let resCache = [];
function renderFoodRes() {
  const el = $('#f-res'); if (!el) return;
  const q = norm(fState.q);
  const list = q ? allFoods().filter(f => norm(f.n).includes(q)).slice(0, 30) : recents().concat(allFoods().slice(0, 14));
  resCache = list;
  el.innerHTML = (!q && recents().length ? '<p class="mut xs">Recientes y comunes</p>' : '') + (list.length ? list.map((f, i) => '<button class="pick" data-a="foodPick" data-i="' + i + '"><span class="t"><b>' + esc(f.n) + fIc(f.n) + '</b><span class="mut sm">' + r0(f.k * (f.ug || 100) / 100) + ' kcal · ' + esc(f.u || '100 g') + (f.ug ? ' (' + f.ug + ' g)' : '') + (f.mine ? ' · mío' : '') + '</span></span><span class="box" style="border:0;color:var(--acc2);font-size:22px">+</span></button>').join('') : '<p class="empty">No está en la base.</p>') +
    (q ? '<div class="card" style="padding:12px;background:var(--soft)"><p class="sm">¿No lo encuentras? Pide a Claude que estime “' + esc(fState.q) + '”.</p><button class="btn blk" data-a="aiText">Estimar con Claude</button><div id="f-ai"></div></div>' : '');
  if (q && fState.ai) renderAi();
}
function portionSheet(f) {
  const ug = f.ug || 100;
  const s = sheet(f.n, '<p class="mut sm">Por 100 g: ' + r0(f.k) + ' kcal · P ' + r1(f.p) + ' · C ' + r1(f.c) + ' · G ' + r1(f.f) + (f.mine || f.rec ? '' : ' (aproximado)') + '</p>' +
    '<div class="grid2"><label class="field"><span>Porciones (' + esc(f.u || '100 g') + ')</span><input id="po-n" inputmode="decimal" value="1" data-f="poN"></label><label class="field"><span>Gramos</span><input id="po-g" inputmode="decimal" value="' + ug + '" data-f="poG"></label></div><p class="big" id="po-k">' + r0(f.k * ug / 100) + ' kcal</p><button class="btn pri blk" data-a="poAdd">Añadir a ' + esc(fState?.meal || '') + '</button>');
  s._food = f;
}
function itemFrom(f, q, extra = {}) { const sc = scale(f, q); return { id: uid(), meal: fState.meal, name: f.n, q: r0(q), ...sc, per: { k: f.k, p: f.p, c: f.c, f: f.f }, u: f.u || '', ug: f.ug || 0, src: f.mine ? 'propio' : 'base', ...extra }; }

/* Claude: estimar desde foto o texto */
const AI_FMT = 'Devuelve SOLO un objeto JSON con esta forma exacta: {"plato":"nombre corto","items":[{"nombre":"alimento","gramos":número,"kcal":número,"proteina":número,"carbohidratos":número,"grasa":número}],"confianza":"alta|media|baja","nota":"una frase breve sobre qué puede variar"}. Usa valores nutricionales estándar y aproximados para la porción indicada. Números sin unidades. Responde en español.';
async function aiRun(kind) {
  const sample = await useCap('sample');
  if (!sample) { fState.ai = { err: NOAI }; renderAi(); return; }
  fState.busy = true; fState.ai = null; renderAi();
  try {
    let res;
    if (kind === 'foto') {
      const lim = await sample.limits?.().catch(() => null);
      if (lim && !lim.images) throw { message: 'En esta vista Claude no puede ver imágenes. Usa la búsqueda o el registro manual.' };
      res = await sample.json('Eres un asistente de nutrición. Mira la foto y estima los alimentos del plato y su porción en gramos. El usuario vive en Perú, así que puede ser comida peruana casera o de menú.' + (fState.hint ? ' Detalle que da el usuario: "' + fState.hint.slice(0, 200) + '".' : '') + ' Si no ves comida, deja items vacío y explícalo en nota. ' + AI_FMT, { images: [fState.photoBlob], modelTier: 'default' });
    } else {
      res = await sample.json('Eres un asistente de nutrición. Estima los valores nutricionales de lo que el usuario comió: "' + fState.q.slice(0, 200) + '". Si no dice cantidad, asume una porción típica en Perú y dila en gramos. ' + AI_FMT, { modelTier: 'default' });
    }
    const items = Array.isArray(res?.items) ? res.items.slice(0, 12).map(x => {
      const g = Math.min(3000, Math.max(0, num(x.gramos))), kc = Math.min(6000, Math.max(0, num(x.kcal))), p = Math.max(0, num(x.proteina)), c = Math.max(0, num(x.carbohidratos)), f = Math.max(0, num(x.grasa));
      return { on: true, n: String(x.nombre || 'Alimento').slice(0, 80), q: r0(g), g0: g || 100, k0: kc, p0: p, c0: c, f0: f, kcal: r0(kc), p: r1(p), c: r1(c), f: r1(f) };
    }) : [];
    fState.ai = { plato: String(res?.plato || '').slice(0, 80), conf: String(res?.confianza || '').slice(0, 10), nota: String(res?.nota || '').slice(0, 240), items };
  } catch (e) {
    fState.ai = { err: e?.code === 'not_granted' ? 'No diste permiso para usar a Claude. Puedes registrar a mano.' : e?.code === 'rate_limited' ? 'Claude está ocupado. Intenta en un momento.' : (e?.message || 'No se pudo estimar. Intenta de nuevo o regístralo a mano.') };
  }
  fState.busy = false; renderAi();
}
/* visor de calorías: foto + total + desglose + porciones */
let vState = null, visorCtx = 'ai';
const V = () => visorCtx === 'saved' ? vState : fState?.ai;
function setQ(i, q) { if (i.fixed) return; q = Math.max(0, Math.min(3000, q)); const r = q / (i.g0 || 100); i.q = r0(q); i.kcal = r0(i.k0 * r); i.p = r1(i.p0 * r); i.c = r1(i.c0 * r); i.f = r1(i.f0 * r); }
function vTot(v) { const t = { kcal: 0, p: 0, c: 0, f: 0 }; v.items.forEach(i => { if (i.on === false) return; t.kcal += num(i.kcal); t.p += num(i.p); t.c += num(i.c); t.f += num(i.f); }); return t; }
function visorHTML(v) {
  const t = vTot(v), mk = t.p * 4 + t.c * 4 + t.f * 9 || 1, max = Math.max(1, ...v.items.map(i => num(i.kcal)));
  const pc = x => Math.round(x / mk * 100);
  const head = '<div class="vk"><span class="tag est">aprox.</span><b id="v-tot">' + r0(t.kcal) + '</b><span>kcal</span></div><p class="vt">' + esc(v.plato || 'Tu plato') + (v.conf ? ' · confianza ' + esc(v.conf) : '') + '</p>';
  return (v.photo ? '<div class="vph"><img alt="Foto del plato" src="' + esc(v.photo) + '"><div class="vov">' + head + '</div></div>' : '<div class="vph none"><div class="vov">' + head + '</div></div>') +
    '<div class="vmac"><div class="mstack"><i style="flex:' + (t.p * 4) + ';background:var(--pro)"></i><i style="flex:' + (t.c * 4) + ';background:var(--car)"></i><i style="flex:' + (t.f * 9) + ';background:var(--fat)"></i></div>' +
    '<div class="stats"><div class="stat"><b style="color:var(--pro)">' + r0(t.p) + ' g</b><span>proteína · ' + pc(t.p * 4) + ' %</span></div><div class="stat"><b style="color:var(--car)">' + r0(t.c) + ' g</b><span>carbohidratos · ' + pc(t.c * 4) + ' %</span></div><div class="stat"><b style="color:var(--fat)">' + r0(t.f) + ' g</b><span>grasa · ' + pc(t.f * 9) + ' %</span></div></div></div>' +
    (v.nota ? '<p class="mut sm">' + esc(v.nota) + '</p>' : '') +
    '<div class="vlist">' + v.items.map((i, k) => '<div class="vit' + (i.on === false ? ' off' : '') + '">' +
      '<div class="row between" style="flex-wrap:nowrap;gap:8px">' + (v.toggle ? '<button class="vchk' + (i.on !== false ? ' on' : '') + '" data-a="aiTog" data-i="' + k + '" aria-label="Incluir ' + esc(i.n) + '">' + (i.on !== false ? '✓' : '') + '</button>' : '') +
      (v.rename ? '<input class="vname" id="vn-' + k + '" data-f="vname" data-i="' + k + '" value="' + esc(i.n) + '" aria-label="Nombre del alimento">' + fIc(i.n) : '<b class="grow">' + esc(i.n) + fIc(i.n) + '</b>') +
      '<span class="kc" id="vk-' + k + '">' + r0(i.kcal) + ' kcal</span></div>' +
      '<div class="bar"><i id="vb-' + k + '" style="width:' + (num(i.kcal) / max * 100) + '%;background:var(--acc)"></i></div>' +
      '<div class="row between" style="flex-wrap:nowrap"><span class="mut xs" id="vm-' + k + '">P ' + r1(i.p) + ' · C ' + r1(i.c) + ' · G ' + r1(i.f) + '</span>' +
      (i.fixed ? '<span class="mut xs">porción fija</span>' : '<div class="qctl"><button data-a="vStep" data-i="' + k + '" data-n="-1" aria-label="Menos porción">−</button><input id="vq-' + k + '" inputmode="decimal" data-f="vq" data-i="' + k + '" value="' + esc(i.q) + '" aria-label="Gramos de ' + esc(i.n) + '"><span class="mut xs">g</span><button data-a="vStep" data-i="' + k + '" data-n="1" aria-label="Más porción">+</button></div>') +
      '</div></div>').join('') + '</div>' +
    '<p class="mut xs">Estimación aproximada hecha por Claude. Corrige los gramos si conoces la porción; las calorías y macros se recalculan.</p>';
}
function renderVisor() {
  const v = V(), el = $('#visor'); if (!v || !el) return;
  const first = !el.dataset.done; el.innerHTML = visorHTML(v); if (first) { el.dataset.done = 1; countUp($('#v-tot'), vTot(v).kcal); }
  const b = $('#ai-add'); if (b && visorCtx === 'ai') b.textContent = 'Añadir ' + r0(vTot(v).kcal) + ' kcal a ' + fState.meal;
}
function visorNums() { // actualiza números sin redibujar (mientras escribe)
  const v = V(); if (!v) return; const t = vTot(v), max = Math.max(1, ...v.items.map(i => num(i.kcal)));
  const tt = $('#v-tot'); if (tt) tt.textContent = r0(t.kcal);
  v.items.forEach((i, k) => { const a = $('#vk-' + k), m = $('#vm-' + k), b = $('#vb-' + k); if (a) a.textContent = r0(i.kcal) + ' kcal'; if (m) m.textContent = 'P ' + r1(i.p) + ' · C ' + r1(i.c) + ' · G ' + r1(i.f); if (b) b.style.width = (num(i.kcal) / max * 100) + '%'; });
  const b = $('#ai-add'); if (b && visorCtx === 'ai') b.textContent = 'Añadir ' + r0(t.kcal) + ' kcal a ' + fState.meal;
}
function openGroup(grp) {
  const dd = day(foodDate), its = dd.items.filter(i => i.grp === grp); if (!its.length) return;
  const ph = its.find(i => i.photo)?.photo;
  vState = { grp, plato: its[0].plato || its.map(i => i.name).join(', '), photo: ph ? blobUrl(ph) : null, items: its.map(i => i.per && num(i.q) ? { id: i.id, n: i.name, q: r0(i.q), g0: 100, k0: i.per.k, p0: i.per.p, c0: i.per.c, f0: i.per.f, kcal: i.kcal, p: i.p, c: i.c, f: i.f } : { id: i.id, n: i.name, q: i.q, fixed: true, kcal: i.kcal, p: i.p, c: i.c, f: i.f }) };
  visorCtx = 'saved';
  sheet(vState.plato.slice(0, 40), '<div id="visor" style="display:grid;gap:12px"></div><button class="btn pri blk" data-a="grpSave">Guardar porciones</button><button class="btn dang blk" data-a="grpDel">Quitar este plato</button>', { onClose: () => { vState = null; visorCtx = 'ai'; } });
  renderVisor();
}

function renderAi() {
  const el = $('#f-ai'); if (!el || !fState) return;
  const a = fState.ai;
  if (fState.busy) { el.innerHTML = '<p class="row mut sm"><span class="spin"></span> Claude está estimando…</p>'; return; }
  if (!a) { el.innerHTML = fState.tab === 'foto' ? '<button class="btn pri blk" data-a="aiPhoto">Analizar con Claude</button>' + photoBtns('fphoto', 'Otra foto', 'Galería') : ''; return; }
  if (a.err) { el.innerHTML = '<p class="note">' + esc(a.err) + '</p>' + (fState.tab === 'foto' ? '<button class="btn blk" data-a="aiPhoto">Intentar de nuevo</button>' : ''); return; }
  visorCtx = 'ai'; a.toggle = true; a.rename = true; a.photo = fState.tab === 'foto' ? fState.photo : null;
  el.innerHTML = a.items.length ? '<div id="visor" style="display:grid;gap:12px"></div><button class="btn pri blk" data-a="aiAdd" id="ai-add">Añadir</button>' + (fState.tab === 'foto' ? photoBtns('fphoto', 'Otra foto', 'Galería') : '') : '<p class="note">' + esc(a.nota || 'No se reconoció comida en la foto.') + '</p>';
  if (a.items.length) renderVisor();
}
/* etiqueta nutricional */
async function labelRun() {
  const sample = await useCap('sample');
  if (!sample) { fState.lab = { err: NOAI.replace('regístralo con la búsqueda o a mano', 'crea el alimento a mano en Perfil') }; renderLabel(); return; }
  fState.lbusy = true; fState.lab = null; renderLabel();
  try {
    const lim = await sample.limits?.().catch(() => null);
    if (lim && !lim.images) throw { message: 'En esta vista Claude no puede ver imágenes.' };
    const r = await sample.json('Lee la tabla de información nutricional de esta foto de un envase. Devuelve SOLO JSON: {"nombre":"nombre del producto si se ve, si no un nombre corto","porcion_g":número o null,"por100":{"kcal":número,"proteina":número,"carbohidratos":número,"grasa":número},"legible":true|false,"nota":"frase breve"}. Si la tabla solo da valores por porción, conviértelos a 100 g usando el tamaño de la porción. Si no se lee bien, legible=false y explica en nota. No inventes números que no se ven.', { images: [fState.lblob], modelTier: 'default' });
    const p = r?.por100 || {};
    fState.lab = { ok: r?.legible !== false, n: String(r?.nombre || 'Producto').slice(0, 80), ug: Math.max(0, num(r?.porcion_g)) || 100, k: Math.max(0, num(p.kcal)), p: Math.max(0, num(p.proteina)), c: Math.max(0, num(p.carbohidratos)), f: Math.max(0, num(p.grasa)), nota: String(r?.nota || '').slice(0, 200) };
  } catch (e) { fState.lab = { err: e?.code === 'not_granted' ? 'No diste permiso para usar a Claude.' : e?.code === 'rate_limited' ? 'Claude está ocupado. Intenta en un momento.' : (e?.message || 'No se pudo leer la etiqueta.') }; }
  fState.lbusy = false; renderLabel();
}
function renderLabel() {
  const el = $('#f-lab'); if (!el || !fState) return;
  const L = fState.lab;
  if (fState.lbusy) { el.innerHTML = '<p class="row mut sm"><span class="spin"></span> Claude está leyendo la etiqueta…</p>'; return; }
  if (!L) { el.innerHTML = '<button class="btn pri blk" data-a="labRun">Leer etiqueta con Claude</button>' + photoBtns('flabel', 'Otra foto', 'Galería'); return; }
  if (L.err) { el.innerHTML = '<p class="note">' + esc(L.err) + '</p><button class="btn blk" data-a="labRun">Intentar de nuevo</button>'; return; }
  el.innerHTML = (L.ok ? '' : '<p class="note">La etiqueta no se leyó bien. Revisa los números con el envase.</p>') + (L.nota ? '<p class="mut sm">' + esc(L.nota) + '</p>' : '') +
    '<input id="lb-n" value="' + esc(L.n) + '" aria-label="Nombre del producto"><p class="mut xs">Valores por 100 g, tal como los leyó Claude. Compáralos con el envase.</p><div class="grid2">' +
    [['k', 'Calorías'], ['p', 'Proteína (g)'], ['c', 'Carbohidratos (g)'], ['f', 'Grasa (g)'], ['ug', 'Porción (g)']].map(([k, l]) => '<label class="field"><span>' + l + '</span><input id="lb-' + k + '" inputmode="decimal" value="' + esc(r1(L[k])) + '"></label>').join('') +
    '</div><button class="btn pri blk" data-a="labSave">Guardar y elegir porción</button>';
}

/* progresión sugerida: mira la última vez y la meta de reps */
function suggest(e) {
  const ex = exById(e.eid); if (ex.k !== 'w') return '';
  const prev = (lastSets(e.eid, S.active?.start ?? Infinity) || []).filter(s => s.t !== 'c' && num(s.reps));
  if (!prev.length) return '';
  const m = String(e.target || '').match(/(\d+)\s*[-–a]\s*(\d+)/), lo = m ? +m[1] : 0, hi = m ? +m[2] : 12;
  const kg = Math.max(...prev.map(s => num(s.kg))), top = prev.filter(s => num(s.kg) === kg), minR = Math.min(...top.map(s => num(s.reps)));
  if (!kg) return '';
  const inc = /barra|máquina/i.test(ex.e) && /Cuádriceps|Femorales|Glúteos|Espalda/.test(ex.m) ? 5 : 2.5;
  if (minR >= hi) return '<span class="tag sug">Sube a ' + fmtKg(kg + inc) + ' kg</span>';
  if (lo && minR < lo) return '<span class="tag sug">Mantén ' + fmtKg(kg) + ' kg y llega a ' + lo + ' reps</span>';
  return '<span class="tag sug">Con ' + fmtKg(kg) + ' kg busca +1 rep</span>';
}

/* plan de comidas de la semana con Claude */
const planDoc = () => S.plans.actual || null;
async function planRun() {
  const sample = await useCap('sample'), el = $('#plan-body');
  if (!sample) { if (el) el.innerHTML = '<p class="note">El plan de la semana con IA todavía no está activo en esta versión de Forja.</p>'; return; }
  if (el) el.innerHTML = '<p class="row mut sm"><span class="spin"></span> Claude está armando tu semana… puede tardar un poco.</p>';
  const g = S.profile.goals, meals = S.profile.meals;
  try {
    const r = await sample.json('Arma un menú de 7 días (lunes a domingo) para una persona en Huaraz, Perú, con comida peruana casera, fácil de cocinar y de ingredientes de mercado. Metas diarias aproximadas: ' + r0(g.kcal) + ' kcal, ' + r0(g.p) + ' g de proteína, ' + r0(g.c) + ' g de carbohidratos y ' + r0(g.f) + ' g de grasa. Comidas del día: ' + meals.join(', ') + '. Reutiliza ingredientes para no desperdiciar. No des consejos médicos ni suplementos. Devuelve SOLO JSON: {"dias":[{"dia":"Lunes","comidas":[{"comida":"' + meals[0] + '","plato":"nombre","gramos":número,"kcal":número,"proteina":número,"carbohidratos":número,"grasa":número}]}],"compras":[{"item":"alimento","cantidad":"para toda la semana, en kg, unidades o atados","seccion":"Carnes|Verduras|Frutas|Abarrotes|Lácteos y huevos|Otros"}]}. Valores aproximados estándar.', { modelTier: 'complex' });
    const dias = (Array.isArray(r?.dias) ? r.dias : []).slice(0, 7).map(d => ({ dia: String(d.dia || '').slice(0, 12), comidas: (Array.isArray(d.comidas) ? d.comidas : []).slice(0, 8).map(c => ({ comida: String(c.comida || '').slice(0, 30), plato: String(c.plato || '').slice(0, 90), q: r0(Math.max(0, num(c.gramos))), kcal: r0(Math.max(0, num(c.kcal))), p: r1(Math.max(0, num(c.proteina))), c: r1(Math.max(0, num(c.carbohidratos))), f: r1(Math.max(0, num(c.grasa))) })) }));
    const compras = (Array.isArray(r?.compras) ? r.compras : []).slice(0, 60).map((c, i) => ({ id: 'c' + i, item: String(c.item || '').slice(0, 60), cant: String(c.cantidad || '').slice(0, 40), sec: String(c.seccion || 'Otros').slice(0, 24), ok: false }));
    if (!dias.length) throw { message: 'Claude no devolvió un menú. Intenta de nuevo.' };
    save('plans', { id: 'actual', made: Date.now(), dias, compras });
    renderPlan();
  } catch (e) { if ($('#plan-body')) $('#plan-body').innerHTML = '<p class="note">' + esc(e?.code === 'rate_limited' ? 'Claude está ocupado. Intenta en un momento.' : e?.code === 'not_granted' ? 'No diste permiso para usar a Claude.' : (e?.message || 'No se pudo armar el menú.')) + '</p>'; }
}
let planTab = 'menu', planDay = 0;
function renderPlan() {
  const el = $('#plan-body'); if (!el) return; const P = planDoc();
  if (!P) { el.innerHTML = '<p class="sm">Claude arma 7 días de comida peruana casera con tus metas de Perfil (' + r0(S.profile.goals.kcal) + ' kcal) y la lista de compras para el mercado.</p><button class="btn pri blk" data-a="planGen">Armar mi semana</button><p class="mut xs">Las calorías del menú son aproximadas.</p>'; return; }
  const seg = '<div class="seg"><button class="' + (planTab === 'menu' ? 'on' : '') + '" data-a="planTab" data-t="menu">Menú</button><button class="' + (planTab === 'compras' ? 'on' : '') + '" data-a="planTab" data-t="compras">Compras</button></div>';
  if (planTab === 'menu') {
    const d = P.dias[planDay] || P.dias[0], tot = d.comidas.reduce((s, c) => s + num(c.kcal), 0);
    el.innerHTML = seg + '<div class="chips">' + P.dias.map((x, i) => '<button class="chip' + (i === planDay ? ' on' : '') + '" data-a="planDay" data-i="' + i + '">' + esc(x.dia.slice(0, 3)) + '</button>').join('') + '</div>' +
      '<div class="row between"><h3>' + esc(d.dia) + '</h3><span class="kc">≈ ' + r0(tot) + ' kcal</span></div><div class="list">' + d.comidas.map((c, i) => '<div class="item"><div class="t"><span class="mut xs">' + esc(c.comida) + '</span><b>' + esc(c.plato) + fIc(c.plato) + '</b><span class="mut sm">P ' + r0(c.p) + ' · C ' + r0(c.c) + ' · G ' + r0(c.f) + ' · ' + r0(c.kcal) + ' kcal</span></div><button class="btn sm" data-a="planLog" data-i="' + i + '">Registrar</button></div>').join('') + '</div>' +
      '<button class="btn ghost" data-a="planGen">Armar otra semana</button><p class="mut xs">Hecho el ' + esc(fmtTs(P.made)) + '. Valores aproximados.</p>';
  } else {
    const secs = [...new Set(P.compras.map(c => c.sec))], left = P.compras.filter(c => !c.ok).length;
    el.innerHTML = seg + '<p class="mut sm">' + left + ' de ' + P.compras.length + ' por comprar</p>' + secs.map(s => '<h3>' + esc(s) + '</h3><div class="list">' + P.compras.filter(c => c.sec === s).map(c => '<button class="pick' + (c.ok ? ' on' : '') + '" data-a="planBuy" data-id="' + esc(c.id) + '"><span class="box">' + (c.ok ? '✓' : '') + '</span><span class="t"><b' + (c.ok ? ' class="done-t"' : '') + '>' + esc(c.item) + fIc(c.item) + '</b><span class="mut sm">' + esc(c.cant) + '</span></span></button>').join('') + '</div>').join('');
  }
}

/* medidas y fotos de progreso */
const MEAS = [['cintura', 'Cintura'], ['pecho', 'Pecho'], ['brazo', 'Brazo'], ['cadera', 'Cadera'], ['muslo', 'Muslo']];
const measList = () => Object.values(S.measures).sort((a, b) => a.id < b.id ? -1 : 1);
let measKey = 'cintura';
function measCard() {
  const L = measList(), withV = L.filter(m => num(m[measKey])), first = withV[0], last = withV[withV.length - 1];
  const photos = L.filter(m => m.photo);
  return '<section class="card"><div class="row between"><h3>Medidas</h3><button class="btn sm" data-a="addMeas">Anotar</button></div>' +
    (L.length ? '<div class="chips">' + MEAS.map(([k, l]) => '<button class="chip' + (k === measKey ? ' on' : '') + '" data-a="measKey" data-k="' + k + '">' + l + '</button>').join('') + '</div>' +
      (last ? '<div class="stats"><div class="stat"><b>' + fmtKg(last[measKey]) + '</b><span>cm ahora</span></div><div class="stat"><b>' + (first === last ? '—' : (num(last[measKey]) - num(first[measKey]) > 0 ? '+' : '') + fmtKg(num(last[measKey]) - num(first[measKey]))) + '</b><span>cm desde el inicio</span></div><div class="stat"><b>' + withV.length + '</b><span>registros</span></div></div>' + lineChart('meas', withV.map(m => ({ x: parseD(m.id).getTime(), y: num(m[measKey]) }))) : '<p class="empty">Aún no anotas esta medida.</p>')
      : '<p class="empty">Anota tus medidas cada 2 a 4 semanas, a la misma hora. Muestran la recomposición mejor que la balanza.</p>') + '</section>' +
    '<section class="card"><div class="row between"><h3>Fotos de progreso</h3>' + (photos.length > 1 ? '<button class="btn sm" data-a="compare">Comparar</button>' : '') + '</div>' +
    (photos.length ? '<div class="pgrid">' + photos.slice(-9).reverse().map(m => '<button class="pg" data-a="viewPh" data-id="' + esc(m.id) + '"><img alt="Foto del ' + esc(fmtD(m.id)) + '" src="' + esc(blobUrl(m.photo)) + '" loading="lazy"><span>' + esc(fmtD(m.id)) + '</span></button>').join('') + '</div>' : '<p class="empty">Agrega una foto al anotar tus medidas para comparar el antes y el después. Solo la ves tú.</p>') + '</section>';
}

/* animación de números (sube hasta el valor) */
function countUp(el, to, ms = 550) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t0 = performance.now(), f = t => { const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3); el.textContent = r0(to * e); if (p < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}

async function shrink(file, max = 1280) {
  try {
    const img = await createImageBitmap(file);
    const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || file), 'image/jpeg', 0.82));
  } catch { return file; }
}

/* ---------- herramientas ---------- */
function toolSheet(t) {
  if (t === 'discos') sheet('Discos por lado', '<div class="grid2"><label class="field"><span>Peso total (kg)</span><input id="tl-kg" inputmode="decimal" data-f="tool" value="60"></label><label class="field"><span>Barra (kg)</span><select id="tl-bar" data-f="tool"><option>20</option><option>15</option><option>10</option></select></label></div><div id="tl-out" class="card" style="background:var(--card)"></div>');
  if (t === 'calent') sheet('Series de calentamiento', '<label class="field"><span>Peso de tu serie efectiva (kg)</span><input id="tl-kg" inputmode="decimal" data-f="tool" value="60"></label><div id="tl-out" class="card" style="background:var(--card)"></div>');
  if (t === 'rm') sheet('1RM estimado', '<div class="grid2"><label class="field"><span>Peso (kg)</span><input id="tl-kg" inputmode="decimal" data-f="tool" value="60"></label><label class="field"><span>Repeticiones</span><input id="tl-r" inputmode="numeric" data-f="tool" value="8"></label></div><div id="tl-out" class="card" style="background:var(--card)"></div>');
  topSheet()._tool = t; toolOut();
}
function toolOut() {
  const s = topSheet(), t = s?._tool, o = $('#tl-out', s); if (!o) return;
  const kg = num($('#tl-kg', s)?.value);
  if (t === 'discos') {
    const bar = num($('#tl-bar', s).value); let side = (kg - bar) / 2;
    if (side < 0) { o.innerHTML = '<p>El peso es menor que la barra.</p>'; return; }
    const pl = [25, 20, 15, 10, 5, 2.5, 1.25], out = [];
    pl.forEach(p => { while (side >= p - 1e-9) { out.push(p); side -= p; } });
    o.innerHTML = '<p class="mut sm">En cada lado</p><p class="big">' + (out.length ? out.map(fmtKg).join(' + ') : 'Solo la barra') + '</p>' + (side > 0.01 ? '<p class="mut sm">Faltan ' + fmtKg(side) + ' kg por lado con discos estándar.</p>' : '');
  } else if (t === 'calent') {
    const rd = x => Math.max(20, Math.round(x / 2.5) * 2.5);
    o.innerHTML = '<div class="list">' + [['Barra o muy liviano', 20, 10], ['50 %', rd(kg * .5), 8], ['70 %', rd(kg * .7), 5], ['85 %', rd(kg * .85), 2]].map(([l, w, r]) => '<div class="item"><div class="t"><b>' + fmtKg(w) + ' kg × ' + r + '</b><span class="mut sm">' + l + '</span></div></div>').join('') + '</div><p class="mut xs">Redondeado a 2,5 kg. Descansa poco entre estas series.</p>';
  } else {
    const r = num($('#tl-r', s).value), rm = e1rm(kg, r);
    o.innerHTML = '<p class="big">' + fmtKg(rm) + ' kg</p><p class="mut sm">Fórmula de Epley. Es una estimación; más fiable con 10 reps o menos.</p><div class="list">' + [[.9, 3], [.85, 5], [.8, 8], [.75, 10]].map(([p, n]) => '<div class="item"><div class="t"><b>' + fmtKg(Math.round(rm * p / 2.5) * 2.5) + ' kg</b><span class="mut sm">≈ ' + n + ' reps</span></div></div>').join('') + '</div>';
  }
}
function calcSheet() {
  const lastW = Object.values(S.weights).sort((a, b) => a.id < b.id ? 1 : -1)[0];
  const c = S.profile.calc || { sx: 'h', age: '', h: '', w: lastW ? lastW.kg : '', act: '1.55', goal: '0' };
  sheet('Calcular metas', '<div class="grid2"><label class="field"><span>Sexo</span><select id="c-sx"><option value="h"' + (c.sx === 'h' ? ' selected' : '') + '>Hombre</option><option value="m"' + (c.sx === 'm' ? ' selected' : '') + '>Mujer</option></select></label><label class="field"><span>Edad</span><input id="c-age" inputmode="numeric" value="' + esc(c.age) + '"></label><label class="field"><span>Estatura (cm)</span><input id="c-h" inputmode="numeric" value="' + esc(c.h) + '"></label><label class="field"><span>Peso (kg)</span><input id="c-w" inputmode="decimal" value="' + esc(c.w) + '"></label></div>' +
    '<label class="field"><span>Actividad</span><select id="c-act">' + [['1.2', 'Poca (oficina, sin ejercicio)'], ['1.375', 'Ligera (1-3 días por semana)'], ['1.55', 'Moderada (3-5 días)'], ['1.725', 'Alta (6-7 días o trabajo físico)']].map(([v, l]) => '<option value="' + v + '"' + (c.act === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
    '<label class="field"><span>Objetivo</span><select id="c-goal">' + [['-400', 'Bajar grasa (−400 kcal)'], ['0', 'Mantener o recomposición'], ['300', 'Ganar músculo (+300 kcal)']].map(([v, l]) => '<option value="' + v + '"' + (c.goal === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
    '<button class="btn blk" data-a="calcRun">Calcular</button><div id="c-out"></div><p class="mut xs">Estimación general con la fórmula Mifflin-St Jeor; no reemplaza a un nutricionista. Proteína a 1,8 g por kg y grasa al 25 % de las calorías.</p>');
}

/* ---------- respaldo ---------- */
function dump() { const o = { app: 'kallpa', v: 1, profile: S.profile }; COLS.forEach(c => o[c] = S[c]); return o; }

/* ---------- acciones ---------- */
const A = {
  tab(el) { if (!$('#wk').hidden) closeWk(); while (topSheet()) closeSheet(); tab = el.dataset.t; render(); const m = $('#main'); m.classList.add('enter'); $$('.ring strong', m).forEach(x => countUp(x, num(x.textContent))); clearTimeout(A.tab.t); A.tab.t = setTimeout(() => m.classList.remove('enter'), 600); window.scrollTo(0, 0); },
  close() { closeSheet(); },
  openWk, minWk() { closeWk(); },
  startEmpty() { startWorkout(null); },
  startR(el) { const r = S.routines[el.dataset.id]; if (r) startWorkout(r); },
  copyTpl(el) {
    const t = D.templates[+el.dataset.i]; if (!t) return;
    save('routines', { id: uid(), name: t.name, order: Object.keys(S.routines).length, ex: t.ex.map(([eid, sets, reps, rest]) => ({ eid, sets, reps, rest })) });
    toast('Rutina copiada');
  },
  editR(el) { editRoutine(el.dataset.id); },
  rMenu(el) {
    const r = S.routines[el.dataset.id]; if (!r) return;
    const s = sheet(r.name, '<button class="btn blk" data-a="rEditGo">Editar</button><button class="btn blk" data-a="rDup">Duplicar</button><button class="btn dang blk" data-a="rDelAsk">Borrar rutina</button>'); s._rid = r.id;
  },
  rEditGo() { const id = topSheet()._rid; closeSheet(); editRoutine(id); },
  rDup() { const r = S.routines[topSheet()._rid]; closeSheet(); if (r) { save('routines', { ...clone(r), id: uid(), name: r.name + ' (copia)', order: Object.keys(S.routines).length }); toast('Rutina duplicada'); } },
  rDelAsk() { const id = topSheet()._rid; closeSheet(); const s = sheet('¿Borrar rutina?', '<p>Se borra la rutina, no tus entrenos guardados.</p><button class="btn dang blk mt-hold" data-hold="rDelOk">Mantén para borrar</button><button class="btn blk" data-a="close">Cancelar</button>'); s._rid = id; },
  rDelOk() { const id = topSheet()._rid; closeSheet(); removeItem('routines', id); },
  rMove(el) { const i = +el.dataset.i, j = i + +el.dataset.n; if (j < 0 || j >= rEdit.ex.length) return; [rEdit.ex[i], rEdit.ex[j]] = [rEdit.ex[j], rEdit.ex[i]]; renderREdit(); },
  rDel(el) { rEdit.ex.splice(+el.dataset.i, 1); renderREdit(); },
  rSave() {
    if (!rEdit.name.trim()) { toast('Ponle un nombre a la rutina'); $('#r-name')?.focus(); return; }
    if (!rEdit.ex.length) { toast('Añade al menos un ejercicio'); return; }
    rEdit.ex.forEach(e => { e.sets = Math.max(1, Math.min(20, r0(e.sets) || 1)); e.rest = Math.max(0, r0(e.rest)); });
    const r = rEdit; rEdit = null; closeSheet(); save('routines', r); toast('Rutina guardada');
  },
  pickEx(el) { pickEx(el.dataset.for); },
  pickM(el) { pickState.m = el.dataset.m; renderPick(); },
  pickT(el) { const id = el.dataset.id, i = pickState.sel.indexOf(id); i < 0 ? pickState.sel.push(id) : pickState.sel.splice(i, 1); renderPick(); },
  pickOk() {
    const { target, sel } = pickState; closeSheet();
    if (target === 'routine' && rEdit) { sel.forEach(eid => rEdit.ex.push({ eid, sets: 3, reps: exById(eid).k === 'c' ? '' : '8-12', rest: S.profile.rest })); renderREdit(); }
    if (target === 'wk' && S.active) { sel.forEach(eid => { const prev = lastSets(eid) || []; S.active.ex.push({ eid, rest: S.profile.rest, note: '', target: '', sets: Array.from({ length: Math.max(1, Math.min(prev.length, 5)) || 1 }, () => newSet()) }); }); persistActive(); renderWk(); }
  },
  newEx() {
    sheet('Crear ejercicio', '<input id="nx-n" placeholder="Nombre" autofocus><label class="field"><span>Músculo</span><select id="nx-m">' + MUSC.map(m => '<option>' + m + '</option>').join('') + '</select></label><label class="field"><span>Equipo</span><input id="nx-e" placeholder="Barra, máquina, polea…"></label><label class="field"><span>Cómo se registra</span><select id="nx-k"><option value="w">Peso y repeticiones</option><option value="b">Peso corporal (reps)</option><option value="t">Tiempo</option><option value="c">Cardio (minutos y km)</option></select></label><button class="btn pri blk" data-a="newExOk">Crear</button>');
  },
  newExOk() {
    const s = topSheet(), n = $('#nx-n', s).value.trim(); if (!n) { toast('Escribe un nombre'); return; }
    const e = { id: 'u-' + uid(), n: n.slice(0, 80), m: $('#nx-m', s).value, e: $('#nx-e', s).value.trim().slice(0, 40) || 'Otro', k: $('#nx-k', s).value };
    closeSheet(); save('exercises', e);
    if (pickState) { pickState.sel.push(e.id); pickState.q = ''; const q = $('#pick-q'); if (q) q.value = ''; renderPick(); }
  },
  exLib() {
    const mine = Object.values(S.exercises);
    sheet('Mis ejercicios', (mine.length ? '<div class="list">' + mine.map(e => '<div class="item"><div class="t"><b>' + esc(e.n) + exIc(e) + '</b><span class="mut sm">' + esc(e.m) + ' · ' + esc(e.e) + '</span></div><button class="ico mt-hold v" data-ms="900" data-hold="delEx" data-id="' + esc(e.id) + '" aria-label="Borrar ejercicio">✕</button></div>').join('') + '</div>' : '<p class="empty">Aún no creas ejercicios propios. La biblioteca trae ' + D.ex.length + '.</p>') + '<button class="btn blk" data-a="newEx">Crear ejercicio</button>');
  },
  delEx(el) { removeItem('exercises', el.dataset.id); closeSheet(); A.exLib(); },
  exInfo(el) {
    const ex = exById(el.dataset.id), b = bests(ex.id), hist = wkList().filter(w => w.ex.some(e => e.eid === ex.id)).slice(0, 6);
    const tip = (window.KALLPA_TIPS || {})[ex.id];
    sheet(ex.n, '<p class="mut sm">' + esc(ex.m) + ' · ' + esc(ex.e) + '</p>' + (tip ? '<div class="tip"><h3>Técnica</h3><p><b>Claves:</b> ' + esc(tip[0]) + '</p><p><b>Evita:</b> ' + esc(tip[1]) + '</p><p class="mut xs">Guía general; si algo duele, para y consulta a un entrenador.</p></div>' : '') + (b.n ? '<div class="stats"><div class="stat"><b>' + fmtKg(b.kg) + '</b><span>mayor peso</span></div><div class="stat"><b>' + fmtKg(b.rm) + '</b><span>1RM estimado</span></div><div class="stat"><b>' + b.n + '</b><span>entrenos</span></div></div><h3>Últimas veces</h3><div class="list">' + hist.map(w => '<div class="item"><div class="t"><b>' + esc(fmtTs(w.start)) + '</b><span class="mut sm">' + esc(w.ex.find(e => e.eid === ex.id).sets.map(s => prevTxt(ex.k, s)).join(' · ')) + '</span></div></div>').join('') + '</div>' : '<p class="empty">Aún no lo registras.</p>'));
  },
  exMenu(el) {
    const ei = +el.dataset.ei, e = S.active.ex[ei];
    const s = sheet(exById(e.eid).n, '<label class="field"><span>Descanso entre series</span><select id="xm-rest">' + [0, 30, 45, 60, 90, 120, 150, 180, 240, 300].map(v => '<option value="' + v + '"' + (v === +e.rest ? ' selected' : '') + '>' + (v ? dur(v * 1000) : 'Apagado') + '</option>').join('') + '</select></label><button class="btn blk" data-a="xmRest">Guardar descanso</button><div class="grid2"><button class="btn" data-a="xmMove" data-n="-1">Subir</button><button class="btn" data-a="xmMove" data-n="1">Bajar</button></div><button class="btn dang blk" data-a="xmDel">Quitar ejercicio</button>');
    s._ei = ei;
  },
  xmRest() { const s = topSheet(); S.active.ex[s._ei].rest = +$('#xm-rest', s).value; closeSheet(); persistActive(); renderWk(); },
  xmMove(el) { const s = topSheet(), i = s._ei, j = i + +el.dataset.n, ex = S.active.ex; closeSheet(); if (j < 0 || j >= ex.length) return; [ex[i], ex[j]] = [ex[j], ex[i]]; persistActive(); renderWk(); },
  xmDel() { const s = topSheet(); S.active.ex.splice(s._ei, 1); closeSheet(); persistActive(); renderWk(); },
  addSet(el) { const e = S.active.ex[+el.dataset.ei], last = e.sets[e.sets.length - 1]; const n = newSet(); if (last) { n.kg = last.kg; n.reps = ''; } e.sets.push(n); persistActive(); renderWk(); },
  stype(el) {
    const s = S.active.ex[+el.dataset.ei].sets[+el.dataset.si], order = ['n', 'c', 'f', 'd'];
    s.t = order[(order.indexOf(s.t) + 1) % 4]; persistActive(); renderWk();
    toast({ n: 'Serie normal', c: 'Calentamiento (no cuenta para récords)', f: 'Serie al fallo', d: 'Drop set' }[s.t]);
  },
  done(el) {
    const ei = +el.dataset.ei, si = +el.dataset.si, e = S.active.ex[ei], s = e.sets[si], k = exById(e.eid).k;
    if (!s.done) {
      const prev = (lastSets(e.eid, S.active.start) || [])[si];
      const fields = k === 't' ? ['sec'] : k === 'c' ? ['min', 'km'] : ['kg', 'reps'];
      fields.forEach(f => { if (s[f] === '' && prev && prev[f] != null) s[f] = String(prev[f]); });
      const needed = k === 't' ? s.sec : k === 'c' ? (s.min || s.km) : s.reps;
      if (!needed) { toast(k === 't' ? 'Escribe los segundos' : k === 'c' ? 'Escribe minutos o km' : 'Escribe las repeticiones'); $('#s-' + ei + '-' + si + '-' + fields[fields.length - 1])?.focus(); return; }
      s.done = true; persistActive(); justDone = ei + '-' + si;
      if (e.rest) startRest(e.rest); else renderWk();
    } else { s.done = false; persistActive(); renderWk(); }
  },
  restAdj(el) { if (!rest) return; rest.end += +el.dataset.n * 1000; rest.total = Math.max(rest.total, rest.end - Date.now()); renderWk(); },
  restSkip() { rest = null; renderWk(); },
  finish() { finishWorkout(); },
  finishOk,
  discard() { sheet('¿Descartar entreno?', '<p>Se pierde lo que anotaste en este entreno.</p><button class="btn dang blk" data-a="discardOk">Descartar</button><button class="btn blk" data-a="close">Seguir entrenando</button>'); },
  discardOk() { S.active = null; rest = null; persistActive(); closeSheet(); closeWk(); },
  wkDetail(el) {
    const w = S.workouts[el.dataset.id]; if (!w) return;
    const s = sheet(w.name || 'Entreno', '<p class="mut sm">' + esc(fmtTs(w.start)) + ' · ' + dur((w.end || w.start) - w.start) + ' · ' + r0(wkVolume(w)) + ' kg de volumen</p>' +
      w.ex.map(e => { const ex = exById(e.eid); let n = 0; return '<div class="card" style="background:var(--card);padding:12px;gap:4px"><b>' + esc(ex.n) + exIc(ex) + '</b>' + (e.note ? '<p class="mut sm">' + esc(e.note) + '</p>' : '') + e.sets.map(st => '<div class="row between sm"><span class="mut">' + (st.t === 'c' ? 'C' : st.t === 'f' ? 'F' : st.t === 'd' ? 'D' : ++n) + '</span><span>' + esc(prevTxt(ex.k, st)) + '</span></div>').join('') + (w.prs || []).filter(p => p.eid === e.eid).map(p => '<span class="tag pr">' + esc(p.k) + ': ' + esc(p.v) + '</span>').join(' ') + '</div>'; }).join('') +
      '<button class="btn blk" data-a="wkToRoutine" data-id="' + esc(w.id) + '">Guardar como rutina</button><button class="btn dang blk" data-a="wkDelAsk">Borrar entreno</button>');
    s._wid = w.id;
  },
  wkDelAsk() { const id = topSheet()._wid; closeSheet(); const s = sheet('¿Borrar entreno?', '<p>Se borra del historial y de tus récords. No se puede deshacer.</p><button class="btn dang blk mt-hold" data-hold="wkDelOk">Mantén para borrar</button><button class="btn blk" data-a="close">Cancelar</button>'); s._wid = id; },
  wkDelOk() { const id = topSheet()._wid; closeSheet(); removeItem('workouts', id); },
  wkToRoutine(el) { const w = S.workouts[el.dataset.id]; if (!w) return; closeSheet(); save('routines', { id: uid(), name: w.name === 'Entreno libre' ? 'Rutina ' + fmtTs(w.start) : w.name, order: Object.keys(S.routines).length, ex: w.ex.map(e => ({ eid: e.eid, sets: e.sets.filter(s => s.t !== 'c').length || e.sets.length, reps: '', rest: S.profile.rest })) }); toast('Rutina creada'); },
  // comida
  fdate(el) { foodDate = addDays(foodDate, +el.dataset.n); render(); },
  water(el) { const dd = clone(day(foodDate)); dd.water = Math.max(0, (dd.water || 0) + +el.dataset.n); save('days', dd); },
  addFood(el) { if (tab !== 'comida') { foodDate = today(); } addFoodSheet(el.dataset.meal); },
  photoKcal(el) { if (tab !== 'comida') { foodDate = today(); } addFoodSheet(el.dataset.meal); fState.tab = 'foto'; renderFood(); },
  ftab(el) { fState.tab = el.dataset.t; fState.ai = null; renderFood(); },
  foodPick(el) { const f = resCache[+el.dataset.i]; if (f) portionSheet(f); },
  poAdd() { const s = topSheet(), f = s._food, g = num($('#po-g', s).value); if (!g) { toast('Escribe los gramos'); return; } const it = itemFrom(f, g); closeSheet(); addItems(foodDate, [it]); toast('Añadido a ' + it.meal + '. Puedes seguir añadiendo.'); },
  manualAdd() {
    const s = topSheet(), g = id => $(id, s)?.value ?? '', n = g('#m-n').trim(), k = num(g('#m-k'));
    if (!n || !k) { toast('Escribe al menos el nombre y las calorías'); return; }
    const meal = fState.meal, it = { id: uid(), meal, name: n.slice(0, 80), q: 0, kcal: r0(k), p: r1(num(g('#m-p'))), c: r1(num(g('#m-c'))), f: r1(num(g('#m-f'))), src: 'manual' };
    closeSheet(); addItems(foodDate, [it]);
    toast('Añadido a ' + meal);
  },
  aiText() { if (!fState.q.trim()) return; fState.tab = 'buscar'; aiRun('texto'); },
  aiPhoto() { aiRun('foto'); },
  labRun() { labelRun(); },
  labSave() {
    const s = topSheet(), v = k => num($('#lb-' + k, s)?.value), n = ($('#lb-n', s)?.value || '').trim() || 'Producto';
    const f = { id: 'f-' + uid(), n: n.slice(0, 80), k: v('k'), p: v('p'), c: v('c'), f: v('f'), u: '1 porción', ug: v('ug') || 100, label: true };
    if (!f.k) { toast('Escribe las calorías por 100 g'); return; }
    save('foods', f); portionSheet({ ...f, mine: 1 }); toast('Guardado en tus alimentos');
  },
  planOpen() { planTab = 'menu'; planDay = (new Date().getDay() + 6) % 7; sheet('Plan de la semana', '<div id="plan-body" style="display:grid;gap:12px"></div>'); renderPlan(); },
  planGen() { planRun(); },
  planTab(el) { planTab = el.dataset.t; renderPlan(); },
  planDay(el) { planDay = +el.dataset.i; renderPlan(); },
  planBuy(el) { const P = clone(planDoc()), c = P.compras.find(x => x.id === el.dataset.id); if (!c) return; c.ok = !c.ok; save('plans', P); renderPlan(); },
  planLog(el) {
    const P = planDoc(), d = P.dias[planDay], c = d?.comidas[+el.dataset.i]; if (!c) return;
    const meal = S.profile.meals.find(m => norm(m) === norm(c.comida)) || S.profile.meals[0];
    addItems(today(), [{ id: uid(), meal, name: c.plato, q: c.q, kcal: c.kcal, p: c.p, c: c.c, f: c.f, per: c.q ? { k: c.kcal / c.q * 100, p: c.p / c.q * 100, c: c.c / c.q * 100, f: c.f / c.q * 100 } : undefined, src: 'plan', est: true }]);
    toast('Registrado hoy en ' + meal);
  },
  measKey(el) { measKey = el.dataset.k; render(); },
  addMeas() {
    const d = today(), m = S.measures[d] || {};
    const s = sheet('Medidas', '<label class="field"><span>Fecha</span><input id="me-d" type="date" value="' + d + '"></label><div class="grid2">' + MEAS.map(([k, l]) => '<label class="field"><span>' + l + ' (cm)</span><input id="me-' + k + '" inputmode="decimal" value="' + esc(m[k] || '') + '"></label>').join('') + '</div>' +
      '<div class="field"><span>Foto de progreso (opcional)</span><div id="me-ph">' + photoBtns('mphoto', 'Tomar foto', 'Galería') + '</div></div><button class="btn pri blk" data-a="measOk">Guardar</button><p class="mut xs">Mide relajado, con la cinta sin apretar. La foto solo la ves tú.</p>');
    s._blob = null;
  },
  async measOk() {
    const s = topSheet(), d = $('#me-d', s).value || today(), o = { ...(S.measures[d] || {}), id: d };
    MEAS.forEach(([k]) => { const v = num($('#me-' + k, s).value); if (v > 0 && v < 400) o[k] = r1(v); else delete o[k]; });
    const btn = $('[data-a=measOk]', s);
    if (s._blob) { btn.disabled = true; btn.textContent = 'Guardando foto…'; const as = await useCap('assets'); if (as) { try { o.photo = (await as.upload(s._blob)).id; } catch { toast('No se pudo guardar la foto.'); } } else toast('Las fotos se guardan solo en tu cuenta de Claude.'); }
    if (!MEAS.some(([k]) => o[k]) && !o.photo) { toast('Anota al menos una medida o una foto'); btn.disabled = false; btn.textContent = 'Guardar'; return; }
    closeSheet(); save('measures', o); toast('Medidas guardadas');
  },
  viewPh(el) { const m = S.measures[el.dataset.id]; if (!m) return; sheet(fmtD(m.id), '<img class="photo big" alt="Foto de progreso" src="' + esc(blobUrl(m.photo)) + '"><p class="mut sm">' + MEAS.filter(([k]) => m[k]).map(([k, l]) => l + ' ' + fmtKg(m[k]) + ' cm').join(' · ') + '</p>'); },
  compare() {
    const P = measList().filter(m => m.photo), a0 = P[0], b0 = P[P.length - 1];
    const s = sheet('Antes y ahora', '<div class="cmp"><figure><img alt="Antes" src="' + esc(blobUrl(a0.photo)) + '"><figcaption>' + esc(fmtD(a0.id)) + '</figcaption></figure><figure><img alt="Ahora" src="' + esc(blobUrl(b0.photo)) + '"><figcaption>' + esc(fmtD(b0.id)) + '</figcaption></figure></div>' +
      '<div class="list">' + MEAS.filter(([k]) => a0[k] && b0[k]).map(([k, l]) => { const dlt = num(b0[k]) - num(a0[k]); return '<div class="item"><div class="t"><b>' + l + '</b></div><span class="kc">' + (dlt > 0 ? '+' : '') + fmtKg(dlt) + ' cm</span></div>'; }).join('') + '</div>');
  },
  aiTog(el) { const i = V().items[+el.dataset.i]; i.on = i.on === false; renderVisor(); },
  vStep(el) { const i = V().items[+el.dataset.i]; if (!i || i.fixed) return; const st = Math.max(5, Math.round(num(i.q) * 0.1 / 5) * 5); setQ(i, num(i.q) + st * +el.dataset.n); renderVisor(); },
  viewGrp(el) { openGroup(el.dataset.g); },
  grpSave() {
    const v = vState, dd = clone(day(foodDate));
    v.items.forEach(x => { const it = dd.items.find(i => i.id === x.id); if (it && !x.fixed) { it.q = x.q; it.kcal = x.kcal; it.p = x.p; it.c = x.c; it.f = x.f; } });
    closeSheet(); save('days', dd); toast('Porciones guardadas');
  },
  grpDel() { const g = vState.grp, dd = clone(day(foodDate)); dd.items = dd.items.filter(i => i.grp !== g); closeSheet(); save('days', dd); toast('Plato quitado'); },
  async aiAdd() {
    const a = fState.ai, items = a.items.filter(i => i.on && i.n.trim()); if (!items.length) { toast('Elige al menos un alimento'); return; }
    const meal = fState.meal, blob = fState.tab === 'foto' ? fState.photoBlob : null, btn = $('#ai-add');
    let photo = null;
    if (blob) {
      if (btn) { btn.disabled = true; btn.textContent = 'Guardando foto…'; }
      const assets = await useCap('assets');
      if (assets) { try { photo = (await assets.upload(blob)).id; } catch (e) { toast('No se pudo guardar la foto; se guardan los datos.'); } }
    }
    closeSheet();
    const grp = uid(), plato = (a.plato || '').slice(0, 80);
    addItems(foodDate, items.map(i => ({ id: uid(), meal, grp, plato, name: i.n.slice(0, 80), q: r0(i.q), kcal: r0(i.kcal), p: r1(i.p), c: r1(i.c), f: r1(i.f), per: num(i.q) ? { k: num(i.kcal) / num(i.q) * 100, p: num(i.p) / num(i.q) * 100, c: num(i.c) / num(i.q) * 100, f: num(i.f) / num(i.q) * 100 } : undefined, ug: r0(i.q), u: r0(i.q) + ' g', src: 'ia', est: true, ...(photo ? { photo } : {}) })));
    toast('Añadido a ' + meal);
  },
  editItem(el) {
    const dd = day(foodDate), it = dd.items.find(i => i.id === el.dataset.id); if (!it) return;
    const s = sheet(it.name, (it.photo ? '<img class="photo" alt="Foto del plato" src="' + esc(blobUrl(it.photo)) + '">' : '') + '<div class="grid2">' + (it.per ? '<label class="field"><span>Gramos</span><input id="ei-q" inputmode="decimal" value="' + esc(it.q) + '" data-f="eiQ"></label>' : '') + [['kcal', 'Calorías'], ['p', 'Proteína (g)'], ['c', 'Carbohidratos (g)'], ['f', 'Grasa (g)']].map(([k, l]) => '<label class="field"><span>' + l + '</span><input id="ei-' + k + '" inputmode="decimal" value="' + esc(it[k]) + '"></label>').join('') + '</div><label class="field"><span>Comida</span><select id="ei-meal">' + [...new Set([...S.profile.meals, it.meal])].map(m => '<option' + (m === it.meal ? ' selected' : '') + '>' + esc(m) + '</option>').join('') + '</select></label>' + (it.est ? '<p class="note">Estimado por Claude. Ajusta si conoces la porción.</p>' : '') + '<button class="btn pri blk" data-a="eiSave">Guardar</button><button class="btn dang blk" data-a="eiDel">Quitar</button>');
    s._iid = it.id;
  },
  eiSave() {
    const s = topSheet(), dd = clone(day(foodDate)), it = dd.items.find(i => i.id === s._iid); if (!it) return;
    ['kcal', 'p', 'c', 'f'].forEach(k => it[k] = k === 'kcal' ? r0(num($('#ei-' + k, s).value)) : r1(num($('#ei-' + k, s).value)));
    if ($('#ei-q', s)) it.q = r0(num($('#ei-q', s).value));
    it.meal = $('#ei-meal', s).value; closeSheet(); save('days', dd);
  },
  eiDel() { const s = topSheet(), dd = clone(day(foodDate)); dd.items = dd.items.filter(i => i.id !== s._iid); closeSheet(); save('days', dd); },
  copyDay() { const prev = day(addDays(foodDate, -1)); addItems(foodDate, prev.items.map(i => ({ ...clone(i), id: uid() }))); toast('Comidas copiadas'); },
  newFood() { sheet('Crear alimento', '<input id="nf-n" placeholder="Nombre" autofocus><p class="mut sm">Valores por 100 g (míralos en la etiqueta)</p><div class="grid2"><label class="field"><span>Calorías</span><input id="nf-k" inputmode="decimal"></label><label class="field"><span>Proteína (g)</span><input id="nf-p" inputmode="decimal"></label><label class="field"><span>Carbohidratos (g)</span><input id="nf-c" inputmode="decimal"></label><label class="field"><span>Grasa (g)</span><input id="nf-f" inputmode="decimal"></label><label class="field"><span>Porción (nombre)</span><input id="nf-u" placeholder="1 unidad"></label><label class="field"><span>Gramos de la porción</span><input id="nf-ug" inputmode="decimal" value="100"></label></div><button class="btn pri blk" data-a="newFoodOk">Guardar</button>'); },
  newFoodOk() { const s = topSheet(), n = $('#nf-n', s).value.trim(); if (!n) { toast('Escribe un nombre'); return; } const f = { id: 'f-' + uid(), n: n.slice(0, 80), k: num($('#nf-k', s).value), p: num($('#nf-p', s).value), c: num($('#nf-c', s).value), f: num($('#nf-f', s).value), u: $('#nf-u', s).value.trim().slice(0, 30) || '100 g', ug: num($('#nf-ug', s).value) || 100 }; closeSheet(); save('foods', f); toast('Alimento guardado'); },
  delFood(el) { removeItem('foods', el.dataset.id); },
  addWeight() { const lw = Object.values(S.weights).sort((a, b) => a.id < b.id ? 1 : -1)[0]; sheet('Peso corporal', '<div class="grid2"><label class="field"><span>Fecha</span><input id="w-d" type="date" value="' + today() + '"></label><label class="field"><span>Peso (kg)</span><input id="w-kg" inputmode="decimal" value="' + (lw ? esc(lw.kg) : '') + '" autofocus></label></div><button class="btn pri blk" data-a="weightOk">Guardar</button><p class="mut xs">Pésate a la misma hora; mira el promedio semanal, no un solo día.</p>'); },
  weightOk() { const s = topSheet(), d = $('#w-d', s).value || today(), kg = num($('#w-kg', s).value); if (!kg || kg < 20 || kg > 400) { toast('Escribe un peso válido'); return; } closeSheet(); save('weights', { id: d, kg: r1(kg) }); },
  // perfil
  tool(el) { toolSheet(el.dataset.t); },
  calc: calcSheet,
  calcRun() {
    const s = topSheet(), c = { sx: $('#c-sx', s).value, age: num($('#c-age', s).value), h: num($('#c-h', s).value), w: num($('#c-w', s).value), act: $('#c-act', s).value, goal: $('#c-goal', s).value };
    if (!c.age || !c.h || !c.w) { toast('Completa edad, estatura y peso'); return; }
    const bmr = 10 * c.w + 6.25 * c.h - 5 * c.age + (c.sx === 'h' ? 5 : -161), kcal = Math.round((bmr * num(c.act) + num(c.goal)) / 10) * 10;
    const p = Math.round(c.w * 1.8), f = Math.round(kcal * .25 / 9), cc = Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4));
    s._res = { kcal, p, c: cc, f, calc: { ...c, age: String(c.age), h: String(c.h), w: String(c.w) } };
    $('#c-out', s).innerHTML = '<div class="card" style="background:var(--card)"><p class="big">' + kcal + ' kcal</p><p class="sm">Proteína ' + p + ' g · Carbohidratos ' + cc + ' g · Grasa ' + f + ' g</p><p class="mut xs">Mantenimiento aproximado: ' + Math.round(bmr * num(c.act)) + ' kcal.</p><button class="btn pri blk" data-a="calcUse">Usar estas metas</button></div>';
  },
  calcUse() { const r = topSheet()._res; closeSheet(); S.profile.goals = { kcal: r.kcal, p: r.p, c: r.c, f: r.f }; S.profile.calc = r.calc; saveProfile(); toast('Metas actualizadas'); },
  async installApp() { if (!instEv) return; instEv.prompt(); try { const r = await instEv.userChoice; if (r.outcome === 'accepted') toast('Forja quedó instalada'); } catch { } instEv = null; render(); },
  backupFile() {
    const b = new Blob([JSON.stringify(dump())], { type: 'application/json' }), u = URL.createObjectURL(b), l = document.createElement('a');
    l.href = u; l.download = 'forja-respaldo-' + today() + '.json'; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
    toast('Respaldo descargado. Las fotos no van en el archivo.');
  },
  async backup() {
    const txt = JSON.stringify(dump());
    let ok = false; try { await navigator.clipboard.writeText(txt); ok = true; } catch { }
    sheet('Respaldo', '<p class="sm">' + (ok ? 'Copiado. Pégalo en una nota o en un mensaje a ti mismo para guardarlo.' : 'Selecciona y copia este texto para guardarlo.') + '</p><pre>' + esc(txt.slice(0, 4000)) + (txt.length > 4000 ? '…' : '') + '</pre><p class="mut xs">' + Math.round(txt.length / 1024) + ' KB · las fotos no van en el respaldo.</p>');
  },
  restore() { sheet('Restaurar respaldo', '<p class="sm">Pega aquí el texto de un respaldo de Forja. Se suma a lo que ya tienes; lo que tenga el mismo identificador se reemplaza.</p><textarea id="rs-t" rows="6" aria-label="Texto del respaldo"></textarea><button class="btn pri blk" data-a="restoreOk">Restaurar</button>'); },
  restoreOk() { if (!confirm('Esto agrega o reemplaza datos de este celular con los del respaldo. ¿Continuar?')) return;
    let o; try { o = JSON.parse($('#rs-t', topSheet()).value); } catch { toast('El texto no es un respaldo válido'); return; }
    if (o?.app !== 'kallpa') { toast('El texto no es un respaldo de Forja'); return; }
    closeSheet(); let n = 0;
    COLS.forEach(c => { if (o[c] && typeof o[c] === 'object') Object.values(o[c]).forEach(x => { if (x && typeof x.id === 'string') { S[c][x.id] = x; push(c + '/' + x.id); n++; } }); });
    if (o.profile?.goals) { S.profile = { ...clone(DEF), ...o.profile }; push('profile'); }
    cacheSave(); render(); toast(n + ' registros restaurados');
  },
};

/* ---------- eventos ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const f = A[el.dataset.a]; if (!f) return;
  e.preventDefault(); f(el, e);
});
let debT = {};
const deb = (k, fn, ms = 500) => { clearTimeout(debT[k]); debT[k] = setTimeout(fn, ms); };
document.addEventListener('input', e => {
  const el = e.target, f = el.dataset?.f; if (!f) return;
  const v = el.value;
  switch (f) {
    case 'set': { const s = S.active?.ex[+el.dataset.ei]?.sets[+el.dataset.si]; if (s) { s[el.dataset.k] = v.replace(',', '.'); deb('act', persistActive, 300); } break; }
    case 'exnote': { const ex = S.active?.ex[+el.dataset.ei]; if (ex) { ex.note = v; deb('act', persistActive, 300); } break; }
    case 'wkname': if (S.active) { S.active.name = v; deb('act', persistActive, 300); } break;
    case 'pickq': pickState.q = v; renderPick(); break;
    case 'rname': rEdit.name = v; break;
    case 'rex': rEdit.ex[+el.dataset.i][el.dataset.k] = v; break;
    case 'fq': fState.q = v; fState.ai = null; deb('fq', renderFoodRes, 150); break;
    case 'fhint': fState.hint = v; break;
    case 'poN': case 'poG': {
      const s = topSheet(), food = s._food, ug = food.ug || 100;
      if (f === 'poN') $('#po-g', s).value = r0(num(v) * ug); else $('#po-n', s).value = r1(num(v) / ug);
      $('#po-k', s).textContent = r0(food.k * num($('#po-g', s).value) / 100) + ' kcal'; break;
    }
    case 'vname': { const i = V()?.items[+el.dataset.i]; if (i) i.n = v; break; }
    case 'vq': { const i = V()?.items[+el.dataset.i]; if (i) { setQ(i, num(v)); visorNums(); } break; }
    case 'eiQ': {
      const s = topSheet(), it = day(foodDate).items.find(i => i.id === s._iid); if (!it?.per) break;
      const sc = scale(it.per, num(v)); ['kcal', 'p', 'c', 'f'].forEach(k => $('#ei-' + k, s).value = sc[k]); break;
    }
    case 'tool': toolOut(); break;
    case 'goal': { const n = num(v); if (n > 0) { S.profile.goals[el.dataset.k] = n; deb('prof', saveProfile, 800); } break; }
    case 'water': { const n = r0(v); if (n > 0) { S.profile.water = Math.min(30, n); deb('prof', saveProfile, 800); } break; }
    case 'rest': { const n = r0(v); if (n >= 0 && v !== '') { S.profile.rest = Math.min(900, n); deb('prof', saveProfile, 800); } break; }
    case 'meals': { const m = v.split(',').map(x => x.trim()).filter(Boolean).slice(0, 10); if (m.length) { S.profile.meals = [...new Set(m)]; deb('prof', saveProfile, 1000); } break; }
  }
});
document.addEventListener('change', async e => {
  const el = e.target, f = el.dataset?.f;
  if (f === 'progEx') { progEx = el.value; render(); }
  if (f === 'fmeal' && fState) fState.meal = el.value;
  if (f === 'tool') toolOut();
  if (f === 'restoreFile' && el.files?.[0]) {
    try { const txt = await el.files[0].text(); A.restore(); $('#rs-t', topSheet()).value = txt; A.restoreOk(); } catch { toast('No se pudo leer el archivo'); }
  }
  if (f === 'flabel' && el.files?.[0] && fState) {
    if (fState.lphoto) URL.revokeObjectURL(fState.lphoto);
    fState.lblob = await shrink(el.files[0], 1600); fState.lphoto = URL.createObjectURL(fState.lblob); fState.lab = null; renderFood();
  }
  if (f === 'mphoto' && el.files?.[0]) {
    const s = topSheet(); s._blob = await shrink(el.files[0], 1280);
    const u = URL.createObjectURL(s._blob); $('#me-ph', s).innerHTML = '<img class="photo" alt="Foto de progreso" src="' + u + '">' + photoBtns('mphoto', 'Otra foto', 'Galería');
  }
  if (f === 'fphoto' && el.files?.[0]) {
    const file = el.files[0];
    if (fState.photo) URL.revokeObjectURL(fState.photo);
    fState.photoBlob = await shrink(file); fState.photo = URL.createObjectURL(fState.photoBlob); fState.ai = null; renderFood();
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && topSheet()) closeSheet();
  if (e.key === 'Enter' && e.target.dataset?.f === 'fq' && fState?.q.trim() && !resCache.length) A.aiText();
});

/* ---------- arranque ---------- */
function start(hot) {
  try { if ((navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)) document.documentElement.classList.add('lite'); } catch { }
  cacheLoad();
  S.active = ls.get(LA) || hot?.active || null;
  if (hot?.tab) tab = hot.tab;
  render(); { const m = $('#main'); m.classList.add('enter'); setTimeout(() => m.classList.remove('enter'), 900); }
  if (S.active && hot?.wkOpen) openWk();
  boot();
  if (STANDALONE && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
}
self.claude?.hot?.snapshot?.(() => ({ tab, active: S.active, wkOpen: !$('#wk').hidden }));
const hot = self.claude?.hot;
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
/* microtransiciones: acceso para micro.js */
window.MT_RUN=el=>{const f=A[el.dataset.hold];if(f)f(el)};window.MT_TOAST=toast;
}
