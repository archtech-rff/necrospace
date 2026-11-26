// Muestras de 30 segundos (Deezer): un solo reproductor para toda la página.
// Un botón [data-muestra] toca o pausa su canción; al terminar, si es una lista, sigue la siguiente.
const audio = new Audio();
audio.preload = 'none';
let actual = null;

function marcar(boton, sonando) {
  if (!boton) return;
  boton.classList.toggle('sonando', sonando);
  if (boton.classList.contains('pista-play')) boton.textContent = sonando ? '❚❚' : '▶';
  boton.closest('.pista-fila')?.classList.toggle('sonando', sonando);
}

function tocar(boton) {
  if (actual === boton && !audio.paused) { audio.pause(); return; }
  marcar(actual, false);
  actual = boton;
  audio.src = boton.dataset.muestra;
  audio.play().then(() => marcar(boton, true)).catch(() => marcar(boton, false));
}

audio.addEventListener('pause', () => marcar(actual, false));
audio.addEventListener('ended', () => {
  marcar(actual, false);
  // seguir con la siguiente de la misma lista
  const fila = actual?.closest('.pista-fila')?.nextElementSibling;
  const siguiente = fila?.querySelector('[data-muestra]');
  if (siguiente) tocar(siguiente);
});

document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-muestra]');
  if (!b) return;
  // el botón grande "Escuchar lo más popular" empieza la lista desde la primera
  if (b.hasAttribute('data-cola')) { const primera = document.querySelector('.pistas [data-muestra]'); if (primera) { tocar(primera); return; } }
  tocar(b);
});
