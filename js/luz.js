// Motor de luz de NecroSpace.
//   [data-luz="0.8"]  → una llama: fuente de luz con su intensidad (0 a 1).
//   [data-sombra]     → un elemento que proyecta sombra en contra de la llama más cercana.
//   [data-cerillo]    → una zona donde el puntero lleva su propia luz.
// El CSS que usa estas variables está en css/luz.css.

const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const punteroFino = matchMedia('(pointer: fine)').matches;
// En celular: sombras fijas, sin recalcular al hacer scroll ni hacer temblar las llamas.
const ligero = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
const ALCANCE = 900; // px: más lejos que esto, una llama ya no afecta

let luces = [];
let sombras = [];
let pendiente = false;
let iniciado = false;

export function iniciarLuz() {
  if (iniciado) return refrescarLuz();
  iniciado = true;
  addEventListener('resize', pedirCalculo);
  if (!ligero) addEventListener('scroll', pedirCalculo, { passive: true });
  if (punteroFino) document.addEventListener('pointermove', moverCerillo, { passive: true });
  if (!quieto && !ligero) setInterval(temblar, 130);
  refrescarLuz();
}

// Llamar cada vez que se agregan o quitan llamas o elementos con sombra.
export function refrescarLuz() {
  luces = [...document.querySelectorAll('[data-luz]')];
  sombras = [...document.querySelectorAll('[data-sombra]')];
  for (const luz of luces) {
    if (luz.style.getPropertyValue('--dur')) continue;
    // Cada llama parpadea a su propio ritmo.
    luz.style.setProperty('--dur', (2.2 + Math.random() * 1.8).toFixed(2) + 's');
    luz.style.setProperty('--ret', (-Math.random() * 3).toFixed(2) + 's');
  }
  pedirCalculo();
}

function pedirCalculo() {
  if (pendiente) return;
  pendiente = true;
  requestAnimationFrame(calcular);
}

// Para cada elemento con sombra: busca la llama más cercana y apunta la sombra al lado contrario.
function calcular() {
  pendiente = false;
  const alto = innerHeight;
  const focos = [];
  for (const luz of luces) {
    const r = luz.getBoundingClientRect();
    if (r.width === 0 || r.bottom < -ALCANCE || r.top > alto + ALCANCE) continue;
    focos.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, fuerza: parseFloat(luz.dataset.luz) || 1 });
  }
  for (const elemento of sombras) {
    const r = elemento.getBoundingClientRect();
    if (r.bottom < 0 || r.top > alto) continue; // fuera de pantalla
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let cerca = null;
    let distancia = ALCANCE;
    for (const foco of focos) {
      const d = Math.hypot(cx - foco.x, cy - foco.y);
      if (d < distancia) { distancia = d; cerca = foco; }
    }
    const estilo = elemento.style;
    if (!cerca || distancia < 1) {
      estilo.removeProperty('--sx');
      estilo.removeProperty('--sy');
      estilo.removeProperty('--s-blur');
      estilo.removeProperty('--luz-cerca');
      continue;
    }
    const largo = Math.min(20, 5 + distancia / 36);
    estilo.setProperty('--sx', (((cx - cerca.x) / distancia) * largo).toFixed(1) + 'px');
    estilo.setProperty('--sy', (((cy - cerca.y) / distancia) * largo).toFixed(1) + 'px');
    estilo.setProperty('--s-blur', Math.round(12 + distancia / 22) + 'px');
    estilo.setProperty('--luz-cerca', (Math.max(0, 1 - distancia / 520) * cerca.fuerza).toFixed(2));
  }
}

// Las sombras tiemblan un poco, como con una llama de verdad.
function temblar() {
  if (document.hidden || luces.length === 0) return;
  const raiz = document.documentElement.style;
  raiz.setProperty('--tx', (Math.random() * 1.6 - 0.8).toFixed(2) + 'px');
  raiz.setProperty('--ty', (Math.random() * 1.6 - 0.8).toFixed(2) + 'px');
}

// El puntero lleva una luz dentro de las zonas [data-cerillo].
function moverCerillo(evento) {
  const zona = evento.target.closest?.('[data-cerillo]');
  if (!zona) return;
  const r = zona.getBoundingClientRect();
  zona.style.setProperty('--px', Math.round(evento.clientX - r.left) + 'px');
  zona.style.setProperty('--py', Math.round(evento.clientY - r.top) + 'px');
}
