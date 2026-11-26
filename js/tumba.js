// Página de una canción: cuando ya cargó, pide a cancion-extra.php lo que dicen otras
// APIs (Apple Music, MusicBrainz, más del artista en Deezer) y lo agrega debajo.
// Todo entra como texto (nunca como HTML); los enlaces solo si son https.
import { el } from './dom.js';

const seguro = (u) => typeof u === 'string' && /^https:\/\//.test(u);

async function cargar() {
  const caja = document.querySelector('[data-extra]');
  if (!caja || caja.dataset.cargada) return;
  caja.dataset.cargada = '1';
  let extra;
  try {
    const r = await fetch('cancion-extra.php?id=' + encodeURIComponent(caja.dataset.extra), { credentials: 'same-origin' });
    if (!r.ok) return;
    extra = await r.json();
  } catch { return; }

  // enlaces: se cambian por los exactos que encontraron las APIs
  if (Array.isArray(extra.enlaces) && extra.enlaces.length) {
    const p = el('p', { class: 'cancion-enlaces' }, el('span', { class: 'tenue' }, 'Escúchala completa en'));
    for (const [nombre, url] of extra.enlaces) if (seguro(url)) p.append(el('a', { href: url, target: '_blank', rel: 'noopener' }, nombre));
    caja.querySelector('.cancion-enlaces')?.replaceWith(p);
  }
  if (Array.isArray(extra.datos) && extra.datos.length) {
    const dl = el('dl', { class: 'cancion-datos' });
    for (const [k, v] of extra.datos) dl.append(el('div', {}, el('dt', {}, k), el('dd', {}, v)));
    caja.append(dl);
  }
  if (Array.isArray(extra.mas) && extra.mas.length) {
    const lista = el('ul', { class: 'cancion-mas' });
    for (const c of extra.mas) {
      const li = el('li', {},
        seguro(c.portada) ? el('img', { src: c.portada, alt: '', width: 48, height: 48, loading: 'lazy' }) : el('span', { class: 'cancion-mas-sin', 'aria-hidden': 'true' }, '♪'),
        el('span', { class: 'cancion-mas-texto' }, el('strong', {}, c.titulo), el('span', { class: 'tenue' }, c.album || '')));
      if (seguro(c.muestra)) {
        const b = el('button', { type: 'button', class: 'cancion-mas-play', 'aria-label': 'Escuchar 30 segundos de ' + c.titulo }, '▶');
        b.dataset.muestra = c.muestra;
        li.append(b);
      }
      lista.append(li);
    }
    caja.append(el('p', { class: 'cancion-mas-titulo' }, 'Más de este artista'), lista);
  }
}

// un solo reproductor para las muestras de "Más de este artista"
let sonando = null;
document.addEventListener('click', (e) => {
  const b = e.target.closest('.cancion-mas-play');
  if (!b) return;
  if (sonando && sonando.boton === b && !sonando.audio.paused) { sonando.audio.pause(); b.textContent = '▶'; return; }
  if (sonando) { sonando.audio.pause(); sonando.boton.textContent = '▶'; }
  document.querySelectorAll('audio').forEach((a) => a.pause());
  const audio = new Audio(b.dataset.muestra);
  audio.play().catch(() => {});
  audio.addEventListener('ended', () => { b.textContent = '▶'; });
  b.textContent = '❚❚';
  sonando = { audio, boton: b };
});

cargar();
document.addEventListener('necropolis:actualizado', cargar);
