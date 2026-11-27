// Comunidad: el feed se pone al día solo, como en Twitter. Cada 20 segundos pregunta
// si hay publicaciones nuevas (una petición chiquita, JSON) y, si hay, enseña el botón
// "Ver N publicaciones nuevas". Al tocarlo se cambia solo el contenido, sin recargar.
// Si la pestaña está escondida no pregunta, para no gastar.
const CADA = 20000;
let reloj = null;

const boton = () => document.getElementById('feed-nuevas');
const ultima = () => {
  let max = 0;
  for (const a of document.querySelectorAll('article.entrada[id^="pub-"]')) max = Math.max(max, parseInt(a.id.slice(4), 10) || 0);
  return max;
};

async function preguntar() {
  const b = boton();
  if (!b || document.hidden) return;
  try {
    const url = new URL(b.dataset.url, location.href);
    url.searchParams.set('nuevas', String(ultima()));
    const r = await fetch(url, { credentials: 'same-origin', headers: { 'X-Necro': 'feed' } });
    const { nuevas } = await r.json();
    const caja = boton();
    if (!caja) return;
    if (nuevas > 0) {
      caja.textContent = `↑ Ver ${nuevas >= 20 ? '20+' : nuevas} ${nuevas === 1 ? 'publicación nueva' : 'publicaciones nuevas'}`;
      caja.hidden = false;
    }
  } catch { /* sin red: se vuelve a intentar en la siguiente vuelta */ }
}

document.addEventListener('click', async (e) => {
  const b = e.target.closest('#feed-nuevas');
  if (!b) return;
  b.disabled = true;
  b.textContent = 'Cargando…';
  try {
    await window.necropolis.recibir(await fetch(b.dataset.url, { credentials: 'same-origin' }));
    document.querySelector('.feed')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  } catch { location.href = b.dataset.url; }
});

function arrancar() {
  clearInterval(reloj);
  reloj = setInterval(preguntar, CADA);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) preguntar(); });
arrancar();
