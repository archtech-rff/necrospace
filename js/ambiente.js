// Ambiente: partículas que flotan detrás del contenido y huyen del puntero.
// Cada zona tiene las suyas (chispas de hechizo, motas de polvo, estrellas, pétalos…).
// Se dibujan en un <canvas> fijo; con "reducir movimiento" no se dibuja nada.

const TIPOS = {
  // color: [r, g, b] · n: cuántas por cada millón de pixeles · v: velocidad · t: tamaño
  luciernagas: { color: [150, 235, 190], n: 26, v: 0.25, t: [1.2, 2.6], brillo: 14, pulso: true },
  motas: { color: [244, 231, 192], n: 34, v: 0.12, t: [0.6, 1.6], brillo: 6, sube: true },
  estrellas: { color: [226, 240, 255], n: 150, v: 0, t: [0.4, 1.5], brillo: 5, pulso: true, fugaz: true },
  destellos: { color: [200, 245, 240], n: 30, v: 0.04, t: [0.6, 1.8], brillo: 10, pulso: true, cruz: true },
  // chispas de hechizo: suben y titilan en cruz
  chispas: { color: [170, 240, 234], n: 40, v: 0.18, t: [0.6, 1.9], brillo: 12, pulso: true, cruz: true, sube: true },
  petalos: { color: [194, 37, 58], n: 12, v: 0.35, t: [2.2, 4], brillo: 0, cae: true },
};

const POR_ZONA = {
  cementerio: 'chispas', capilla: 'motas', grimorio: 'motas', mercado: 'motas',
  relicario: 'destellos', oraculo: 'estrellas', eventos: 'estrellas', aquelarre: 'petalos', criptas: 'petalos', entrar: 'petalos',
};

export function iniciarAmbiente() {
  const zona = document.body.dataset.zona;
  if (zona === 'portada' || matchMedia('(prefers-reduced-motion: reduce), (max-width: 900px), (pointer: coarse)').matches) return;
  const tipo = TIPOS[POR_ZONA[zona] ?? 'petalos'];

  const lienzo = document.createElement('canvas');
  lienzo.id = 'ambiente';
  lienzo.setAttribute('aria-hidden', 'true');
  document.body.prepend(lienzo);
  const pincel = lienzo.getContext('2d');
  const escala = Math.min(devicePixelRatio || 1, 1.5);
  let ancho = 0, alto = 0, cosas = [], fugaz = null;
  const puntero = { x: -999, y: -999 };

  const azar = (a, b) => a + Math.random() * (b - a);
  const nueva = (arriba = false) => ({
    x: azar(0, ancho), y: arriba ? -10 : azar(0, alto),
    vx: azar(-1, 1) * tipo.v, vy: tipo.cae ? azar(0.4, 1) * tipo.v * 1.6 : tipo.sube ? -azar(0.3, 1) * tipo.v : azar(-1, 1) * tipo.v,
    t: azar(...tipo.t), fase: azar(0, 6.28), ritmo: azar(0.4, 1.6), giro: azar(0, 6.28),
  });

  function medir() {
    ancho = innerWidth; alto = innerHeight;
    lienzo.width = ancho * escala; lienzo.height = alto * escala;
    pincel.setTransform(escala, 0, 0, escala, 0, 0);
    const cuantas = Math.max(6, Math.round(tipo.n * (ancho * alto) / 1e6));
    cosas = Array.from({ length: cuantas }, () => nueva());
  }

  function cuadro(ms) {
    if (document.hidden) return requestAnimationFrame(cuadro);
    const s = ms / 1000;
    pincel.clearRect(0, 0, ancho, alto);
    const [r, g, b] = tipo.color;
    for (const c of cosas) {
      // deriva suave + el puntero las empuja
      c.x += c.vx + Math.sin(s * c.ritmo + c.fase) * tipo.v * 0.6;
      c.y += c.vy + Math.cos(s * c.ritmo * 0.7 + c.fase) * tipo.v * 0.3;
      const dx = c.x - puntero.x, dy = c.y - puntero.y, d2 = dx * dx + dy * dy;
      if (d2 < 16000 && d2 > 1) { const f = (1 - d2 / 16000) * 2.2 / Math.sqrt(d2); c.x += dx * f; c.y += dy * f; }
      if (c.x < -20) c.x = ancho + 20; else if (c.x > ancho + 20) c.x = -20;
      if (c.y < -20) c.y = alto + 20; else if (c.y > alto + 20) Object.assign(c, nueva(true));

      const luz = tipo.pulso ? 0.25 + 0.75 * Math.max(0, Math.sin(s * c.ritmo + c.fase)) ** 2 : 0.55 + 0.45 * Math.sin(s * c.ritmo + c.fase);
      pincel.globalAlpha = Math.max(0.05, luz);
      pincel.fillStyle = `rgb(${r}, ${g}, ${b})`;
      pincel.shadowColor = `rgba(${r}, ${g}, ${b}, 0.9)`;
      pincel.shadowBlur = tipo.brillo * luz;
      if (tipo.cae) {            // pétalo: una hoja delgada que gira
        pincel.save(); pincel.translate(c.x, c.y); pincel.rotate(c.giro + s * c.ritmo);
        pincel.beginPath(); pincel.ellipse(0, 0, c.t * 1.8, c.t * 0.55, 0, 0, 6.28); pincel.fill(); pincel.restore();
      } else if (tipo.cruz) {    // destello: una estrella de cuatro puntas
        const l = c.t * 4 * luz;
        pincel.beginPath(); pincel.moveTo(c.x - l, c.y); pincel.quadraticCurveTo(c.x, c.y, c.x, c.y - l); pincel.quadraticCurveTo(c.x, c.y, c.x + l, c.y);
        pincel.quadraticCurveTo(c.x, c.y, c.x, c.y + l); pincel.quadraticCurveTo(c.x, c.y, c.x - l, c.y); pincel.fill();
      } else {
        pincel.beginPath(); pincel.arc(c.x, c.y, c.t, 0, 6.28); pincel.fill();
      }
    }
    // estrella fugaz de vez en cuando
    if (tipo.fugaz) {
      if (!fugaz && Math.random() < 0.004) fugaz = { x: azar(0.2, 0.9) * ancho, y: azar(0, 0.3) * alto, vida: 1 };
      if (fugaz) {
        pincel.globalAlpha = fugaz.vida; pincel.shadowBlur = 12; pincel.strokeStyle = `rgb(${r}, ${g}, ${b})`; pincel.lineWidth = 1.6;
        pincel.beginPath(); pincel.moveTo(fugaz.x, fugaz.y); pincel.lineTo(fugaz.x + 90 * fugaz.vida, fugaz.y - 34 * fugaz.vida); pincel.stroke();
        fugaz.x -= 9; fugaz.y += 3.4; fugaz.vida -= 0.02;
        if (fugaz.vida <= 0) fugaz = null;
      }
    }
    pincel.globalAlpha = 1; pincel.shadowBlur = 0;
    requestAnimationFrame(cuadro);
  }

  addEventListener('resize', medir);
  addEventListener('pointermove', (e) => { puntero.x = e.clientX; puntero.y = e.clientY; }, { passive: true });
  addEventListener('pointerleave', () => { puntero.x = puntero.y = -999; });
  medir();
  requestAnimationFrame(cuadro);
}
