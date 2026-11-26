// Conciertos en internet: el navegador busca la banda en Ticketmaster (si hay llave)
// y en MusicBrainz, y muestra las fechas que vienen. "Agregar a NecroSpace" las manda
// a eventos.php (accion=importar): si eres admin quedan en el mapa; si no, en revisión.
// Todo se arma con nodos de texto: nada que venga de internet se mete como HTML.

const seccion = document.getElementById('buscar');
const api = JSON.parse(seccion?.dataset.api || '{}');
const hoy = new Date().toISOString().slice(0, 10);

// Nombres de país en español (Ticketmaster los da en inglés con su código).
const PAISES = {
  MX: 'México', US: 'Estados Unidos', CA: 'Canadá', JP: 'Japón', KR: 'Corea del Sur', TW: 'Taiwán', CN: 'China', HK: 'China',
  TH: 'Tailandia', SG: 'Singapur', MY: 'Malasia', PH: 'Filipinas', AU: 'Australia', NZ: 'Nueva Zelanda',
  GB: 'Reino Unido', IE: 'Irlanda', ES: 'España', FR: 'Francia', DE: 'Alemania', IT: 'Italia', PT: 'Portugal', NL: 'Países Bajos',
  BE: 'Bélgica', AT: 'Austria', CH: 'Suiza', SE: 'Suecia', NO: 'Noruega', DK: 'Dinamarca', FI: 'Finlandia', PL: 'Polonia',
  CZ: 'República Checa', SK: 'Eslovaquia', HU: 'Hungría', RU: 'Rusia', TR: 'Turquía',
  BR: 'Brasil', AR: 'Argentina', CL: 'Chile', CO: 'Colombia', PE: 'Perú', EC: 'Ecuador', UY: 'Uruguay', PY: 'Paraguay',
  BO: 'Bolivia', VE: 'Venezuela', CR: 'Costa Rica', GT: 'Guatemala', PA: 'Panamá', SV: 'El Salvador', PR: 'Puerto Rico',
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const clave = (e) => `${e.banda}|${e.fecha}|${e.ciudad}`.toLowerCase();

function el(tag, props = {}, ...hijos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const h of hijos) if (h != null) n.append(h instanceof Node ? h : document.createTextNode(String(h)));
  return n;
}

async function json(url) {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

// ── Fuentes ─────────────────────────────────────────────────────────────────
async function ticketmaster(q) {
  if (!api.tmKey) return [];
  const url = `${api.tm}/discovery/v2/events.json?apikey=${encodeURIComponent(api.tmKey)}&keyword=${encodeURIComponent(q)}`
    + `&classificationName=music&sort=date,asc&size=80&startDateTime=${hoy}T00:00:00Z`;
  const datos = await json(url);
  return (datos._embedded?.events || []).map((ev) => {
    const lugar = ev._embedded?.venues?.[0] || {};
    const artista = (ev._embedded?.attractions || []).map((a) => a.name).find((n) => n.toLowerCase().includes(q.toLowerCase()))
      || ev._embedded?.attractions?.[0]?.name || q;
    return {
      fuente: 'Ticketmaster', banda: artista, titulo: ev.name === artista ? '' : ev.name,
      fecha: ev.dates?.start?.localDate, hora: (ev.dates?.start?.localTime || '').slice(0, 5),
      lugar: lugar.name || '', ciudad: lugar.city?.name || '', pais: PAISES[lugar.country?.countryCode] || lugar.country?.name || '',
      lat: Number(lugar.location?.latitude), lon: Number(lugar.location?.longitude), enlace: ev.url || '',
    };
  }).filter((e) => e.fecha && e.fecha >= hoy);
}

// Coordenadas y país de una ciudad (Open-Meteo, gratis y sin llave).
async function ubicar(nombre) {
  if (!nombre) return null;
  try {
    const d = await json(`${api.geo}/v1/search?name=${encodeURIComponent(nombre)}&count=1&language=es&format=json`);
    const r = d.results?.[0];
    return r ? { lat: r.latitude, lon: r.longitude, ciudad: r.name, pais: PAISES[r.country_code] || r.country || '' } : null;
  } catch { return null; }
}

async function musicbrainz(q) {
  const consulta = `artist:"${q.replace(/"/g, '')}"`;
  const datos = await json(`${api.mb}/ws/2/event?query=${encodeURIComponent(consulta)}&fmt=json&limit=60`);
  const futuros = (datos.events || []).filter((e) => (e['life-span']?.begin || '') >= hoy).slice(0, 8);
  const lista = [];
  for (const ev of futuros) {
    const rel = ev.relations || [];
    const artista = rel.map((r) => r.artist?.name).find((n) => n && n.toLowerCase().includes(q.toLowerCase())) || q;
    const sitio = rel.find((r) => r.place)?.place;
    let donde = null;
    let lugar = sitio?.name || '';
    if (sitio?.id) {
      await esperar(1100);   // MusicBrainz pide máximo una consulta por segundo
      try {
        const p = await json(`${api.mb}/ws/2/place/${sitio.id}?fmt=json`);
        const coords = p.coordinates;
        const ciudad = p.area?.name || '';
        const extra = await ubicar(ciudad);
        if (coords?.latitude) donde = { lat: Number(coords.latitude), lon: Number(coords.longitude), ciudad: ciudad || extra?.ciudad || lugar, pais: extra?.pais || '' };
        else donde = extra;
      } catch { /* sin lugar */ }
    }
    if (!donde) continue;
    lista.push({
      fuente: 'MusicBrainz', banda: artista, titulo: ev.name || '', fecha: ev['life-span'].begin.slice(0, 10),
      hora: (ev.time || '').slice(0, 5), lugar, ciudad: donde.ciudad, pais: donde.pais, lat: donde.lat, lon: donde.lon,
      enlace: `https://musicbrainz.org/event/${ev.id}`,
    });
  }
  return lista;
}

// ── Mandar a NecroSpace ─────────────────────────────────────────────────────
async function importar(eventos) {
  const datos = new FormData();
  datos.append('sello', document.querySelector('meta[name="sello"]')?.content || '');
  datos.append('accion', 'importar');
  datos.append('datos', JSON.stringify(eventos));
  const r = await fetch('eventos.php', { method: 'POST', body: datos, headers: { 'X-Necro': 'importar' }, credentials: 'same-origin' });
  if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) throw new Error('no se pudo guardar');
  return (await r.json()).resultados || [];
}

// ── Resultados de la búsqueda ───────────────────────────────────────────────
function tarjeta(ev, caja) {
  const f = new Date(ev.fecha + 'T12:00:00');
  const boton = caja.dataset.sesion
    ? el('button', { type: 'button', class: 'boton boton-chico' }, caja.dataset.admin ? 'Agregar al mapa' : 'Proponer a NecroSpace')
    : el('a', { class: 'boton boton-chico boton-fantasma', href: 'entrar.php?volver=eventos.php#entrar' }, 'Entra para agregarlo');
  const ya = JSON.parse(caja.dataset.existentes || '[]').includes(clave(ev));
  const t = el('article', { class: 'boleto boleto-web' },
    el('div', { class: 'boleto-talon' }, el('span', { class: 'boleto-mes' }, MESES[f.getMonth()]), el('span', { class: 'boleto-dia' }, f.getDate()), el('span', { class: 'boleto-anio' }, f.getFullYear())),
    el('div', { class: 'boleto-cuerpo' },
      el('p', { class: 'boleto-cuenta' }, `Encontrado en ${ev.fuente}`),
      el('h3', { class: 'boleto-banda' }, ev.banda),
      ev.titulo ? el('p', { class: 'boleto-gira' }, ev.titulo) : null,
      el('p', { class: 'boleto-lugar' }, [ev.lugar, [ev.ciudad, ev.pais].filter(Boolean).join(', ')].filter(Boolean).join(' · ') + (ev.hora ? ` · ${ev.hora} h` : '')),
      el('p', { class: 'boleto-web-acciones' },
        ya ? el('span', { class: 'etiqueta' }, 'Ya está en NecroSpace') : boton,
        ev.enlace ? el('a', { href: ev.enlace, target: '_blank', rel: 'noopener nofollow' }, 'Ver en ' + ev.fuente + ' ↗') : null)));
  if (!ya && boton.tagName === 'BUTTON') {
    boton.addEventListener('click', async () => {
      boton.disabled = true;
      boton.textContent = 'Guardando…';
      try {
        const [r] = await importar([ev]);
        boton.replaceWith(el('span', { class: 'etiqueta' }, !r?.ok ? (r?.error || 'No se pudo') : r.ya_estaba ? 'Ya estaba en NecroSpace' : r.estado === 'aprobado' ? '✓ Agregado al mapa' : '✓ Enviado a revisión'));
      } catch {
        boton.disabled = false;
        boton.textContent = 'Reintentar';
      }
    });
  }
  return t;
}

async function buscar(caja) {
  const q = caja.dataset.q;
  const estado = caja.querySelector('.en-linea-estado');
  const lista = caja.querySelector('.en-linea-lista');
  const [tm, mb] = await Promise.allSettled([ticketmaster(q), musicbrainz(q)]);
  const todos = [];
  const vistos = new Set();
  for (const r of [tm, mb]) {
    if (r.status !== 'fulfilled') continue;
    for (const ev of r.value) {
      if (!Number.isFinite(ev.lat) || !Number.isFinite(ev.lon) || !ev.ciudad) continue;
      const k = clave(ev);
      if (vistos.has(k)) continue;
      vistos.add(k);
      todos.push(ev);
    }
  }
  todos.sort((a, b) => a.fecha.localeCompare(b.fecha));
  const fuentes = [api.tmKey ? 'Ticketmaster' : null, 'MusicBrainz'].filter(Boolean).join(' y ');
  if (!todos.length) {
    const fallo = [tm, mb].every((r) => r.status === 'rejected');
    estado.textContent = fallo ? 'No se pudo conectar con los buscadores de conciertos. Intenta en un momento.' : `No se encontraron fechas próximas en ${fuentes}.`;
    return;
  }
  estado.textContent = `${todos.length} ${todos.length === 1 ? 'fecha encontrada' : 'fechas encontradas'} en ${fuentes}.`;
  lista.replaceChildren(...todos.slice(0, 60).map((ev) => tarjeta(ev, caja)));
}

// ── Admin: traer de golpe las fechas nuevas de todas las bandas ─────────────
async function actualizarTodo(boton) {
  const salida = document.querySelector('[data-actualizar-estado]');
  if (!api.tmKey) { salida.textContent = 'Falta la llave de Ticketmaster en inc/config.php (TICKETMASTER_KEY).'; return; }
  const bandas = JSON.parse(boton.dataset.actualizar || '[]');
  boton.disabled = true;
  let nuevos = 0;
  let revisadas = 0;
  for (const banda of bandas) {
    salida.textContent = `Revisando ${banda}… (${++revisadas} de ${bandas.length})`;
    try {
      const encontrados = (await ticketmaster(banda)).filter((e) => e.banda.toLowerCase() === banda.toLowerCase() && Number.isFinite(e.lat) && e.ciudad);
      if (encontrados.length) nuevos += (await importar(encontrados)).filter((r) => r.ok && !r.ya_estaba).length;
    } catch { /* se sigue con la siguiente */ }
    await esperar(260);   // Ticketmaster: máximo 5 consultas por segundo
  }
  salida.textContent = `Listo: ${nuevos} ${nuevos === 1 ? 'fecha nueva' : 'fechas nuevas'} en el mapa. Recarga para verlas.`;
  boton.disabled = false;
}

function arrancar() {
  const caja = document.getElementById('en-linea');
  if (caja && !caja.dataset.buscado) { caja.dataset.buscado = '1'; buscar(caja); }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-actualizar]');
  if (b) actualizarTodo(b);
});
document.addEventListener('necropolis:actualizado', arrancar);
arrancar();
