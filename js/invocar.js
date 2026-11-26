// Música: buscar canciones en vivo (mientras escribes, sin recargar) y escuchar
// la muestra de 30 segundos antes de elegir. Todo con delegación: sigue funcionando
// aunque el contenido se cambie sin recargar.
import { el } from './dom.js';

let espera = 0;
let pedido = null;
let ultima = '';
const muestra = new Audio();
muestra.preload = 'none';

document.addEventListener('input', (e) => {
  const campo = e.target.closest('form[data-vivo] input[name="q"]');
  if (!campo) return;
  clearTimeout(espera);
  espera = setTimeout(() => buscar(campo.form), 320);
});
document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-vivo]');
  if (!form) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  clearTimeout(espera);
  buscar(form, true);
}, true);

async function buscar(form, aunqueIgual = false) {
  const q = form.q.value.trim();
  const estado = form.querySelector('.buscador-estado');
  const destino = document.getElementById('invocar-form');
  const lista = document.getElementById('canciones-vivas');
  if (!destino || !lista) return;
  if (q === ultima && !aunqueIgual) return;
  ultima = q;
  history.replaceState(null, '', q ? `cementerio.php?q=${encodeURIComponent(q)}#invocar` : 'cementerio.php#invocar');
  if (q.length < 2) {
    pedido?.abort();
    form.classList.remove('buscando');
    estado.textContent = q ? 'Escribe un poco más…' : '';
    destino.hidden = true;
    return;
  }
  pedido?.abort();
  pedido = new AbortController();
  form.classList.add('buscando');
  estado.textContent = 'Invocando…';
  try {
    const r = await fetch(`${form.dataset.vivo}?q=${encodeURIComponent(q)}`, { signal: pedido.signal, credentials: 'same-origin' });
    const datos = await r.json();
    if (!r.ok) throw new Error(datos.error || 'No se pudo buscar.');
    pintar(lista, datos.canciones || []);
    destino.q.value = q;
    destino.hidden = !datos.canciones?.length;
    estado.textContent = datos.canciones?.length
      ? `${datos.canciones.length} ${datos.canciones.length === 1 ? 'canción apareció' : 'canciones aparecieron'}. Elige una.`
      : `No apareció nada con "${q}". Prueba con otro título o revisa cómo se escribe.`;
  } catch (error) {
    if (error.name === 'AbortError') return;
    estado.textContent = error.message === 'Failed to fetch' ? 'Sin conexión. Intenta otra vez.' : error.message;
  } finally {
    if (pedido?.signal.aborted === false) form.classList.remove('buscando');
  }
}

function pintar(lista, canciones) {
  parar();
  const leyenda = lista.querySelector('legend');
  lista.replaceChildren(leyenda, ...canciones.map((c, i) => el('label', { class: 'cancion-opcion' },
    el('input', { type: 'radio', name: 'deezer_id', value: String(c.deezer_id), required: true, checked: i === 0 }),
    el('img', { src: c.portada || 'assets/stickers/cd.svg', alt: '', width: 56, height: 56, loading: 'lazy' }),
    el('span', {}, el('span', { class: 'cancion-titulo' }, c.titulo), el('span', { class: 'tenue' }, c.artista + (c.album ? ' · ' + c.album : ''))),
    c.muestra ? el('button', { type: 'button', class: 'escuchar', 'data-muestra': c.muestra, 'aria-pressed': 'false', 'aria-label': `Escuchar ${c.titulo}` }, '▶') : null,
  )));
}

// Escuchar la muestra: un solo audio para toda la página
document.addEventListener('click', (e) => {
  const boton = e.target.closest('.escuchar');
  if (!boton) return;
  e.preventDefault();
  const sonando = boton.getAttribute('aria-pressed') === 'true';
  parar();
  if (sonando) return;
  muestra.src = boton.dataset.muestra;
  muestra.play().catch(() => {});
  boton.setAttribute('aria-pressed', 'true');
  boton.textContent = '❚❚';
});
muestra.addEventListener('ended', parar);
function parar() {
  muestra.pause();
  for (const b of document.querySelectorAll('.escuchar[aria-pressed="true"]')) { b.setAttribute('aria-pressed', 'false'); b.textContent = '▶'; }
}
