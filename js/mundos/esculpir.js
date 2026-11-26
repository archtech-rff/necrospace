// Esculpir formas orgánicas (caras, manos) en 3D: se describen con una función de
// distancia (SDF: negativa adentro, positiva afuera) hecha de piezas que se funden,
// y aquí se convierten en malla con "surface nets". Las normales salen de la propia
// función, así la piel queda lisa, y la oclusión (las sombras de los pliegues) también.
import { THREE } from '../mundos.js';

// ── Piezas ──────────────────────────────────────────────────────────────────
export function elipse(cx, cy, cz, rx, ry, rz) {
  return (x, y, z) => {
    const qx = (x - cx) / rx, qy = (y - cy) / ry, qz = (z - cz) / rz;
    const k0 = Math.sqrt(qx * qx + qy * qy + qz * qz);
    const k1 = Math.sqrt((qx / rx) ** 2 + (qy / ry) ** 2 + (qz / rz) ** 2) || 1e-6;
    return (k0 * (k0 - 1)) / k1;
  };
}
// cápsula que se adelgaza de ra a rb
export function capsula(a, b, ra, rb = ra) {
  const [ax, ay, az] = a;
  const bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az;
  const bb = bx * bx + by * by + bz * bz || 1e-9;
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az;
    const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / bb));
    const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * h);
  };
}
// unión suave y resta suave
export function suave(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export function quitar(d, hueco, k) {
  return -suave(-d, hueco, k);
}

// ── De función a malla ──────────────────────────────────────────────────────
// sdf(x,y,z), caja [min, max], paso = tamaño del voxel. Devuelve BufferGeometry
// con normales y un atributo de color con la oclusión (blanco = al aire, oscuro = pliegue).
export function esculpir(sdf, min, max, paso, { tinte = null, oclusion = 0.06 } = {}) {
  const [x0, y0, z0] = min;
  const nx = Math.ceil((max[0] - x0) / paso) + 1;
  const ny = Math.ceil((max[1] - y0) / paso) + 1;
  const nz = Math.ceil((max[2] - z0) / paso) + 1;

  // 1) rejilla gruesa: así solo se calcula fino cerca de la superficie
  const G = 4;
  const gx = Math.ceil((nx - 1) / G) + 1, gy = Math.ceil((ny - 1) / G) + 1, gz = Math.ceil((nz - 1) / G) + 1;
  const gruesa = new Float32Array(gx * gy * gz);
  for (let k = 0; k < gz; k++) for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) {
    gruesa[i + gx * (j + gy * k)] = sdf(x0 + i * G * paso, y0 + j * G * paso, z0 + k * G * paso);
  }
  const banda = G * paso * 1.4;     // la gruesa se equivoca a lo más ~3.5 pasos
  const v = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) {
    const ck = Math.round(k / G), z = z0 + k * paso;
    for (let j = 0; j < ny; j++) {
      const cj = Math.round(j / G), y = y0 + j * paso;
      for (let i = 0; i < nx; i++) {
        const c = gruesa[Math.round(i / G) + gx * (cj + gy * ck)];
        v[i + nx * (j + ny * k)] = Math.abs(c) > banda ? c : sdf(x0 + i * paso, y, z);
      }
    }
  }

  // 2) un vértice por celda que cruza la superficie (promedio de los cruces)
  const cx = nx - 1, cy = ny - 1, cz = nz - 1;
  const indice = new Int32Array(cx * cy * cz).fill(-1);
  const pos = [];
  const esquinas = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const aristas = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const val = new Float32Array(8);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
    let dentro = 0;
    for (let e = 0; e < 8; e++) {
      const [a, b, c] = esquinas[e];
      val[e] = v[(i + a) + nx * ((j + b) + ny * (k + c))];
      if (val[e] < 0) dentro++;
    }
    if (dentro === 0 || dentro === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [e0, e1] of aristas) {
      const a = val[e0], b = val[e1];
      if ((a < 0) === (b < 0)) continue;
      const t = a / (a - b);
      const p = esquinas[e0], q = esquinas[e1];
      sx += p[0] + (q[0] - p[0]) * t; sy += p[1] + (q[1] - p[1]) * t; sz += p[2] + (q[2] - p[2]) * t;
      n++;
    }
    indice[i + cx * (j + cy * k)] = pos.length / 3;
    pos.push(x0 + (i + sx / n) * paso, y0 + (j + sy / n) * paso, z0 + (k + sz / n) * paso);
  }

  // 3) caras: una por cada arista de la rejilla que cruza la superficie
  const caras = [];
  const celda = (i, j, k) => indice[i + cx * (j + cy * k)];
  const quad = (a, b, c, d, dentroPrimero) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (dentroPrimero) caras.push(a, b, c, a, c, d);
    else caras.push(a, c, b, a, d, c);
  };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const f0 = v[i + nx * (j + ny * k)] < 0;
    if (i < cx && j > 0 && k > 0 && j < ny - 1 && k < nz - 1 && f0 !== (v[i + 1 + nx * (j + ny * k)] < 0)) {
      quad(celda(i, j - 1, k - 1), celda(i, j, k - 1), celda(i, j, k), celda(i, j - 1, k), f0);
    }
    if (j < cy && i > 0 && k > 0 && i < nx - 1 && k < nz - 1 && f0 !== (v[i + nx * (j + 1 + ny * k)] < 0)) {
      quad(celda(i - 1, j, k - 1), celda(i - 1, j, k), celda(i, j, k), celda(i, j, k - 1), f0);
    }
    if (k < cz && i > 0 && j > 0 && i < nx - 1 && j < ny - 1 && f0 !== (v[i + nx * (j + ny * (k + 1))] < 0)) {
      quad(celda(i - 1, j - 1, k), celda(i, j - 1, k), celda(i, j, k), celda(i - 1, j, k), f0);
    }
  }

  // 4) normales desde la función y oclusión ambiental (cuánto aire hay alrededor)
  const nv = pos.length / 3;
  const normales = new Float32Array(nv * 3);
  const colores = new Float32Array(nv * 3);
  const h = paso * 0.5;
  for (let q = 0; q < nv; q++) {
    const x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2];
    let gxn = sdf(x + h, y, z) - sdf(x - h, y, z);
    let gyn = sdf(x, y + h, z) - sdf(x, y - h, z);
    let gzn = sdf(x, y, z + h) - sdf(x, y, z - h);
    const l = Math.hypot(gxn, gyn, gzn) || 1;
    gxn /= l; gyn /= l; gzn /= l;
    normales.set([gxn, gyn, gzn], q * 3);
    let ao = 0;
    for (let s = 1; s <= 4; s++) {
      const d = oclusion * s / 4;
      ao += (d - sdf(x + gxn * d, y + gyn * d, z + gzn * d)) / (2 ** s);
    }
    const luz = Math.max(0.12, Math.min(1, 1 - ao * (14 / oclusion) * 0.06));
    const t = tinte ? tinte(x, y, z) : [1, 1, 1];
    colores.set([t[0] * luz, t[1] * luz, t[2] * luz], q * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normales, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colores, 3));
  geo.setIndex(caras);
  geo.computeBoundingSphere();
  return geo;
}
