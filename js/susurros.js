// Susurros: las frases flotan por el cielo, rebotan suave en las orillas y se cruzan.
// Agarra una (ratón o dedo) para leerla de cerca; si solo la tocas, se queda quieta
// y resaltada hasta que toques otra cosa. Si la avientas, sale volando.

const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const celular = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
let cuadro = 0;

function iniciar() {
  const cielo = document.getElementById('cielo');
  const lista = document.getElementById('susurros');
  if (!cielo || !lista || cielo.dataset.vivo) return;
  cielo.dataset.vivo = '1';
  cancelAnimationFrame(cuadro);
  cielo.classList.add('flotando');

  const todos = [...lista.children];
  const max = celular ? 24 : 45;
  todos.slice(max).forEach((li) => li.remove());
  let ancho = cielo.clientWidth;
  let alto = cielo.clientHeight;
  const azar = (a, b) => a + Math.random() * (b - a);

  const cosas = todos.slice(0, max).map((li, i) => {
    const largo = li.querySelector('.susurro-texto').textContent.length;
    // las frases cortas se ven más grandes
    li.style.setProperty('--tam', (largo < 20 ? 1.6 : largo < 50 ? 1.2 : 0.95).toFixed(2) + 'rem');
    li.style.setProperty('--giro', azar(-4, 4).toFixed(1) + 'deg');
    li.style.setProperty('--tinta', String(0.55 + Math.random() * 0.45));
    const c = { li, w: 0, h: 0, x: 0, y: 0, vx: azar(-1, 1) * 0.25, vy: azar(-1, 1) * 0.18, agarrado: false, quieto: false, fase: Math.random() * 6.28 };
    if (Math.abs(c.vx) < 0.06) c.vx = 0.08 * Math.sign(c.vx || 1);
    return c;
  });

  function medir() {
    ancho = cielo.clientWidth;
    alto = cielo.clientHeight;
    for (const c of cosas) { c.w = c.li.offsetWidth; c.h = c.li.offsetHeight; }
  }
  medir();
  for (const c of cosas) {
    c.x = azar(0, Math.max(1, ancho - c.w));
    c.y = azar(0, Math.max(1, alto - c.h));
    colocar(c);
  }
  addEventListener('resize', medir);

  function colocar(c) {
    c.li.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0)`;
  }

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(cielo);
  let ultimo = performance.now();
  function paso(t) {
    const dt = Math.min(48, t - ultimo) / 16.7;
    ultimo = t;
    if (visible && !document.hidden && cielo.isConnected) {
      for (const c of cosas) {
        if (c.agarrado || c.quieto) continue;
        c.fase += 0.01 * dt;
        c.x += (c.vx + Math.sin(c.fase) * 0.05) * dt;
        c.y += (c.vy + Math.cos(c.fase * 0.8) * 0.04) * dt;
        // frenar lo que salió aventado, hasta su velocidad de paseo
        const v = Math.hypot(c.vx, c.vy);
        if (v > 0.45) { c.vx *= 0.97; c.vy *= 0.97; }
        if (c.x < 0) { c.x = 0; c.vx = Math.abs(c.vx); }
        if (c.y < 0) { c.y = 0; c.vy = Math.abs(c.vy); }
        if (c.x > ancho - c.w) { c.x = Math.max(0, ancho - c.w); c.vx = -Math.abs(c.vx); }
        if (c.y > alto - c.h) { c.y = Math.max(0, alto - c.h); c.vy = -Math.abs(c.vy); }
        colocar(c);
      }
    }
    if (cielo.isConnected) cuadro = requestAnimationFrame(paso);
  }
  if (!quieto) cuadro = requestAnimationFrame(paso);

  // ── Agarrar, leer y aventar ──
  let leyendo = null;
  const soltarLectura = () => {
    if (!leyendo) return;
    leyendo.quieto = false;
    leyendo.li.classList.remove('leyendo');
    leyendo = null;
    cielo.classList.remove('con-lectura');
  };
  const leer = (c) => {
    soltarLectura();
    leyendo = c;
    c.quieto = true;
    c.li.classList.add('leyendo');
    cielo.classList.add('con-lectura');
    // que quepa ya grande
    requestAnimationFrame(() => {
      c.w = c.li.offsetWidth; c.h = c.li.offsetHeight;
      c.x = Math.min(Math.max(0, c.x), Math.max(0, ancho - c.w));
      c.y = Math.min(Math.max(0, c.y), Math.max(0, alto - c.h));
      colocar(c);
    });
  };

  for (const c of cosas) {
    c.li.tabIndex = 0;
    c.li.setAttribute('role', 'button');
    c.li.setAttribute('aria-label', 'Leer el susurro: ' + c.li.querySelector('.susurro-texto').textContent);
    c.li.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { if (e.target !== c.li) return; e.preventDefault(); leyendo === c ? soltarLectura() : leer(c); }
      if (e.key === 'Escape') soltarLectura();
    });
    c.li.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a, button, form')) return;
      e.preventDefault();
      c.li.setPointerCapture(e.pointerId);
      const inicio = { x: e.clientX, y: e.clientY, cx: c.x, cy: c.y, t: performance.now() };
      let huella = [{ x: e.clientX, y: e.clientY, t: inicio.t }];
      let movido = false;
      c.agarrado = true;
      c.li.classList.add('agarrado');
      if (leyendo && leyendo !== c) soltarLectura();
      const mover = (ev) => {
        const dx = ev.clientX - inicio.x, dy = ev.clientY - inicio.y;
        if (Math.hypot(dx, dy) > 6) movido = true;
        c.x = Math.min(Math.max(0, inicio.cx + dx), Math.max(0, ancho - c.w));
        c.y = Math.min(Math.max(0, inicio.cy + dy), Math.max(0, alto - c.h));
        colocar(c);
        huella.push({ x: ev.clientX, y: ev.clientY, t: performance.now() });
        if (huella.length > 6) huella.shift();
      };
      const soltar = () => {
        c.li.removeEventListener('pointermove', mover);
        c.li.removeEventListener('pointerup', soltar);
        c.li.removeEventListener('pointercancel', soltar);
        c.agarrado = false;
        c.li.classList.remove('agarrado');
        if (!movido) { leyendo === c ? soltarLectura() : leer(c); return; }
        // aventarlo con la velocidad de los últimos movimientos
        const a = huella[0], b = huella[huella.length - 1];
        const ms = Math.max(16, b.t - a.t);
        c.vx = Math.max(-6, Math.min(6, ((b.x - a.x) / ms) * 16.7));
        c.vy = Math.max(-6, Math.min(6, ((b.y - a.y) / ms) * 16.7));
        if (Math.hypot(c.vx, c.vy) < 0.1) { c.vx = 0.12; c.vy = 0.08; }
        if (leyendo === c) soltarLectura();
      };
      c.li.addEventListener('pointermove', mover);
      c.li.addEventListener('pointerup', soltar);
      c.li.addEventListener('pointercancel', soltar);
    });
  }
  cielo.addEventListener('pointerdown', (e) => { if (!e.target.closest('.susurro')) soltarLectura(); });
}

iniciar();
document.addEventListener('necropolis:actualizado', () => {
  // tras susurrar llega una lista nueva: se vuelve a armar el cielo
  const cielo = document.getElementById('cielo');
  if (cielo && !cielo.dataset.vivo) iniciar();
});
