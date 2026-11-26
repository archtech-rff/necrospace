// Mercado: la calle de los puestos se recorre de lado. La rueda del ratón la desliza,
// también se puede arrastrar con el ratón o el dedo, o usar las flechas.
// El cielo se mueve más lento que los locales, para que se sienta profunda.

function iniciar() {
  const pista = document.querySelector('.calle-pista');
  if (!pista || pista.dataset.lista) return;
  pista.dataset.lista = '1';
  const vista = pista.closest('.calle-vista');
  const cielo = vista.querySelector('.calle-cielo');
  const [izq, der] = vista.querySelectorAll('.calle-flecha');
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const pintar = () => {
    cielo.style.setProperty('--px', pista.scrollLeft + 'px');
    const max = pista.scrollWidth - pista.clientWidth - 2;
    izq.disabled = pista.scrollLeft <= 2;
    der.disabled = pista.scrollLeft >= max;
  };
  pista.addEventListener('scroll', pintar, { passive: true });
  addEventListener('resize', pintar);
  pintar();

  // Rueda vertical → la calle avanza. En las orillas deja que la página siga bajando.
  pista.addEventListener('wheel', (ev) => {
    if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) return;   // el touchpad ya va de lado
    const max = pista.scrollWidth - pista.clientWidth;
    const va = ev.deltaY > 0 ? pista.scrollLeft < max - 1 : pista.scrollLeft > 1;
    if (!va) return;
    ev.preventDefault();
    pista.scrollLeft += ev.deltaY * (ev.deltaMode === 1 ? 30 : 1.2);
  }, { passive: false });

  // Arrastrar con el ratón (con el dedo el navegador ya desliza solo).
  pista.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType !== 'mouse' || ev.button !== 0) return;
    const x0 = ev.clientX;
    const s0 = pista.scrollLeft;
    let movio = false;
    const mover = (m) => {
      if (Math.abs(m.clientX - x0) > 6) { movio = true; pista.classList.add('arrastrando'); }
      if (movio) pista.scrollLeft = s0 - (m.clientX - x0);
    };
    const soltar = () => {
      removeEventListener('pointermove', mover);
      removeEventListener('pointerup', soltar);
      // deja pasar un instante para que el clic de soltar no abra un local
      setTimeout(() => pista.classList.remove('arrastrando'), 0);
    };
    addEventListener('pointermove', mover);
    addEventListener('pointerup', soltar);
  });

  for (const b of [izq, der]) {
    b.addEventListener('click', () => {
      pista.scrollBy({ left: Number(b.dataset.dir) * pista.clientWidth * 0.8, behavior: quieto ? 'auto' : 'smooth' });
    });
  }
}

iniciar();
document.addEventListener('necropolis:actualizado', iniciar);
