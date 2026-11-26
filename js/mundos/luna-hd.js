// La luna en alta definición: mares oscuros de bordes irregulares, tierras altas claras,
// cráteres con borde levantado, pico central y rayos de eyección, como la luna real.
// Devuelve el mapa de color y el de relieve (normal map) para una esfera.
import { THREE } from '../mundos.js';

// ruido suave con semilla fija: la misma luna en cada visita
function crearRuido(semilla) {
  const perm = new Uint8Array(512);
  let s = semilla;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const p = Array.from({ length: 256 }, (_, i) => i).sort(() => r() - 0.5);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const grad = (h, x, y) => ((h & 1) ? x : -x) + ((h & 2) ? y : -y);
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
    x -= Math.floor(x); y -= Math.floor(y);
    const u = f(x), v = f(y);
    const a = perm[X] + Y, b = perm[X + 1] + Y;
    const l1 = grad(perm[a], x, y) + u * (grad(perm[b], x - 1, y) - grad(perm[a], x, y));
    const l2 = grad(perm[a + 1], x, y - 1) + u * (grad(perm[b + 1], x - 1, y - 1) - grad(perm[a + 1], x, y - 1));
    return l1 + v * (l2 - l1);
  };
}

export function texturasLuna(normalDesdeAltura, W = 1024) {
  const H = W / 2;
  const ruido = crearRuido(1969);
  const fbm = (x, y, oct) => { let s = 0, a = 0.5, f = 1; for (let o = 0; o < oct; o++) { s += a * ruido(x * f, y * f); a *= 0.5; f *= 2.03; } return s; };
  const alto = new Float32Array(W * H);
  const tono = new Float32Array(W * H);
  // coordenadas en la esfera para que el ruido no tenga costura
  for (let j = 0; j < H; j++) {
    const lat = (j / H - 0.5) * Math.PI;
    for (let i = 0; i < W; i++) {
      const lon = (i / W) * Math.PI * 2;
      const x = Math.cos(lat) * Math.cos(lon), y = Math.sin(lat), z = Math.cos(lat) * Math.sin(lon);
      const mares = fbm(x * 1.4 + 3.1, y * 1.4 + z * 1.1 + 7.7, 5);         // grandes manchas oscuras
      const grano = fbm(x * 9 + z * 3, y * 9 - z * 2, 4);
      const k = j * W + i;
      const esMar = Math.max(0, Math.min(1, (mares + 0.02) * 7));
      tono[k] = 0.8 - esMar * 0.42 + grano * 0.1 + fbm(x * 30, y * 30 + z * 7, 2) * 0.06;
      alto[k] = 0.55 - esMar * 0.25 + grano * 0.18;
    }
  }
  // cráteres: borde levantado, fondo hundido, pico central, y rayos claros en los jóvenes
  let s = 42;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let n = 0; n < 900; n++) {
    const cx = r() * W, cy = H * 0.08 + r() * H * 0.84;
    const R = Math.pow(r(), 4) * 38 + 1.5;
    const joven = r() < 0.05 && R > 12;
    const sx = 1 / Math.max(0.25, Math.cos((cy / H - 0.5) * Math.PI));  // se estiran hacia los polos
    const ext = Math.ceil(R * (joven ? 6 : 1.6));
    for (let dy = -ext; dy <= ext; dy++) for (let dx = -Math.ceil(ext * sx); dx <= Math.ceil(ext * sx); dx++) {
      const yy = Math.round(cy + dy); if (yy < 0 || yy >= H) continue;
      const xx = ((Math.round(cx + dx) % W) + W) % W;
      const d = Math.hypot(dx / sx, dy) / R;
      const k = yy * W + xx;
      if (d < 1) {
        const cuenco = (1 - d * d) * 0.16 * Math.min(1, R / 10);
        alto[k] -= cuenco;
        tono[k] -= cuenco * 0.12;
        if (R > 18 && d < 0.14) alto[k] += (0.14 - d) * 0.5;      // pico central
      } else if (d < 1.35) {
        const borde = Math.cos((d - 1) / 0.35 * Math.PI / 2) * 0.08 * Math.min(1, R / 10);
        alto[k] += borde;
        tono[k] += borde * 0.35;
      } else if (joven) {
        const ang = Math.atan2(dy, dx / sx);
        const rayo = Math.pow(Math.max(0, Math.sin(ang * 9 + n)), 12) * Math.max(0, 1 - (d - 1.35) / 4.6);
        tono[k] += rayo * 0.1;
      }
    }
  }
  const color = document.createElement('canvas'); color.width = W; color.height = H;
  const altura = document.createElement('canvas'); altura.width = W; altura.height = H;
  const gc = color.getContext('2d'); const ga = altura.getContext('2d');
  const ic = gc.createImageData(W, H); const ia = ga.createImageData(W, H);
  for (let k = 0; k < W * H; k++) {
    const t = Math.max(0, Math.min(1, tono[k]));
    ic.data[k * 4] = t * 228; ic.data[k * 4 + 1] = t * 232; ic.data[k * 4 + 2] = t * 230; ic.data[k * 4 + 3] = 255;
    const a = Math.max(0, Math.min(1, alto[k])) * 255;
    ia.data[k * 4] = ia.data[k * 4 + 1] = ia.data[k * 4 + 2] = a; ia.data[k * 4 + 3] = 255;
  }
  gc.putImageData(ic, 0, 0); ga.putImageData(ia, 0, 0);
  const map = new THREE.CanvasTexture(color);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.wrapS = THREE.RepeatWrapping;
  const normalMap = normalDesdeAltura(altura, 3.2);
  normalMap.wrapS = THREE.RepeatWrapping;
  return { map, normalMap };
}
