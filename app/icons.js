/* Forja: íconos de línea para ejercicios y alimentos (sin imágenes externas). */
window.BRIO_ICONS = (() => {
  const P = {
    barra: '<path d="M2 12h20"/><rect x="4" y="7" width="3" height="10" rx="1"/><rect x="17" y="7" width="3" height="10" rx="1"/>',
    mancuerna: '<path d="M8 12h8"/><rect x="3" y="8" width="5" height="8" rx="1.5"/><rect x="16" y="8" width="5" height="8" rx="1.5"/>',
    polea: '<circle cx="12" cy="5" r="2.5"/><path d="M12 7.5V17M8 19h8M12 17v2"/>',
    maquina: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 9h6M9 13h6M12 13v5"/>',
    cuerpo: '<circle cx="12" cy="5" r="2.2"/><path d="M12 8v7M7 11h10M12 15l-3 5M12 15l3 5"/>',
    tiempo: '<circle cx="12" cy="13" r="7"/><path d="M12 13V9M10 3h4M12 3v3"/>',
    correr: '<circle cx="15" cy="4.5" r="2"/><path d="M13 8l-3 4 3 2-1 6M10 12l-4 1M13 8l3 3 3-1M13 14l4 2"/>',
    bici: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9l2 7h-6M14 6h2"/>',
    nadar: '<circle cx="16" cy="6" r="2"/><path d="M6 11l5-2 3 3M2 16c2 0 2-1.5 4-1.5S8 16 10 16s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M2 20c2 0 2-1.5 4-1.5S8 20 10 20s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/>',
    pelota: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l3.5 2.5-1.3 4h-4.4l-1.3-4zM12 3v4.5M15.5 10l4.5-1.5M14.2 14l2.8 4M9.8 14L7 18M8.5 10L4 8.5"/>',
    caminar: '<circle cx="12" cy="4.5" r="2"/><path d="M12 8v6l-2 6M12 14l3 6M12 10l-3 3M12 10l3 2"/>',
    pulso: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
    grano: '<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M8 8c0-2 2-2 2-4M12 8c0-2 2-2 2-4M16 8c0-2 2-2 2-4"/>',
    papa: '<path d="M6 8c2-4 9-5 12-2s2 10-3 12-11 0-11-4 0-4 2-6z"/><circle cx="10" cy="11" r=".8"/><circle cx="14" cy="14" r=".8"/>',
    menestra: '<path d="M7 6c3-2 7 0 6 4s-6 4-6 8c-2-1-4-4-3-7s1-4 3-5z"/><path d="M15 9c3-1 5 2 4 5s-4 5-6 4"/>',
    carne: '<path d="M15 3c3 0 6 3 6 6s-3 6-7 6l-4 4a2 2 0 0 1-3-3l4-4c0-4 1-9 4-9z"/><path d="M6 18l-2 1"/>',
    huevo: '<path d="M12 3c4 0 7 7 7 11a7 7 0 0 1-14 0c0-4 3-11 7-11z"/>',
    pescado: '<path d="M3 12c3-5 10-6 14-1l4-3v8l-4-3c-4 5-11 4-14-1z"/><circle cx="8" cy="11" r=".9"/>',
    lacteo: '<path d="M8 3h8M9 3v3l-2 3v11a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V9l-2-3V3"/><path d="M7 13h10"/>',
    fruta: '<path d="M12 8c-3-2-8-1-8 5s4 8 6 8c1 0 1.5-.5 2-.5s1 .5 2 .5c2 0 6-2 6-8s-5-7-8-5z"/><path d="M12 8c0-2 1-4 3-5"/>',
    verdura: '<path d="M5 19C5 10 10 5 19 5c0 9-5 14-14 14z"/><path d="M5 19l9-9"/>',
    grasa: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    dulce: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M7 10l-4-2v8l4-2M17 10l4-2v8l-4-2"/>',
    bebida: '<path d="M5 9h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17M9 3c0 2 2 2 2 4M13 3c0 2 2 2 2 4"/>',
    plato: '<circle cx="12" cy="13" r="7"/><circle cx="12" cy="13" r="3.5"/><path d="M3 3v6M5 3v6M3 6h2M21 3c-2 1-2 4-2 7h2V3z"/>',
    camara: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  };
  const svg = (k, cls = 'ic') => '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[k] || P.plato) + '</svg>';
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const CARDIO = [['corr', 'correr'], ['bici', 'bici'], ['nata', 'nadar'], ['nad', 'nadar'], ['fut', 'pelota'], ['camin', 'caminar']];
  function ex(e) {
    if (!e) return svg('pulso');
    if (e.k === 'c') { const n = norm(e.n), hit = CARDIO.find(([w]) => n.includes(w)); return svg(hit ? hit[1] : 'pulso'); }
    if (e.k === 't') return svg('tiempo');
    const q = norm(e.e);
    return svg(q.includes('barra') ? 'barra' : q.includes('mancuern') ? 'mancuerna' : q.includes('polea') ? 'polea' : q.includes('maquin') ? 'maquina' : q.includes('corporal') ? 'cuerpo' : 'mancuerna');
  }
  const FOOD = [
    ['bebida', ['cafe', ' te ', 'infusion', 'gaseosa', 'jugo', 'refresco', 'chicha', 'emoliente', 'agua']],
    ['lacteo', ['leche', 'yogur', 'queso', 'kefir']],
    ['huevo', ['huevo', 'clara', 'omelet', 'tortilla de huevo']],
    ['pescado', ['pescado', 'atun', 'trucha', 'ceviche', 'jurel', 'bonito', 'caballa', 'salmon', 'mariscos', 'langostino', 'pota', 'tilapia']],
    ['carne', ['pollo', ' res', 'carne', 'cerdo', 'higado', 'lomo', 'chancho', 'pavo', 'cuy', 'anticucho', 'chicharron', 'bistec', 'hamburguesa', 'salchicha', 'jamon']],
    ['menestra', ['lenteja', 'frejol', 'garbanzo', 'arveja', 'pallar', 'haba', 'menestra']],
    ['papa', ['papa', 'camote', 'yuca', 'oca', 'olluco', 'choclo', 'mote']],
    ['grano', ['arroz', 'quinua', 'avena', 'fideo', 'pan', 'tallarin', 'pasta', 'trigo', 'kiwicha', 'cereal', 'galleta', 'tostada', 'cancha', 'maiz']],
    ['fruta', ['platano', 'manzana', 'naranja', 'mandarina', 'papaya', 'mango', 'pina', 'fresa', 'palta', 'uva', 'pera', 'sandia', 'melon', 'granadilla', 'lucuma', 'chirimoya', 'fruta', 'aguaymanto']],
    ['verdura', ['tomate', 'lechuga', 'cebolla', 'zanahoria', 'brocoli', 'espinaca', 'ensalada', 'pepino', 'zapallo', 'verdura', 'vainita', 'betarraga', 'pimiento', 'apio', 'acelga', 'coliflor']],
    ['grasa', ['aceite', 'mantequilla', 'mani', 'almendra', 'nuez', 'mayonesa', 'margarina', 'pecana']],
    ['dulce', ['azucar', 'miel', 'chocolate', 'torta', 'postre', 'helado', 'dulce', 'keke', 'mazamorra', 'arroz con leche', 'alfajor']],
  ];
  function food(name) {
    const n = ' ' + norm(name) + ' ';
    // el primer alimento nombrado gana (por ejemplo "arroz con pollo" = grano)
    let best = null, pos = Infinity, len = 0;
    FOOD.forEach(([k, ws]) => ws.forEach(w => { const i = n.indexOf(w); if (i >= 0 && (i < pos || (i === pos && w.length > len))) { pos = i; len = w.length; best = k; } }));
    return svg(best || 'plato');
  }
  return { svg, ex, food };
})();
