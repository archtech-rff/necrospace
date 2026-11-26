// Biblioteca: llena los estantes temáticos (novela gótica, vampiros…) pidiéndolos
// directo a Open Library cuando están por verse. Los textos entran como texto.
import { el } from './dom.js';

const ESTADOS = [['quiero', 'Quiero leerlo'], ['leyendo', 'Leyendo'], ['leido', 'Leído']];

function formGuardar(libro, sello) {
  const f = el('form', { method: 'post', action: 'biblioteca.php', class: 'libro-guardar' },
    el('input', { type: 'hidden', name: 'sello', value: sello }),
    el('input', { type: 'hidden', name: 'accion', value: 'guardar' }),
    el('input', { type: 'hidden', name: 'volver', value: 'biblioteca.php' }));
  for (const [k, v] of Object.entries(libro)) f.append(el('input', { type: 'hidden', name: k, value: v ?? '' }));
  const sel = el('select', { name: 'estado', 'aria-label': 'Cómo lo guardo' }, ...ESTADOS.map(([v, n]) => el('option', { value: v }, n)));
  f.append(sel, el('button', { type: 'submit', class: 'boton boton-chico' }, 'Guardar'));
  return f;
}

// Una tarjeta de libro (los datos ya vienen limpios).
function tarjetaLibro(libro, caja, guardados, sello) {
  const tapa = libro.portada_id
    ? el('img', { src: `${caja.dataset.portadas}/b/id/${libro.portada_id}-M.jpg`, alt: '', loading: 'lazy', width: 120, height: 180 })
    : el('span', { class: 'libro-sin', 'aria-hidden': 'true' }, el('span', {}, libro.titulo.slice(0, 40)));
  const li = el('li', { class: 'libro' },
    el('a', { class: 'libro-tapa', href: caja.dataset.ol + libro.ol_key, target: '_blank', rel: 'noopener', title: 'Ver en Open Library' }, tapa),
    el('span', { class: 'libro-titulo' }, libro.titulo),
    libro.autor ? el('span', { class: 'libro-autor' }, libro.autor) : null,
    libro.anio ? el('span', { class: 'libro-anio' }, libro.anio) : null);
  if (caja.dataset.sesion) li.append(guardados.has(libro.ol_key) ? el('span', { class: 'libro-ya' }, '✓ En tu estante') : formGuardar(libro, sello));
  return li;
}

// Buscar: el navegador le pregunta directo a Open Library (más rápido y no depende del hosting).
async function buscar(seccion, caja) {
  const q = seccion.dataset.q;
  const estado = seccion.querySelector('.resultados-estado');
  try {
    const campos = 'key,title,author_name,cover_i,first_publish_year';
    const r = await fetch(`${caja.dataset.ol}/search.json?limit=24&fields=${campos}&q=${encodeURIComponent(q)}`);
    if (!r.ok) throw new Error();
    const { docs = [] } = await r.json();
    const guardados = new Set((caja.dataset.guardados || '').split(',').filter(Boolean));
    const sello = document.querySelector('meta[name="sello"]')?.content || '';
    const lista = el('ul', { class: 'libros' });
    for (const d of docs) {
      if (!/^\/works\/OL\d+W$/.test(d.key || '') || !d.title) continue;
      lista.append(tarjetaLibro({
        ol_key: d.key,
        titulo: String(d.title).slice(0, 200),
        autor: (d.author_name || []).slice(0, 2).join(', ').slice(0, 200),
        portada_id: Number.isInteger(d.cover_i) && d.cover_i > 0 ? String(d.cover_i) : '',
        anio: Number.isInteger(d.first_publish_year) ? String(d.first_publish_year) : '',
      }, caja, guardados, sello));
    }
    if (lista.children.length) estado.replaceWith(lista);
    else estado.textContent = `No encontré libros con «${q}». Prueba con otro título o con el autor.`;
  } catch {
    estado.textContent = 'Open Library no contestó. Vuelve a intentarlo en un momento.';
  }
}

async function llenar(seccion, caja) {
  const tema = seccion.dataset.tema;
  try {
    const r = await fetch(`${caja.dataset.ol}/subjects/${encodeURIComponent(tema)}.json?limit=14`);
    if (!r.ok) throw new Error();
    const { works = [] } = await r.json();
    const guardados = new Set((caja.dataset.guardados || '').split(',').filter(Boolean));
    const sello = document.querySelector('meta[name="sello"]')?.content || '';
    const lista = el('ul', { class: 'libros libros-fila' });
    for (const w of works) {
      if (!/^\/works\/OL\d+W$/.test(w.key || '') || !w.title) continue;
      const libro = {
        ol_key: w.key,
        titulo: String(w.title).slice(0, 200),
        autor: (w.authors || []).slice(0, 2).map((a) => a.name).join(', ').slice(0, 200),
        portada_id: Number.isInteger(w.cover_id) && w.cover_id > 0 ? String(w.cover_id) : '',
        anio: Number.isInteger(w.first_publish_year) ? String(w.first_publish_year) : '',
      };
      lista.append(tarjetaLibro(libro, caja, guardados, sello));
    }
    if (lista.children.length) seccion.querySelector('.estante-cargando')?.replaceWith(lista);
  } catch {
    /* sin Open Library: se queda el enlace para buscar ese tema */
  }
}

function iniciar() {
  const caja = document.getElementById('estantes');
  if (!caja || caja.dataset.listo) return;
  caja.dataset.listo = '1';
  const ver = new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      ver.unobserve(e.target);
      llenar(e.target, caja);
    }
  }, { rootMargin: '400px 0px' });
  caja.querySelectorAll('.estante').forEach((s) => ver.observe(s));
  const res = document.getElementById('resultados');
  if (res && !res.dataset.buscado) { res.dataset.buscado = '1'; buscar(res, caja); }
}

iniciar();
document.addEventListener('necropolis:actualizado', iniciar);
