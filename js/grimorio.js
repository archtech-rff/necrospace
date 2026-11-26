// Foro: pasar las hojas del libro y escribir con pluma.
// Los enlaces con data-pasar cambian de página con una hoja que da la vuelta:
//   data-pasar="adelante" | "atras" | un número de capítulo (se compara con el actual).

let libro = document.querySelector('[data-libro]');
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DURACION = 720; // igual que la animación de css/zonas/grimorio.css

// Prepara un libro (al cargar y cada vez que llega una hoja nueva sin recargar).
function preparar() {
  libro = document.querySelector('[data-libro]');
  if (!libro || libro.dataset.listo) return;
  libro.dataset.listo = '1';
  envejecer();
  // En celular el formulario empieza cerrado para que los hilos queden a la vista.
  const escribir = libro.querySelector('details.escribir');
  if (escribir && matchMedia('(max-width: 820px)').matches && location.hash !== '#abrir') escribir.open = false;
}

// Al llegar a una hoja nueva, la tinta aparece renglón por renglón.
function tintaAparece() {
  if (quieto || !libro) return;
  libro.querySelectorAll('.hoja').forEach((hoja) =>
    [...hoja.children].forEach((hijo, n) => hijo.style.setProperty('--n', n)));
  libro.classList.add('entra');
  setTimeout(() => libro?.classList.remove('entra'), 2200);
}

preparar();
if (libro && sessionStorage.getItem('grimorio-pasando')) tintaAparece();
sessionStorage.removeItem('grimorio-pasando');
document.addEventListener('necropolis:actualizado', preparar);

// Los clics se escuchan en todo el documento: el libro se reemplaza al pasar de hoja.
document.addEventListener('click', (evento) => {
  const enlace = evento.target.closest('[data-libro] a[data-pasar]');
  if (!enlace || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.button !== 0) return;
  if (enlace.getAttribute('aria-current')) return evento.preventDefault(); // ya estás en esa hoja
  evento.preventDefault();
  pasarHoja(direccion(enlace.dataset.pasar), enlace.href);
});

// Mientras se escribe, la tinta está fresca y la pluma se mueve.
const esperas = new WeakMap();
document.addEventListener('input', (evento) => {
  const campo = evento.target.closest('[data-libro] .campo');
  if (!campo) return;
  campo.classList.add('escribiendo');
  clearTimeout(esperas.get(campo));
  esperas.set(campo, setTimeout(() => campo.classList.remove('escribiendo'), 450));
});

function direccion(valor) {
  if (valor === 'adelante' || valor === 'atras') return valor;
  return Number(valor) < Number(libro.dataset.pagina) ? 'atras' : 'adelante';
}

// Levanta una copia de la hoja visible, le da la vuelta y, mientras gira, trae la hoja
// nueva; al terminar la vuelta la pone en su lugar sin recargar la página.
function pasarHoja(hacia, destino) {
  if (libro.querySelector('.hoja-vuela')) return;
  const traer = fetch(destino, { credentials: 'same-origin' });   // empieza ya, en paralelo
  if (!quieto) {
    const unaSola = getComputedStyle(libro).gridTemplateColumns.split(' ').length === 1; // celular
    const origen = libro.querySelector(hacia === 'adelante' || unaSola ? '.hoja-der' : '.hoja-izq');
    const vuela = document.createElement('div');
    vuela.className = 'hoja-vuela ' + hacia;
    vuela.setAttribute('aria-hidden', 'true');
    const frente = origen.cloneNode(true);
    frente.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    const reverso = document.createElement('div');
    reverso.className = 'hoja reverso ' + (hacia === 'adelante' ? 'hoja-izq' : 'hoja-der');
    vuela.append(frente, reverso);
    libro.classList.add('pasa-' + hacia);
    libro.append(vuela);
  }
  const arriba = libro.getBoundingClientRect().top;
  const esperar = new Promise((r) => setTimeout(r, quieto ? 0 : DURACION - 60));
  Promise.all([traer, esperar]).then(async ([respuesta]) => {
    const recibir = window.necropolis?.recibir;
    if (!respuesta.ok || !recibir) throw new Error('sin cambio suave');
    await recibir(respuesta, { historial: true, mismaZona: true });
    // que el libro quede donde estaba en la pantalla, no brincando arriba
    const nuevo = document.querySelector('[data-libro]');
    if (nuevo) scrollBy(0, nuevo.getBoundingClientRect().top - arriba);
    tintaAparece();
  }).catch(() => {
    sessionStorage.setItem('grimorio-pasando', hacia);
    location.href = destino;
  });
}

// Si se vuelve con el botón "atrás" del navegador, el libro no debe quedar a media vuelta.
addEventListener('pageshow', (evento) => {
  if (!evento.persisted || !libro) return;
  libro.querySelector('.hoja-vuela')?.remove();
  libro.classList.remove('pasa-adelante', 'pasa-atras');
});

// ── Un libro viejo: manchas al azar y esquinas rotas, distintas en cada visita ──
function envejecer() {
  const MANCHAS = ['cafe', 'tinta', 'moho', 'agua'];
  const azar = (a, b) => a + Math.random() * (b - a);
  for (const hoja of libro.querySelectorAll(':scope > .hoja')) {
    // manchas: detrás del texto, mezcladas con el papel
    const cuantas = Math.round(azar(2, 4));
    for (let i = 0; i < cuantas; i++) {
      const m = document.createElement('img');
      const tipo = MANCHAS[Math.floor(Math.random() * MANCHAS.length)];
      m.src = `assets/adornos/mancha-${tipo}.webp`;
      m.alt = '';
      m.className = 'mancha';
      const tam = tipo === 'agua' ? azar(180, 320) : tipo === 'tinta' ? azar(40, 90) : azar(70, 160);
      m.style.width = tam + 'px';
      m.style.left = azar(-5, 85) + '%';
      m.style.top = azar(-3, 88) + '%';
      m.style.transform = `rotate(${azar(0, 360)}deg)`;
      m.style.opacity = tipo === 'tinta' ? azar(0.35, 0.7) : azar(0.5, 0.95);
      hoja.prepend(m);
    }
    // esquinas de afuera: alguna rota. Un pedazo dentado del color de la tapa tapa la esquina,
    // así se ve el cuero de abajo y el canto de las hojas sigue en su lugar.
    const izquierda = hoja.classList.contains('hoja-izq');
    for (const [arriba, prob] of [[true, 0.55], [false, 0.45]]) {
      if (Math.random() > prob) continue;
      const pedazo = document.createElement('span');
      pedazo.className = 'esquina-rota';
      const w = azar(34, 70), h = azar(46, 96);
      pedazo.style.width = w + 'px';
      pedazo.style.height = h + 'px';
      pedazo.style[arriba ? 'top' : 'bottom'] = '0';
      pedazo.style[izquierda ? 'left' : 'right'] = '0';
      // triángulo con la orilla rasgada (de la esquina hacia adentro)
      const puntos = ['0% 0%', '100% 0%'];
      for (let k = 1; k < 9; k++) {
        const t = k / 9;
        puntos.push(`${(1 - t) * 100 + azar(-9, 9)}% ${t * 100 + azar(-6, 6)}%`);
      }
      puntos.push('0% 100%');
      const cuero = document.createElement('span');
      cuero.style.clipPath = `polygon(${puntos.join(', ')})`;
      pedazo.append(cuero);
      // girar según la esquina
      const sx = izquierda ? 1 : -1;
      const sy = arriba ? 1 : -1;
      pedazo.style.transform = `scale(${sx}, ${sy})`;
      hoja.append(pedazo);
    }
  }
}
