// Adornos al azar en cada visita: colgantes de plata que cuelgan del friso y se mecen,
// sellos de fotocopia vkei (cruces, alas, ataúdes, rosas negras) en las orillas,
// piezas de cromo y2k (corazones, estrellas, destellos) y alguna pegatina en las cajas.
const RUTA = 'assets/adornos/';
const SELLOS = ['cruz-gastada', 'cruz-invertida', 'mira', 'sello', 'alfiler', 'corazon-espinas',
  'mariposa-tribal', 'cruz-alada', 'ataud', 'rosa-negra', 'calavera-mono'];
const CROMOS = ['corazon-cromo', 'estrellas', 'destello'];
const COLGANTES = ['colgante-cruz', 'colgante-patada', 'colgante-rosario', 'colgante-corazon', 'colgante-luna'];
const PEGATINAS = ['corazon-cromo', 'destello', 'estrellas', 'colgante-corazon'];
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const azar = (a, b) => a + Math.random() * (b - a);
const uno = (lista) => lista[Math.floor(Math.random() * lista.length)];

export function iniciarAdornos() {
  colgantes();
  pegatinas();
  document.addEventListener('necropolis:actualizado', pegatinas);
  // los sellos se acomodan cuando la página ya tiene su alto final
  if (document.readyState === 'complete') sellos();
  else addEventListener('load', sellos, { once: true });
}

function colgantes() {
  const friso = document.getElementById('friso');
  if (!friso) return;
  const cuantos = innerWidth > 1100 ? 3 : 2;   // pocos: adornan sin estorbar
  // repartidos en franjas para que no se amontonen
  for (let i = 0; i < cuantos; i++) {
    const franja = 100 / cuantos;
    const x = azar(i * franja + franja * 0.2, (i + 1) * franja - franja * 0.2);
    const c = document.createElement('span');
    c.className = 'colgante';
    c.setAttribute('aria-hidden', 'true');
    c.style.left = x + '%';
    c.style.setProperty('--largo', Math.round(azar(26, 120)) + 'px');
    c.style.setProperty('--dur', azar(3.2, 5.6).toFixed(2) + 's');
    c.style.setProperty('--retraso', (-azar(0, 5)).toFixed(2) + 's');
    c.style.setProperty('--giro', azar(2, 5).toFixed(1) + 'deg');
    const img = document.createElement('img');
    img.src = RUTA + uno(COLGANTES) + '.svg';
    img.alt = '';
    img.style.width = Math.round(azar(18, 30)) + 'px';
    c.append(img);
    friso.append(c);
  }
}

function sellos() {
  const ancho = document.documentElement.clientWidth;
  const orilla = (ancho - 1180) / 2;          // espacio libre a cada lado del contenido
  const capa = document.createElement('div');
  capa.className = 'sellos';
  capa.setAttribute('aria-hidden', 'true');
  const alto = document.documentElement.scrollHeight;
  // destellos de cuatro puntas, chiquitos, que titilan por toda la página
  for (let i = 0, n = Math.round(alto / 1000); i < n; i++) {
    const d = document.createElement('img');
    d.src = RUTA + 'destello.svg';
    d.alt = '';
    d.className = 'centella';
    d.style.width = Math.round(azar(12, 30)) + 'px';
    d.style.top = Math.round(azar(300, alto - 100)) + 'px';
    d.style.left = (Math.random() < 0.5 ? azar(1, 12) : azar(88, 98)).toFixed(1) + '%';
    d.style.animationDelay = (-azar(0, 6)).toFixed(2) + 's';
    d.style.animationDuration = azar(3.5, 7).toFixed(2) + 's';
    capa.append(d);
  }
  const escena = document.querySelector('.escena-zona, .escena');
  const desde = escena ? escena.getBoundingClientRect().bottom + scrollY + 40 : 260;
  const paso = 1100;   // uno cada pantalla y media, más o menos
  let lado = Math.random() < 0.5 ? -1 : 1;
  for (let y = desde; y < alto - 300; y += paso * azar(0.7, 1.2)) {
    const s = document.createElement('img');
    const esCromo = Math.random() < 0.3;
    s.src = RUTA + uno(esCromo ? CROMOS : SELLOS) + '.svg';
    s.alt = '';
    if (esCromo) s.className = 'cromo';
    const tam = orilla > 90 ? azar(70, Math.min(170, orilla * 1.5)) : azar(90, 150);
    s.style.width = Math.round(tam) + 'px';
    s.style.top = Math.round(y) + 'px';
    // en pantallas anchas van en las orillas; en angostas, muy tenues detrás del contenido
    if (orilla > 90) {
      s.style.left = lado < 0 ? Math.round(azar(8, Math.max(10, orilla - tam - 8))) + 'px' : 'auto';
      s.style.right = lado > 0 ? Math.round(azar(8, Math.max(10, orilla - tam - 8))) + 'px' : 'auto';
      s.style.opacity = (esCromo ? azar(0.45, 0.7) : azar(0.16, 0.34)).toFixed(2);
    } else {
      continue;   // en pantallas angostas no hay orillas libres: nada detrás del texto
    }
    s.style.transform = `rotate(${azar(-24, 24).toFixed(1)}deg)`;
    if (!quieto && Math.random() < 0.4) s.classList.add('sello-late');
    capa.append(s);
    lado = -lado;
  }
  document.body.append(capa);
}

// Pegatinas de cromo en la esquina de algunas cajas (una de cada tres, más o menos).
function pegatinas() {
  for (const caja of document.querySelectorAll('main .marco:not([data-pegatina])')) {
    caja.dataset.pegatina = '';
    if (caja.offsetWidth < 520 || Math.random() > 0.15) continue;
    const p = document.createElement('img');
    p.src = RUTA + uno(PEGATINAS) + '.svg';
    p.alt = '';
    p.className = 'pegatina';
    p.setAttribute('aria-hidden', 'true');
    p.style.width = Math.round(azar(34, 54)) + 'px';
    p.style.setProperty('--giro', azar(-28, 28).toFixed(1) + 'deg');
    p.style[Math.random() < 0.5 ? 'left' : 'right'] = Math.round(azar(-14, 30)) + 'px';
    caja.append(p);
  }
}
