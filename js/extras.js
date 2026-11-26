// Detalles que visten todo el sitio: los pétalos que caen al hacer clic
// y el cálculo de la fase de la luna (la usa el cementerio 3D).
import { el } from './dom.js';

const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
let listo = false;

export function iniciarExtras() {
  if (listo) return;
  listo = true;
  if (!quieto) document.addEventListener('pointerdown', soltarPetalos);
}

// Qué tan avanzado va el ciclo lunar: 0 = nueva, 0.5 = llena, 1 = nueva otra vez.
export function edadDeLaLuna(fecha = new Date()) {
  const CICLO = 29.530588853;                        // días entre dos lunas nuevas
  const LUNA_NUEVA = Date.UTC(2000, 0, 6, 18, 14);   // una luna nueva conocida
  const dias = (fecha.getTime() - LUNA_NUEVA) / 86400000;
  return (((dias % CICLO) + CICLO) % CICLO) / CICLO;
}

// ── Pétalos al hacer clic ───────────────────────────────────────────────────
function soltarPetalos(evento) {
  if (evento.target.closest('input, textarea, select, #cementerio')) return;
  for (let i = 0; i < 7; i++) {
    const petalo = el('span', { class: 'petalo', 'aria-hidden': 'true' });
    petalo.style.left = evento.clientX + 'px';
    petalo.style.top = evento.clientY + 'px';
    petalo.style.setProperty('--dx', Math.round((Math.random() - 0.5) * 120) + 'px');
    petalo.style.setProperty('--dy', Math.round(40 + Math.random() * 90) + 'px');
    petalo.style.setProperty('--giro', Math.round((Math.random() - 0.5) * 540) + 'deg');
    petalo.style.animationDuration = (0.9 + Math.random() * 0.6).toFixed(2) + 's';
    document.body.append(petalo);
    petalo.addEventListener('animationend', () => petalo.remove());
  }
}
