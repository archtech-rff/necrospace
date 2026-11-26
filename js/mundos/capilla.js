// Capilla: la nave de una iglesia gótica de noche. Al fondo, un ventanal y un rosetón
// por donde entra la luz de luna en rayos; enfrente, el altar. Cada confesión viva es
// una vela sobre las gradas del altar: entre más le queda, más alta y más brillante.
import {
  escenario, crearVela, sembrarLycoris, particulas, materialMuro, materialRuido, columna, arcoOjival,
  rayoDeLuz, irA, azar, THREE, ventanal, roseton, materialPiedra, texturaResplandor, normalDesdeAltura,
} from '../mundos.js';
import { texturaVitral, materialLosas } from './vitrales.js';

export function crear(canvas, { velas = [] }) {
  const mundo = escenario(canvas, { fondo: 0x07090a, niebla: 0x0f1516, densidad: 0.02 });
  if (!mundo) return false;
  const { escena } = mundo;
  mundo.vista = { pos: new THREE.Vector3(0, 2.2, 8), mira: new THREE.Vector3(0, 2.6, -3), ancho: mundo.movil ? 6.5 : 10.5, paralaje: 1 };

  escena.add(new THREE.HemisphereLight(0x6d8f97, 0x0b0d0e, 0.9));
  mundo.renderer.toneMappingExposure = 1.35;

  // ── Piso y muros ──────────────────────────────────────────────────────────
  // Piso de losas de piedra gastadas, pulidas por el paso en el centro
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), materialLosas(normalDesdeAltura, 5));
  piso.rotation.x = -Math.PI / 2;
  piso.receiveShadow = true;
  escena.add(piso);
  // alfombra de terciopelo por el pasillo, gastada en las orillas
  {
    const c = document.createElement('canvas'); c.width = 128; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#0d2426'; g.fillRect(0, 0, 128, 512);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '127,214,208' : '0,0,0'},${Math.random() * 0.08})`; g.fillRect(Math.random() * 128, Math.random() * 512, 1, 3); }
    g.strokeStyle = '#9aa5a2'; g.lineWidth = 3; g.strokeRect(10, -10, 108, 540);
    g.setLineDash([6, 8]); g.strokeRect(18, -10, 92, 540);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 4);
    const alfombra = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 14), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
    alfombra.rotation.x = -Math.PI / 2; alfombra.position.set(0, 0.012, 4.2);
    alfombra.receiveShadow = true;
    escena.add(alfombra);
  }

  const muro = materialMuro([5, 3], 0x8d999a);
  const fondoMuro = new THREE.Mesh(new THREE.PlaneGeometry(30, 16), muro);
  fondoMuro.position.set(0, 8, -8);
  fondoMuro.receiveShadow = true;
  escena.add(fondoMuro);
  for (const lado of [-1, 1]) {
    const lateral = new THREE.Mesh(new THREE.PlaneGeometry(30, 16), materialMuro([5, 3], 0x6f7b7c));
    lateral.position.set(lado * 9, 8, 0);
    lateral.rotation.y = -lado * Math.PI / 2;
    escena.add(lateral);
  }

  // ── Vitrales: ventanal en ojiva y rosetón arriba, con luz propia ──────────
  const vidrios = [];
  const hacerVentanal = (w, h, figura) => {
    const tex = texturaVitral(Math.round(420 * w / h * 2), 840, figura);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false }));
    vidrios.push(m);
    return m;
  };
  const central = hacerVentanal(2.6, 5.4, 'lycoris');
  central.position.set(0, 6.4, -7.95);
  const rosa = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    roseton(c.getContext('2d'), 256, 256, 220);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false }));
    vidrios.push(m);
    return m;
  })();
  rosa.position.set(0, 11.2, -7.94);
  escena.add(central, rosa);
  // resplandor que sale de cada vidrio
  const resplandor = (x, y, w, h, color) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mundo.texResplandor ??= texturaResplandor('rgba(150,225,225,0.9)'), color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.55 }));
    s.position.set(x, y, -7.9);
    s.scale.set(w, h, 1);
    escena.add(s);
    vidrios.push(s);
  };
  resplandor(0, 6.4, 6, 9, 0x8fdcd6);
  resplandor(0, 11.2, 5.5, 5.5, 0xb4c3de);
  for (const lado of [-1, 1]) {
    const v = hacerVentanal(1.3, 3.6, lado < 0 ? 'vela' : 'espada');
    v.position.set(lado * 4.2, 5.4, -7.95);
    escena.add(v);
    resplandor(lado * 4.2, 5.4, 3, 5.5, 0x6f9fb5);
  }
  // marco de piedra del ventanal
  const piedraArco = materialRuido(['#5a6566', '#4d5758', '#687374', '#3a4344'], [1, 1]);
  const marco = arcoOjival(piedraArco, 2.75, 5.6, 0.32, 0.4);
  marco.position.set(0, 3.6, -8);
  escena.add(marco);

  // Luz de luna que entra por el ventanal y cae sobre el altar
  const luna = new THREE.SpotLight(0x9fd8e0, 60, 30, 0.42, 0.7, 1.4);
  luna.position.set(0, 9, -7.6);
  luna.target.position.set(0, 0, 0.5);
  luna.castShadow = true;
  luna.shadow.mapSize.set(1024, 1024);
  escena.add(luna, luna.target);
  const rayos = [];
  for (const [x, inclina, op] of [[0, 0.32, 0.11], [-4.2, 0.4, 0.06], [4.2, 0.4, 0.06], [0, 0.18, 0.08]]) {
    const r = rayoDeLuz(x === 0 ? 0x8fdcd6 : 0x6f9fb5, 11, x === 0 ? 2.2 : 1.2, op);
    r.position.set(x, x === 0 && inclina < 0.2 ? 12 : 7.5, -7.6);
    r.rotation.x = inclina;
    r.userData.base = op;
    escena.add(r);
    rayos.push(r);
  }

  // ── Columnas y arcos de la nave ───────────────────────────────────────────
  const piedraCol = materialRuido(['#4e5859', '#434c4d', '#5c6667', '#323a3b'], [1, 3]);
  for (const z of [-5.5, -1.5, 2.5]) {
    for (const lado of [-1, 1]) {
      const c = columna(piedraCol, 6.5, 0.36);
      c.position.set(lado * 5.6, 0, z);
      escena.add(c);
    }
    const arco = arcoOjival(piedraCol, 10.4, 3.4, 0.35, 0.6);
    arco.position.set(0, 7.3, z - 0.3);
    escena.add(arco);
  }

  // ── Altar de mármol con gradas ────────────────────────────────────────────
  const marmol = materialPiedra('marmol', 4, 1.2).material;
  const grada = (w, h, d, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), marmol);
    m.position.set(0, y + h / 2, z);
    m.castShadow = true; m.receiveShadow = true;
    escena.add(m);
  };
  grada(7.5, 0.22, 4.2, 0, -4.4);
  grada(6.4, 0.22, 3.4, 0.22, -4.6);
  grada(5.2, 0.22, 2.6, 0.44, -4.9);
  const mesa = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 1.2), marmol);
  mesa.position.set(0, 1.21, -5.6);
  mesa.castShadow = true; mesa.receiveShadow = true;
  escena.add(mesa);
  // frontal de terciopelo turquesa oscuro con galón plateado
  {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = '#0d2a2c'; g.fillRect(0, 0, 512, 160);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(127,214,208,${Math.random() * 0.06})`; g.fillRect(Math.random() * 512, Math.random() * 160, 1, 3); }
    g.strokeStyle = '#c9d0ce'; g.lineWidth = 4; g.strokeRect(14, 14, 484, 132);
    g.fillStyle = '#c9d0ce'; g.font = '400 64px "UnifrakturMaguntia", serif'; g.textAlign = 'center'; g.fillText('Memento mori', 256, 104);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const frontal = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    frontal.position.set(0, 1.2, -4.99);
    escena.add(frontal);
  }
  // cruz de plata sobre el altar
  {
    const plata = new THREE.MeshStandardMaterial({ color: 0xc9d0ce, metalness: 0.9, roughness: 0.28 });
    const cruz = new THREE.Group();
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.3, 0.08), plata); v.position.y = 0.65;
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.08), plata); h.position.y = 0.95;
    cruz.add(v, h);
    cruz.position.set(0, 1.76, -5.8);
    cruz.traverse((o) => { o.castShadow = true; });
    escena.add(cruz);
  }
  // jarrones con lycoris a los lados del altar
  const jarron = new THREE.LatheGeometry([[0, 0], [0.18, 0.02], [0.24, 0.2], [0.16, 0.45], [0.2, 0.6], [0.22, 0.62]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  const matJarron = new THREE.MeshStandardMaterial({ color: 0x0c0f10, metalness: 0.6, roughness: 0.35 });
  const flores = [];
  for (const lado of [-1, 1]) {
    const j = new THREE.Mesh(jarron, matJarron);
    j.position.set(lado * 1.4, 1.76, -5.6);
    j.castShadow = true;
    escena.add(j);
    for (let i = 0; i < 7; i++) flores.push([lado * 1.4 + azar(-0.08, 0.08), 2.2, -5.6 + azar(-0.08, 0.08), azar(0.75, 1)]);
  }
  escena.add(sembrarLycoris(mundo, flores, false, 0.08));
  // lycoris en el piso, a los pies de las gradas
  const sueltas = [];
  for (let i = 0; i < (mundo.movil ? 8 : 18); i++) {
    const x = azar(-4.6, 4.6);
    const z = azar(-2.4, 2.5);
    if (Math.abs(x) < 3.4 && z < 0.6) continue;
    sueltas.push([x, 0, z, azar(0.55, 0.95)]);
  }
  escena.add(sembrarLycoris(mundo, sueltas, false, 0.08));

  // ── Velas: una por confesión viva, y cirios fijos ─────────────────────────
  // Gradas: las velas reales se acomodan de abajo hacia arriba y de centro a orillas.
  const lugares = [];
  for (const [y, z, ancho, cuantas] of [[0.22, -2.55, 6.6, 9], [0.44, -3.1, 5.6, 8], [0.66, -3.75, 4.6, 7]]) {
    for (let i = 0; i < cuantas; i++) {
      const k = i % 2 ? Math.ceil(i / 2) : -Math.ceil(i / 2);
      lugares.push([k * (ancho / cuantas), y, z + azar(-0.1, 0.1)]);
    }
  }
  velas.slice(0, lugares.length).forEach((v, i) => {
    const vida = Math.max(0.12, Math.min(1, (new Date(v.se_apaga_en) - Date.now()) / Math.max(1, new Date(v.se_apaga_en) - new Date(v.encendida_en))));
    const color = /^#[0-9a-f]{6}$/i.test(v.vela_datos?.color ?? '') ? new THREE.Color(v.vela_datos.color) : 0xe9e3d3;
    const vela = crearVela(mundo, { vida, color, alto: 0.7, conLuz: i < 4, radio: 0.075 });
    vela.position.set(...lugares[i]);
    vela.userData.accion = irA('#vela-' + v.id);
    escena.add(vela);
    mundo.tocables.push(vela);
  });
  // cirios altos que siempre arden a los lados
  for (const lado of [-1, 1]) {
    const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.22, 1.6, 12), matJarron);
    pie.position.set(lado * 2.4, 1.46, -4.9);
    escena.add(pie);
    const cirio = crearVela(mundo, { vida: 1, alto: 0.9, radio: 0.1 });
    cirio.position.set(lado * 2.4, 2.26, -4.9);
    escena.add(cirio);
  }
  // velas que alguien dejó en el piso
  for (let i = 0; i < (mundo.movil ? 6 : 14); i++) {
    const v = crearVela(mundo, { vida: azar(0.15, 0.7), conLuz: false, alto: 0.5, radio: 0.05 });
    v.position.set(azar(-4.5, 4.5), 0, azar(-1.5, 1.8));
    escena.add(v);
  }

  // Polvo dorado que flota en la luz, y humo de incienso
  particulas(mundo, { cuantas: mundo.movil ? 140 : 320, caja: [7, 8, 7], centro: [0, 4, -2], color: 'rgba(200,236,232,1)', tam: 0.05, sube: 0.04, opacidad: 0.7 });
  particulas(mundo, { cuantas: 70, caja: [4, 4, 3], centro: [0, 2.4, -3.4], color: 'rgba(244,231,192,1)', tam: 0.07, sube: 0.12, opacidad: 0.5 });

  // La luz respira, como si pasaran nubes frente a la luna.
  mundo.cuadros.push((t) => {
    const nube = 0.75 + 0.25 * Math.sin(t * 0.35) * Math.sin(t * 0.13 + 1);
    luna.intensity = 60 * nube;
    rayos.forEach((r, i) => { r.material.opacity = r.userData.base * (0.7 + 0.3 * nube + 0.08 * Math.sin(t * 0.9 + i)); });
    vidrios.forEach((v, i) => { if (v.isSprite) v.material.opacity = 0.35 + 0.25 * nube; else v.material.color.setScalar(0.85 + 0.15 * nube + 0.05 * Math.sin(t * 1.7 + i)); });
  });

  return mundo.arrancar();
}
