// Portada: escritorio de los 2000. Las ventanas se arrastran desde su barra,
// se minimizan y se cierran (al recargar vuelven a aparecer).
// Sin JavaScript todo se ve igual, solo que fijo.

const escritorio = document.querySelector('.escritorio');
if (escritorio) {
  const ventanas = [...escritorio.querySelectorAll('.ventana')];
  const tareas = escritorio.querySelector('.tareas');
  const grande = matchMedia('(min-width: 961px)');
  let arriba = 10;

  // Trae una ventana al frente y marca su botón en la barra de tareas.
  function activar(v) {
    ventanas.forEach((otra) => otra.classList.toggle('activa', otra === v));
    v.style.zIndex = String(++arriba);
  }
  function mostrar(v, visible) {
    v.hidden = !visible;
    v.boton?.setAttribute('aria-pressed', String(visible));
    if (visible) activar(v);
  }

  for (const v of ventanas) {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'tarea';
    boton.textContent = v.dataset.titulo;
    boton.setAttribute('aria-pressed', 'true');
    boton.addEventListener('click', () => {
      if (v.hidden) mostrar(v, true);
      else if (v.classList.contains('activa')) mostrar(v, false);
      else activar(v);
    });
    tareas?.append(boton);
    v.boton = boton;

    v.addEventListener('pointerdown', () => activar(v));
    v.querySelectorAll('[data-ventana]').forEach((b) => b.addEventListener('click', () => {
      mostrar(v, false);
      if (tareas) v.boton.focus();
    }));

    // Arrastrar desde la barra (solo en pantallas grandes).
    const barra = v.querySelector('.ventana-barra');
    barra.addEventListener('pointerdown', (ev) => {
      if (!grande.matches || ev.button !== 0 || ev.target.closest('button')) return;
      const caja = v.getBoundingClientRect();
      const zona = v.offsetParent.getBoundingClientRect();
      const dx = ev.clientX - caja.left;
      const dy = ev.clientY - caja.top;
      v.classList.add('arrastrando');
      barra.setPointerCapture(ev.pointerId);
      const mover = (m) => {
        const x = Math.min(Math.max(m.clientX - zona.left - dx, -caja.width + 80), zona.width - 80);
        const y = Math.min(Math.max(m.clientY - zona.top - dy, 0), zona.height - 40);
        Object.assign(v.style, { left: x + 'px', top: y + 'px', right: 'auto' });
      };
      const soltar = () => {
        v.classList.remove('arrastrando');
        barra.removeEventListener('pointermove', mover);
        barra.removeEventListener('pointerup', soltar);
      };
      barra.addEventListener('pointermove', mover);
      barra.addEventListener('pointerup', soltar);
    });
  }
  if (ventanas[0]) activar(ventanas[0]);

}
