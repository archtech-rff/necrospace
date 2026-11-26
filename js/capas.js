// Música: escena hecha con capas de imágenes. El fondo y el hechicero se quedan quietos;
// solo las capas de encima (orbe, mano, plumas) flotan y siguen un poco al ratón,
// cada una según su profundidad (data-z), así se separan del fondo. Las cartas de canciones giran en un anillo
// alrededor del orbe; al pasar el ratón por una, el anillo se detiene.

function iniciar() {
  const escena = document.querySelector('.capas');
  if (!escena || escena.dataset.lista) return;
  escena.dataset.lista = '1';
  const escenario = escena.querySelector('.capas-escenario');
  const cartas = [...escena.querySelectorAll('.capas-cartas li')];
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

  escenario.querySelectorAll('.capa').forEach((c) => c.style.setProperty('--z', c.dataset.z || '0'));
  escena.classList.add('vivo');

  let objetivoX = 0, objetivoY = 0, girX = 0, girY = 0;
  let angulo = 0, pausa = false, visible = true, ultimo = performance.now();

  escena.addEventListener('pointermove', (ev) => {
    const caja = escena.getBoundingClientRect();
    objetivoY = ((ev.clientX - caja.left) / caja.width - 0.5) * 16;   // grados a los lados
    objetivoX = -((ev.clientY - caja.top) / caja.height - 0.5) * 10;  // grados arriba y abajo
  });
  escena.addEventListener('pointerleave', () => { objetivoX = 0; objetivoY = 0; });
  escena.querySelector('.capas-cartas').addEventListener('pointerover', (ev) => { pausa = !!ev.target.closest('.carta-cancion'); });
  escena.querySelector('.capas-cartas').addEventListener('pointerleave', () => { pausa = false; });
  escena.addEventListener('focusin', () => { pausa = true; });
  escena.addEventListener('focusout', () => { pausa = false; });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(escena);

  const ancho = () => Math.min(escena.clientWidth * 0.34, 330);

  function colocar(t) {
    const n = cartas.length;
    const radio = n === 1 ? 0 : ancho();
    cartas.forEach((li, i) => {
      const a = angulo + (i / n) * Math.PI * 2;
      const x = Math.cos(a) * radio;
      const z = Math.sin(a) * radio * 0.8;
      const y = Math.sin(a) * 46 + Math.sin(t / 900 + i) * 6;
      li.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${(0.78 + 0.28 * ((z / (radio || 1)) + 1) / 2).toFixed(3)})`;
      li.style.zIndex = String(Math.round(z + 1000));
      li.style.opacity = (0.55 + 0.45 * ((z / (radio || 1)) + 1) / 2).toFixed(2);
    });
  }

  function cuadro(t) {
    const dt = Math.min(64, t - ultimo);
    ultimo = t;
    if (visible) {
      const mecerX = Math.sin(t / 3100) * 2;
      const mecerY = Math.sin(t / 4300) * 3;
      girX += (objetivoX + mecerX - girX) * 0.06;
      girY += (objetivoY + mecerY - girY) * 0.06;
      // girX/girY ya no giran el escenario: mueven solo las capas de encima
      escenario.style.setProperty('--px', (girY * 1.6).toFixed(2) + 'px');
      escenario.style.setProperty('--py', (-girX * 1.6).toFixed(2) + 'px');
      if (!pausa) angulo += dt * 0.00018;
      colocar(t);
    }
    requestAnimationFrame(cuadro);
  }

  if (quieto) colocar(0);
  else requestAnimationFrame(cuadro);
  addEventListener('resize', () => colocar(performance.now()));
}

iniciar();
document.addEventListener('necropolis:actualizado', iniciar);
