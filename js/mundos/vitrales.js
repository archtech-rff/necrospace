// Vitrales con figuras: un ángel con alas, aureola y túnica, hecho de piezas de vidrio
// unidas con plomo, sobre un fondo de vidrios azules y turquesa, con cenefa y una
// filacteria con letras. Todo dibujado en un canvas, pieza por pieza.
import { THREE, ojiva } from '../mundos.js';

const PLOMO = '#0e1212';
const FONDO = ['#0f2c4a', '#173e66', '#1f5f6e', '#12485a', '#244c86', '#0d3b3f', '#1a3354'];
const azar = (a, b) => a + Math.random() * (b - a);

// Vidrio: color con brillo al centro y motas, como vidrio soplado de verdad.
function vidrio(g, color, x, y, r) {
  const d = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r * 1.4);
  d.addColorStop(0, aclarar(color, 0.35));
  d.addColorStop(0.6, color);
  d.addColorStop(1, aclarar(color, -0.35));
  return d;
}
function aclarar(hex, k) {
  const c = new THREE.Color(hex);
  if (k > 0) c.lerp(new THREE.Color('#ffffff'), k); else c.multiplyScalar(1 + k);
  return '#' + c.getHexString();
}

// Llena el área recortada actual con piezas irregulares de vidrio unidas con plomo.
function mosaicoPlomado(g, x0, y0, w, h, paleta, paso, grosor) {
  const cols = Math.ceil(w / paso) + 1;
  const filas = Math.ceil(h / paso) + 1;
  const p = [];
  for (let j = 0; j <= filas; j++) for (let i = 0; i <= cols; i++) {
    const borde = i === 0 || j === 0 || i === cols || j === filas;
    p.push([x0 + i * paso + (borde ? 0 : azar(-0.3, 0.3) * paso), y0 + j * paso + (borde ? 0 : azar(-0.3, 0.3) * paso)]);
  }
  const P = (i, j) => p[j * (cols + 1) + i];
  for (let j = 0; j < filas; j++) for (let i = 0; i < cols; i++) {
    const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
    const tris = Math.random() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
    for (const t of tris) {
      const cx = (t[0][0] + t[1][0] + t[2][0]) / 3;
      const cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
      g.beginPath(); g.moveTo(...t[0]); g.lineTo(...t[1]); g.lineTo(...t[2]); g.closePath();
      g.fillStyle = vidrio(g, paleta[Math.floor(Math.random() * paleta.length)], cx, cy, paso * 0.6);
      g.fill();
      g.strokeStyle = PLOMO; g.lineWidth = grosor; g.stroke();
    }
  }
}

// Pinta una forma (camino) como pieza de vidrio y la parte en pedazos con plomo.
function pieza(g, camino, color, grosor, cortes = 3, sombras = []) {
  g.save();
  camino(); g.clip();
  const r = g.canvas.width;
  g.fillStyle = color; g.fillRect(0, 0, r, g.canvas.height);
  // sombreado pintado a mano (grisalla): pliegues y volumen
  for (const [x1, y1, x2, y2, a] of sombras) {
    const d = g.createLinearGradient(x1, y1, x2, y2);
    d.addColorStop(0, `rgba(10,20,24,${a})`); d.addColorStop(1, 'rgba(10,20,24,0)');
    g.fillStyle = d; g.fillRect(0, 0, r, g.canvas.height);
  }
  // cortes del vidrio: líneas de plomo que atraviesan la pieza
  g.strokeStyle = PLOMO; g.lineWidth = grosor * 0.8;
  for (let k = 0; k < cortes; k++) {
    g.beginPath();
    g.moveTo(azar(0, r), azar(0, g.canvas.height));
    g.quadraticCurveTo(azar(0, r), azar(0, g.canvas.height), azar(0, r), azar(0, g.canvas.height));
    g.stroke();
  }
  g.restore();
  camino(); g.strokeStyle = PLOMO; g.lineWidth = grosor; g.stroke();
}

// figura: 'lycoris' (sostiene una flor) · 'vela' (sostiene un cirio) · 'espada'
export function texturaVitral(ancho, alto, figura = 'lycoris') {
  const c = document.createElement('canvas');
  c.width = ancho; c.height = alto;
  const g = c.getContext('2d');
  const W = ancho, H = alto, cx = W / 2;
  const L = Math.max(3, W * 0.011);            // grosor del plomo

  g.fillStyle = PLOMO; g.fillRect(0, 0, W, H);
  g.save();
  ojiva(g, 4, 4, W - 8, H - 8); g.clip();
  // fondo de vidrios fríos
  mosaicoPlomado(g, 0, 0, W, H, FONDO, W / 7, L);
  // cenefa: cuadritos alternados en la orilla
  g.save();
  ojiva(g, 4, 4, W - 8, H - 8);
  g.lineWidth = W * 0.07; g.strokeStyle = '#0b1416'; g.stroke();
  g.setLineDash([W * 0.04, W * 0.03]);
  g.lineWidth = W * 0.045; g.strokeStyle = '#7fd6d0'; g.stroke();
  g.setLineDash([]);
  g.restore();

  // ── El ángel ──────────────────────────────────────────────────────────────
  const hombro = H * 0.34;
  // alas: plumas largas en abanico
  for (const lado of [-1, 1]) {
    const ala = () => {
      g.beginPath();
      g.moveTo(cx + lado * W * 0.07, hombro);
      g.bezierCurveTo(cx + lado * W * 0.3, H * 0.2, cx + lado * W * 0.46, H * 0.1, cx + lado * W * 0.44, H * 0.2);
      g.bezierCurveTo(cx + lado * W * 0.46, H * 0.36, cx + lado * W * 0.42, H * 0.54, cx + lado * W * 0.34, H * 0.66);
      g.bezierCurveTo(cx + lado * W * 0.26, H * 0.56, cx + lado * W * 0.16, H * 0.46, cx + lado * W * 0.08, H * 0.42);
      g.closePath();
    };
    pieza(g, ala, '#a6dcd8', L, 0, [[cx, hombro, cx + lado * W * 0.45, H * 0.6, 0.55]]);
    // plumas
    g.save(); ala(); g.clip();
    g.strokeStyle = PLOMO; g.lineWidth = L * 0.75;
    for (let k = 0; k < 7; k++) {
      const t = k / 6;
      g.beginPath();
      g.moveTo(cx + lado * W * 0.08, hombro + H * 0.02);
      g.quadraticCurveTo(cx + lado * W * (0.22 + t * 0.1), H * (0.24 + t * 0.12), cx + lado * W * (0.45 - t * 0.08), H * (0.14 + t * 0.52));
      g.stroke();
    }
    g.restore();
  }
  // túnica larga con pliegues
  const tunica = () => {
    g.beginPath();
    g.moveTo(cx - W * 0.075, hombro - H * 0.01);
    g.lineTo(cx + W * 0.075, hombro - H * 0.01);
    g.bezierCurveTo(cx + W * 0.17, H * 0.5, cx + W * 0.22, H * 0.72, cx + W * 0.27, H * 0.84);
    g.lineTo(cx - W * 0.27, H * 0.84);
    g.bezierCurveTo(cx - W * 0.22, H * 0.72, cx - W * 0.17, H * 0.5, cx - W * 0.075, hombro - H * 0.01);
    g.closePath();
  };
  pieza(g, tunica, '#e2ecec', L, 0, [[cx - W * 0.27, H * 0.6, cx, H * 0.6, 0.45], [cx + W * 0.27, H * 0.6, cx + W * 0.05, H * 0.6, 0.3]]);
  g.save(); tunica(); g.clip();
  g.strokeStyle = PLOMO; g.lineWidth = L * 0.8;
  for (let k = -2; k <= 2; k++) {               // pliegues
    g.beginPath(); g.moveTo(cx + k * W * 0.02, hombro + H * 0.06);
    g.quadraticCurveTo(cx + k * W * 0.06, H * 0.62, cx + k * W * 0.1, H * 0.86); g.stroke();
  }
  // cinturón turquesa y cuello
  g.fillStyle = vidrio(g, '#1f6f7a', cx, H * 0.47, W * 0.2);
  g.fillRect(cx - W * 0.2, H * 0.455, W * 0.4, H * 0.025);
  g.restore();
  // manto azul sobre los hombros
  const manto = () => {
    g.beginPath();
    g.moveTo(cx - W * 0.08, hombro);
    g.quadraticCurveTo(cx - W * 0.2, H * 0.48, cx - W * 0.26, H * 0.83);
    g.lineTo(cx - W * 0.2, H * 0.83);
    g.quadraticCurveTo(cx - W * 0.13, H * 0.52, cx - W * 0.04, hombro + H * 0.04);
    g.closePath();
  };
  pieza(g, manto, '#244c86', L, 1);
  // cabeza, cabello negro y aureola
  const halo = () => { g.beginPath(); g.arc(cx, H * 0.255, W * 0.13, 0, Math.PI * 2); };
  pieza(g, halo, '#f3ecd2', L, 0, [[cx, H * 0.15, cx, H * 0.255, 0.2]]);
  g.save(); halo(); g.clip();
  g.strokeStyle = PLOMO; g.lineWidth = L * 0.6;
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * W * 0.09, H * 0.255 + Math.sin(a) * W * 0.09); g.lineTo(cx + Math.cos(a) * W * 0.13, H * 0.255 + Math.sin(a) * W * 0.13); g.stroke(); }
  g.restore();
  const pelo = () => {
    g.beginPath();
    g.ellipse(cx, H * 0.255, W * 0.085, W * 0.1, 0, Math.PI, 0);
    g.lineTo(cx + W * 0.09, hombro + H * 0.01);
    g.lineTo(cx - W * 0.09, hombro + H * 0.01);
    g.closePath();
  };
  pieza(g, pelo, '#15191b', L, 0);
  const cara = () => { g.beginPath(); g.ellipse(cx, H * 0.262, W * 0.058, W * 0.075, 0, 0, Math.PI * 2); };
  pieza(g, cara, '#efe4d6', L, 0, [[cx + W * 0.06, H * 0.26, cx, H * 0.26, 0.3]]);
  // rasgos pintados en grisalla: ojos cerrados y boca
  g.strokeStyle = 'rgba(14,18,18,0.85)'; g.lineWidth = Math.max(1.5, W * 0.006);
  for (const lado of [-1, 1]) { g.beginPath(); g.arc(cx + lado * W * 0.022, H * 0.257, W * 0.014, 0.2, Math.PI - 0.2); g.stroke(); }
  g.beginPath(); g.moveTo(cx, H * 0.262); g.lineTo(cx - W * 0.004, H * 0.272); g.stroke();
  g.beginPath(); g.moveTo(cx - W * 0.012, H * 0.282); g.quadraticCurveTo(cx, H * 0.286, cx + W * 0.012, H * 0.282); g.stroke();

  // lo que sostiene en las manos
  const manos = () => { g.beginPath(); g.ellipse(cx, H * 0.42, W * 0.045, W * 0.03, 0, 0, Math.PI * 2); };
  if (figura === 'espada') {
    const hoja = () => { g.beginPath(); g.moveTo(cx - W * 0.012, H * 0.44); g.lineTo(cx + W * 0.012, H * 0.44); g.lineTo(cx + W * 0.012, H * 0.8); g.lineTo(cx, H * 0.83); g.lineTo(cx - W * 0.012, H * 0.8); g.closePath(); };
    pieza(g, hoja, '#d5dbd9', L, 0);
    const guarda = () => { g.beginPath(); g.rect(cx - W * 0.08, H * 0.43, W * 0.16, H * 0.015); };
    pieza(g, guarda, '#9aa5a2', L, 0);
  } else if (figura === 'vela') {
    const cirio = () => { g.beginPath(); g.rect(cx - W * 0.02, H * 0.34, W * 0.04, H * 0.1); };
    pieza(g, cirio, '#f2efe6', L, 0);
    const llama = () => { g.beginPath(); g.moveTo(cx, H * 0.29); g.quadraticCurveTo(cx + W * 0.03, H * 0.325, cx, H * 0.34); g.quadraticCurveTo(cx - W * 0.03, H * 0.325, cx, H * 0.29); };
    pieza(g, llama, '#ffd98a', L, 0);
  } else {
    // una lycoris roja: el único rojo del vitral
    g.strokeStyle = '#2f5d4a'; g.lineWidth = W * 0.012;
    g.beginPath(); g.moveTo(cx, H * 0.43); g.quadraticCurveTo(cx + W * 0.02, H * 0.38, cx + W * 0.01, H * 0.33); g.stroke();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const petalo = () => {
        g.beginPath();
        g.moveTo(cx + W * 0.01, H * 0.33);
        g.quadraticCurveTo(cx + W * 0.01 + Math.cos(a) * W * 0.05, H * 0.33 + Math.sin(a) * W * 0.03, cx + W * 0.01 + Math.cos(a + 0.4) * W * 0.07, H * 0.33 + Math.sin(a + 0.4) * W * 0.05);
        g.quadraticCurveTo(cx + W * 0.01 + Math.cos(a) * W * 0.02, H * 0.33 + Math.sin(a) * W * 0.015, cx + W * 0.01, H * 0.33);
      };
      pieza(g, petalo, '#c2253a', L * 0.6, 0);
    }
  }
  pieza(g, manos, '#efe4d6', L, 0);

  // filacteria con letras a los pies
  const cinta = () => {
    g.beginPath();
    g.moveTo(cx - W * 0.36, H * 0.87); g.quadraticCurveTo(cx, H * 0.84, cx + W * 0.36, H * 0.87);
    g.lineTo(cx + W * 0.36, H * 0.92); g.quadraticCurveTo(cx, H * 0.89, cx - W * 0.36, H * 0.92); g.closePath();
  };
  pieza(g, cinta, '#efe9da', L, 0);
  g.fillStyle = '#14100e';
  g.font = `400 ${Math.round(W * 0.075)}px "UnifrakturMaguntia", serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(figura === 'espada' ? 'Custos' : figura === 'vela' ? 'Lux aeterna' : 'Memento mori', cx, H * 0.885);
  // estrellas arriba, en la punta del arco
  g.fillStyle = vidrio(g, '#f3ecd2', cx, H * 0.08, W * 0.05);
  g.beginPath();
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 - Math.PI / 2; const r = k % 2 ? W * 0.02 : W * 0.05; g.lineTo(cx + Math.cos(a) * r, H * 0.1 + Math.sin(a) * r); }
  g.closePath(); g.fill(); g.strokeStyle = PLOMO; g.lineWidth = L * 0.7; g.stroke();
  g.restore();

  // marco de piedra/plomo del arco
  ojiva(g, 4, 4, W - 8, H - 8);
  g.strokeStyle = PLOMO; g.lineWidth = L * 2.2; g.stroke();

  // textura del vidrio: motas y burbujas
  const imagen = g.getImageData(0, 0, W, H);
  const d = imagen.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = (Math.random() - 0.5) * 22;
    d[i] = Math.max(0, Math.min(255, d[i] + r)); d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + r)); d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + r));
  }
  g.putImageData(imagen, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Losas de piedra gastadas, con juntas sucias, grietas y brillo donde más se pisa.
export function materialLosas(normalDesdeAltura, repetir = 4) {
  const T = 1024;
  const lienzo = () => { const c = document.createElement('canvas'); c.width = c.height = T; return c; };
  const color = lienzo(); const altura = lienzo(); const brillo = lienzo();
  const gc = color.getContext('2d'); const ga = altura.getContext('2d'); const gb = brillo.getContext('2d');
  gc.fillStyle = '#16191a'; gc.fillRect(0, 0, T, T);
  ga.fillStyle = '#202020'; ga.fillRect(0, 0, T, T);
  gb.fillStyle = '#d0d0d0'; gb.fillRect(0, 0, T, T);
  const filas = 6;
  const altoFila = T / filas;
  for (let f = 0; f < filas; f++) {
    let x = f % 2 ? -azar(60, 160) : 0;
    while (x < T) {
      const w = azar(150, 300);
      const y = f * altoFila;
      const tono = Math.round(azar(52, 84));
      const j = 5;                                   // junta
      gc.fillStyle = `rgb(${tono},${tono + 4},${tono + 5})`;
      gc.fillRect(x + j, y + j, w - j * 2, altoFila - j * 2);
      // manchas y desgaste dentro de la losa
      for (let k = 0; k < 24; k++) {
        const r = azar(6, 50);
        const d = gc.createRadialGradient(0, 0, 0, 0, 0, r);
        d.addColorStop(0, `rgba(${Math.random() < 0.5 ? '0,0,0' : '200,210,210'},${azar(0.03, 0.12)})`); d.addColorStop(1, 'rgba(0,0,0,0)');
        gc.save(); gc.translate(x + azar(0, w), y + azar(0, altoFila)); gc.fillStyle = d; gc.fillRect(-r, -r, r * 2, r * 2); gc.restore();
      }
      // relieve: la losa es alta y un poco abombada, la junta honda
      const domo = ga.createRadialGradient(x + w / 2, y + altoFila / 2, 10, x + w / 2, y + altoFila / 2, Math.max(w, altoFila) * 0.7);
      domo.addColorStop(0, '#dcdcdc'); domo.addColorStop(1, '#a8a8a8');
      ga.fillStyle = domo; ga.fillRect(x + j, y + j, w - j * 2, altoFila - j * 2);
      // grietas
      if (Math.random() < 0.45) {
        let gx = x + azar(10, w - 10); let gy = y + j;
        gc.strokeStyle = 'rgba(8,10,10,0.75)'; ga.strokeStyle = '#303030'; gc.lineWidth = ga.lineWidth = 1.6;
        gc.beginPath(); ga.beginPath(); gc.moveTo(gx, gy); ga.moveTo(gx, gy);
        while (gy < y + altoFila - j) { gx += azar(-14, 14); gy += azar(8, 22); gc.lineTo(gx, gy); ga.lineTo(gx, gy); }
        gc.stroke(); ga.stroke();
      }
      // las losas del centro están pulidas de tanto pisarlas
      const pulido = 1 - Math.min(1, Math.abs(x + w / 2 - T / 2) / (T * 0.45));
      const v = Math.round(200 - pulido * 120 + azar(-20, 20));
      gb.fillStyle = `rgb(${v},${v},${v})`; gb.fillRect(x + j, y + j, w - j * 2, altoFila - j * 2);
      x += w;
    }
  }
  // tierra en las juntas
  gc.globalCompositeOperation = 'source-over';
  const preparar = (tex, esColor) => { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repetir, repetir); tex.anisotropy = 8; if (esColor) tex.colorSpace = THREE.SRGBColorSpace; return tex; };
  return new THREE.MeshStandardMaterial({
    map: preparar(new THREE.CanvasTexture(color), true),
    normalMap: preparar(normalDesdeAltura(altura, 2.5), false),
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: preparar(new THREE.CanvasTexture(brillo), false),
    roughness: 1, metalness: 0,
  });
}
