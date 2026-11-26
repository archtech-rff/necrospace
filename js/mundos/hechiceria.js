// Hechicería: la zona de la música. El rostro de un hechicero viejo (sombrero picudo,
// barba larga de miles de pelos, ojos encendidos bajo el ala) extiende la mano y sobre
// la palma arde un conjuro. Las canciones giran alrededor de esa llama como cartas de
// magia que dan vueltas y cambian de portada.
//   crear(canvas, { canciones: [{ id, titulo, artista, portada }], sola: false })
// La cara y la mano están esculpidas con funciones de distancia (js/mundos/esculpir.js).
import { escenario, navegar, quieto, azar, THREE, texturaResplandor, normalDesdeAltura } from '../mundos.js';
import { esculpir, elipse, capsula, suave, quitar } from './esculpir.js';

const CIAN = 'rgba(127,214,208,1)';
const HIELO = 'rgba(214,246,244,1)';
const VIOLETA = 'rgba(150,110,255,1)';

export function crear(canvas, { canciones = [], sola = false }) {
  const mundo = escenario(canvas, { fondo: 0x040309, niebla: 0x0b0918, densidad: 0.02, sombras: true });
  if (!mundo) return false;
  const { escena, camara, movil } = mundo;
  mundo.renderer.toneMappingExposure = 1.15;
  mundo.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // dónde va cada cosa (en celular la cara arriba y la mano abajo, más cerca)
  // Como foto con lente 0.5: la mano se estira hacia la cámara y se ve enorme,
  // el hechicero queda atrás, más chico, con el brazo en perspectiva.
  const lugar = movil
    ? { cabeza: new THREE.Vector3(0.3, 2.55, -1.9), escalaCabeza: 2.0, mano: new THREE.Vector3(-0.25, 0.6, 4.55), giroMano: -0.25, escalaMano: 0.85 }
    : { cabeza: new THREE.Vector3(1.0, 1.75, -2.1), escalaCabeza: 2.15, mano: new THREE.Vector3(-0.85, 0.85, 4.15), giroMano: -0.25, escalaMano: 0.88 };
  lugar.hombro = lugar.cabeza.clone().add(new THREE.Vector3(-0.62, -1.05, 0.05).multiplyScalar(lugar.escalaCabeza));
  mundo.vista = movil
    ? { pos: new THREE.Vector3(0, 1.75, 6.2), mira: new THREE.Vector3(0, 1.6, 0), ancho: 0.5, paralaje: 0.35, fov: 82 }
    : { pos: new THREE.Vector3(0, 1.65, 5.8), mira: new THREE.Vector3(0.15, 1.35, 0), ancho: 0.5, paralaje: 0.5, fov: 70 };

  escena.add(new THREE.HemisphereLight(0x3a3170, 0x050308, 0.55));
  // luz suave desde la cámara (como el flash del celular): ilumina la mano de frente
  const flash = new THREE.PointLight(0xc4ccff, 2.2, 5, 1.6);
  flash.position.copy(mundo.vista.pos).add(new THREE.Vector3(0.4, 0.3, 0));
  escena.add(flash);

  const fondo = crearFondo(mundo, lugar);
  const gotico = crearGotico(mundo, lugar);
  const mago = crearMago(mundo, lugar);
  const mano = crearMano(mundo, lugar);
  const cartas = crearCartas(mundo, canciones, sola, lugar);
  mundo.cuadros.push((t, dt) => { fondo(t, dt); gotico(t, dt); mago(t, dt); mano(t, dt); cartas(t, dt); });
  return mundo.arrancar();
}

// ── Utilidades ──────────────────────────────────────────────────────────────
function lienzo(ancho, alto = ancho) {
  const c = document.createElement('canvas');
  c.width = ancho; c.height = alto;
  return [c, c.getContext('2d')];
}
function textura(c) {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
const aditivo = (map, extra = {}) => new THREE.MeshBasicMaterial({
  map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, ...extra,
});
const brillo = (color, escala, opacidad = 1) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaResplandor(color), blending: THREE.AdditiveBlending, depthWrite: false, opacity: opacidad, fog: false }));
  s.scale.setScalar(escala);
  return s;
};
// ruido y fbm en GLSL (para nebulosa, humo y llama)
const RUIDO = `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { v += a * ruido(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }
`;

// Círculo de invocación: anillos, letras en japonés, un hexagrama y lunas.
function texturaSello(tam = 1024, { letras = '魔 · 術 · 召 · 喚 · 歌 · 魂 · 夜 · 月 · 闇 · 星 · ', fuerte = 1 } = {}) {
  const [c, g] = lienzo(tam);
  const m = tam / 2;
  g.translate(m, m);
  g.strokeStyle = HIELO; g.fillStyle = HIELO;
  g.shadowColor = CIAN; g.shadowBlur = tam / 60;
  const aro = (r, ancho) => { g.lineWidth = ancho * fuerte; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); };
  aro(m * 0.96, tam / 170); aro(m * 0.9, tam / 400); aro(m * 0.66, tam / 220); aro(m * 0.6, tam / 500); aro(m * 0.2, tam / 260);
  g.font = `800 ${Math.round(tam / 18)}px "Shippori Mincho B1", serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  [...letras].forEach((s, i, todas) => { g.save(); g.rotate((i / todas.length) * Math.PI * 2); g.fillText(s, 0, -m * 0.78); g.restore(); });
  g.lineWidth = (tam / 300) * fuerte;
  for (const giro of [0, Math.PI]) {
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = giro + (i / 3) * Math.PI * 2 - Math.PI / 2;
      g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * m * 0.6, Math.sin(a) * m * 0.6);
    }
    g.closePath(); g.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    g.save(); g.translate(Math.cos(a) * m * 0.6, Math.sin(a) * m * 0.6);
    g.beginPath(); g.arc(0, 0, tam / 40, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(tam / 110, 0, tam / 52, -1.3, 1.3); g.stroke();
    g.restore();
  }
  for (let i = 0; i < 120; i++) {
    g.save(); g.rotate((i / 120) * Math.PI * 2); g.lineWidth = tam / 700;
    g.beginPath(); g.moveTo(0, -m * 0.9); g.lineTo(0, -m * (i % 10 ? 0.875 : 0.84)); g.stroke();
    g.restore();
  }
  return textura(c);
}

// ── Fondo: nebulosa violeta y fría, estrellas y humo que se arrastra ────────
function crearFondo(mundo, lugar) {
  const { escena } = mundo;
  const nebulosa = new THREE.Mesh(new THREE.PlaneGeometry(70, 40), new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    depthWrite: false, fog: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uT; varying vec2 vUv;
      ${RUIDO}
      void main() {
        vec2 p = vUv * vec2(3.5, 2.0);
        vec2 q = vec2(fbm(p + uT * 0.01), fbm(p + vec2(5.2, 1.3) - uT * 0.012));
        float n = fbm(p + 2.2 * q + uT * 0.006);
        vec3 c = vec3(0.012, 0.01, 0.03);
        c = mix(c, vec3(0.09, 0.05, 0.22), smoothstep(0.35, 0.8, n));
        c = mix(c, vec3(0.24, 0.13, 0.45), smoothstep(0.62, 0.95, n) * 0.8);
        c = mix(c, vec3(0.06, 0.24, 0.28), smoothstep(0.55, 0.9, q.y) * 0.45);
        // más claro detrás de la cabeza, oscuro en las orillas
        float centro = 1.0 - smoothstep(0.0, 0.75, distance(vUv, vec2(0.6, 0.58)));
        c *= 0.35 + centro * 1.1;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  nebulosa.position.set(0, 2, -16);
  escena.add(nebulosa);

  // estrellas
  {
    const pos = [];
    for (let i = 0; i < 900; i++) pos.push(azar(-34, 34), azar(-12, 20), azar(-15.5, -9));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    escena.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.12, map: texturaResplandor('rgba(230,235,255,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 })));
  }

  // humo: planos con ruido que giran despacio (como en las pinturas de magos)
  const humos = [];
  const materialHumo = (color, fuerza) => new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uColor: { value: new THREE.Color(color) }, uFuerza: { value: fuerza }, uSemilla: { value: Math.random() * 10 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uT; uniform vec3 uColor; uniform float uFuerza; uniform float uSemilla; varying vec2 vUv;
      ${RUIDO}
      void main() {
        vec2 p = vUv * 3.0 + uSemilla;
        vec2 w = vec2(fbm(p + uT * 0.05), fbm(p + 3.1 - uT * 0.04));
        float n = fbm(p + w * 2.5);
        float borde = smoothstep(0.5, 0.15, distance(vUv, vec2(0.5)));
        float a = smoothstep(0.45, 0.85, n) * borde * uFuerza;
        gl_FragColor = vec4(uColor * a, a);
      }`,
  });
  const ponerHumo = (x, y, z, w, h, color, fuerza, giro) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), materialHumo(color, fuerza));
    m.position.set(x, y, z);
    m.userData.giro = giro;
    escena.add(m);
    humos.push(m);
  };
  const { cabeza } = lugar;
  ponerHumo(cabeza.x + 2.2, cabeza.y - 0.2, cabeza.z - 1.2, 7, 6, 0x7a4cff, 0.55, 0.02);
  ponerHumo(cabeza.x - 1.5, cabeza.y + 1.4, cabeza.z - 2.5, 8, 5, 0x5a3cc0, 0.4, -0.015);
  ponerHumo(cabeza.x + 0.5, cabeza.y - 2.4, cabeza.z + 0.6, 9, 4, 0x4aa8b0, 0.3, 0.01);
  ponerHumo(lugar.mano.x - 0.5, lugar.mano.y + 1.2, lugar.mano.z - 1.2, 5, 5, 0x5fd0d0, 0.32, -0.025);

  // motas mágicas que suben (violeta y cian)
  const N = 220;
  const motas = new THREE.BufferGeometry();
  const mp = new Float32Array(N * 3);
  const semillas = Array.from({ length: N }, () => [azar(-7, 7), azar(-1, 5), azar(-5, 2), azar(0.05, 0.25), azar(0, 6.3)]);
  motas.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const puntos = [
    new THREE.Points(motas, new THREE.PointsMaterial({ size: 0.06, map: texturaResplandor(VIOLETA), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 })),
  ];
  escena.add(...puntos);

  return (t) => {
    nebulosa.material.uniforms.uT.value = t;
    for (const h of humos) { h.material.uniforms.uT.value = t; h.rotation.z = t * h.userData.giro; }
    for (let i = 0; i < N; i++) {
      const [x, y, z, v, f] = semillas[i];
      mp[i * 3] = x + Math.sin(t * 0.3 + f) * 0.3;
      mp[i * 3 + 1] = -1 + ((y + 1 + t * v) % 6);
      mp[i * 3 + 2] = z;
    }
    motas.attributes.position.needsUpdate = true;
  };
}

// ── Lo gótico y lo japonés: vitral ojival detrás, ofudas flotando, cruces de
//    plata y pétalos de lycoris que caen ──────────────────────────────────────
function crearGotico(mundo, lugar) {
  const { escena } = mundo;
  const E = lugar.escalaCabeza;

  // vitral: arco apuntado con rosetón, parteluces y vidrios fríos
  {
    const W = 1024, H = 1600;
    const [c, g] = lienzo(W, H);
    const arco = () => {
      g.beginPath();
      g.moveTo(60, H - 20); g.lineTo(60, 640);
      g.quadraticCurveTo(80, 160, W / 2, 30);
      g.quadraticCurveTo(W - 80, 160, W - 60, 640);
      g.lineTo(W - 60, H - 20); g.closePath();
    };
    g.save(); arco(); g.clip();
    // vidrios: celdas de colores fríos
    const tonos = ['#2a1a5c', '#3d2a86', '#14324a', '#1d5a66', '#4a2f8f', '#0e1e3a', '#5b3fa8', '#1a4450'];
    for (let y = 0; y < H; y += 70) for (let x = 0; x < W; x += 70) {
      g.fillStyle = tonos[Math.floor(Math.random() * tonos.length)];
      g.fillRect(x + (y / 70 % 2) * 35, y, 70, 70);
    }
    // luz que entra por el centro
    const luz = g.createRadialGradient(W / 2, 420, 20, W / 2, 600, 700);
    luz.addColorStop(0, 'rgba(220,210,255,0.55)'); luz.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = luz; g.fillRect(0, 0, W, H);
    g.restore();
    // emplomado y tracería en negro
    g.strokeStyle = '#030206'; g.lineCap = 'round';
    g.lineWidth = 34; arco(); g.stroke();
    g.lineWidth = 6;
    for (let y = 0; y < H; y += 70) { g.beginPath(); g.moveTo(60, y + Math.random() * 20); g.lineTo(W - 60, y + Math.random() * 20); g.stroke(); }
    for (let x = 100; x < W; x += 90) { g.beginPath(); g.moveTo(x, 600); g.lineTo(x + azar(-15, 15), H); g.stroke(); }
    g.lineWidth = 26;
    for (const x of [W / 3, (2 * W) / 3]) { g.beginPath(); g.moveTo(x, 760); g.lineTo(x, H); g.stroke(); }
    // dos arquitos ojivales sobre los parteluces
    g.lineWidth = 18;
    for (const [a, b] of [[60, W / 3], [W / 3, (2 * W) / 3], [(2 * W) / 3, W - 60]]) {
      g.beginPath(); g.moveTo(a, 900); g.quadraticCurveTo(a + 10, 780, (a + b) / 2, 740); g.quadraticCurveTo(b - 10, 780, b, 900); g.stroke();
    }
    // rosetón
    const cx = W / 2, cy = 420;
    g.lineWidth = 22; g.beginPath(); g.arc(cx, cy, 250, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 12;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60); g.lineTo(cx + Math.cos(a) * 250, cy + Math.sin(a) * 250); g.stroke();
      g.beginPath(); g.arc(cx + Math.cos(a) * 175, cy + Math.sin(a) * 175, 42, 0, Math.PI * 2); g.stroke();
    }
    g.beginPath(); g.arc(cx, cy, 60, 0, Math.PI * 2); g.stroke();
    const tex = textura(c);
    const vitral = new THREE.Mesh(new THREE.PlaneGeometry(4.2 * E, 6.56 * E), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.5, fog: false, depthWrite: false }));
    vitral.position.copy(lugar.cabeza).add(new THREE.Vector3(0.1, 0.9, -3.2).multiplyScalar(E));
    escena.add(vitral);
    const resplandor = brillo('rgba(140,110,255,0.7)', 6 * E, 0.35);
    resplandor.position.copy(vitral.position).add(new THREE.Vector3(0, 0.5, 0.2));
    escena.add(resplandor);
  }

  // ofudas: tiras de papel negro con kanji de plata que flotan y se mecen
  const KANJI = ['呪', '魂', '闇', '歌', '死', '夢', '月', '血'];
  const ofudas = [];
  KANJI.slice(0, mundo.movil ? 5 : 8).forEach((kanji, i) => {
    const [c, g] = lienzo(160, 560);
    g.fillStyle = '#0a0910'; g.fillRect(0, 0, 160, 560);
    g.strokeStyle = '#c9d0dc'; g.lineWidth = 5; g.strokeRect(10, 10, 140, 540);
    g.lineWidth = 1.5; g.strokeRect(20, 20, 120, 520);
    g.fillStyle = '#e4e8f0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 104px "Shippori Mincho B1", serif'; g.fillText(kanji, 80, 150);
    g.font = '800 34px "Shippori Mincho B1", serif';
    ['急', '急', '如', '律', '令'].forEach((k, j) => g.fillText(k, 80, 260 + j * 52));
    g.beginPath(); g.arc(80, 70, 22, 0, Math.PI * 2); g.lineWidth = 3; g.stroke();
    g.beginPath(); g.moveTo(80, 48); g.lineTo(80, 92); g.moveTo(62, 64); g.lineTo(98, 64); g.stroke();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 1.6), new THREE.MeshStandardMaterial({ map: textura(c), side: THREE.DoubleSide, roughness: 0.9, emissive: 0x15121f, emissiveIntensity: 1 }));
    const a = (i / 8) * Math.PI * 2 + 0.4;
    m.userData = { a, r: azar(2.6, 4.2) * (mundo.movil ? 0.6 : 1), y: lugar.cabeza.y + azar(-1.6, 1.6), vel: azar(0.03, 0.06), fase: azar(0, 6.3) };
    escena.add(m);
    ofudas.push(m);
  });

  // cruces góticas de plata flotando
  const plata = new THREE.MeshStandardMaterial({ color: 0xcfd6e2, metalness: 1, roughness: 0.25, emissive: 0x1c1838, emissiveIntensity: 0.8 });
  const cruces = [];
  const forma = new THREE.Shape();
  [[-0.06, 0.5], [0.06, 0.5], [0.06, 0.22], [0.2, 0.22], [0.2, 0.1], [0.06, 0.1], [0.06, -0.5], [-0.06, -0.5], [-0.06, 0.1], [-0.2, 0.1], [-0.2, 0.22], [-0.06, 0.22]]
    .forEach(([x, y], i) => (i ? forma.lineTo(x, y) : forma.moveTo(x, y)));
  const geoCruz = new THREE.ExtrudeGeometry(forma, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
  geoCruz.center();
  for (let i = 0; i < (mundo.movil ? 3 : 5); i++) {
    const cruz = new THREE.Mesh(geoCruz, plata);
    cruz.position.set(azar(-4, 4), azar(0.4, 3.8), azar(-4, 1));
    cruz.scale.setScalar(azar(0.4, 0.9));
    cruz.userData = { vel: azar(0.2, 0.5) * (Math.random() < 0.5 ? -1 : 1), y: cruz.position.y, fase: azar(0, 6.3) };
    escena.add(cruz);
    cruces.push(cruz);
  }

  // pétalos de lycoris (el único rojo de la escena)
  const P = 60;
  const petalo = (() => {
    const [c, g] = lienzo(64);
    g.fillStyle = '#c2253a';
    g.beginPath(); g.ellipse(32, 32, 9, 26, 0.5, 0, Math.PI * 2); g.fill();
    return textura(c);
  })();
  const geoP = new THREE.BufferGeometry();
  const pp = new Float32Array(P * 3);
  geoP.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const semP = Array.from({ length: P }, () => [azar(-6, 6), azar(0, 7), azar(-4, 3), azar(0.15, 0.35), azar(0, 6.3)]);
  escena.add(new THREE.Points(geoP, new THREE.PointsMaterial({ size: 0.12, map: petalo, transparent: true, depthWrite: false, opacity: 0.85, alphaTest: 0.1 })));

  return (t) => {
    for (const o of ofudas) {
      const { a, r, y, vel, fase } = o.userData;
      const ang = a + t * vel;
      o.position.set(lugar.cabeza.x + Math.cos(ang) * r, y + Math.sin(t * 0.5 + fase) * 0.15, lugar.cabeza.z + Math.sin(ang) * r * 0.6);
      o.rotation.set(Math.sin(t * 0.7 + fase) * 0.15, -ang + Math.PI / 2, Math.sin(t * 0.9 + fase) * 0.12);
    }
    for (const c of cruces) {
      c.rotation.y = t * c.userData.vel;
      c.position.y = c.userData.y + Math.sin(t * 0.6 + c.userData.fase) * 0.2;
    }
    for (let i = 0; i < P; i++) {
      const [x, y, z, v, f] = semP[i];
      pp[i * 3] = x + Math.sin(t * 0.7 + f) * 0.4;
      pp[i * 3 + 1] = 6 - ((7 - y + t * v) % 7);
      pp[i * 3 + 2] = z + Math.cos(t * 0.5 + f) * 0.3;
    }
    geoP.attributes.position.needsUpdate = true;
  };
}

// ── Pelo: miles de hebras (líneas) que se mecen y toman la luz del conjuro ──
function materialPelo(color, { luces, ambiente = 0.07, fuerzaLlama = 0.22 }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uT: { value: 0 }, uBase: { value: new THREE.Color(color) }, uAmbiente: { value: ambiente }, uFuerzaLlama: { value: fuerzaLlama },
      uLlama: { value: luces.llama }, uOjos: { value: luces.ojos }, uContra: { value: luces.contra },
    },
    vertexShader: `
      attribute float avance; attribute float tono; attribute float fase;
      uniform float uT; uniform vec3 uLlama; uniform vec3 uOjos; uniform vec3 uContra;
      uniform vec3 uBase; uniform float uAmbiente; uniform float uFuerzaLlama;
      varying vec3 vColor;
      void main() {
        vec3 p = position;
        float a = avance * avance;
        p.x += (sin(uT * 0.8 + fase) * 0.035 + sin(uT * 2.1 + fase * 3.0) * 0.008) * a;
        p.z += cos(uT * 0.6 + fase * 1.7) * 0.02 * a;
        vec4 w = modelMatrix * vec4(p, 1.0);
        float dl = distance(w.xyz, uLlama);
        float llama = 2.6 / (1.0 + dl * dl * 0.45);
        float ojos = 0.25 / (1.0 + pow(distance(w.xyz, uOjos) * 4.0, 2.0));
        float contra = 1.4 / (1.0 + pow(distance(w.xyz, uContra), 2.0) * 0.5);
        vec3 c = uBase * tono * (uAmbiente + llama * uFuerzaLlama + contra * 0.3);
        c += vec3(0.55, 0.9, 1.0) * llama * uFuerzaLlama * 0.3 * tono + vec3(0.6, 1.0, 0.95) * ojos + vec3(0.55, 0.38, 1.0) * contra * 0.25 * tono;
        c *= 0.75 + avance * 0.35;               // las puntas atrapan más luz
        vColor = c;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: 'varying vec3 vColor; void main() { gl_FragColor = vec4(vColor, 1.0); }',
  });
}
// hebras: hebra(i) devuelve [raiz, control1, control2, punta, tono]
function crearPelo(cuantas, segmentos, hebra, material) {
  const pos = new Float32Array(cuantas * segmentos * 2 * 3);
  const avance = new Float32Array(cuantas * segmentos * 2);
  const tono = new Float32Array(cuantas * segmentos * 2);
  const fase = new Float32Array(cuantas * segmentos * 2);
  const bez = (a, b, c, d, t, k) => {
    const u = 1 - t;
    return u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
  };
  let q = 0;
  for (let i = 0; i < cuantas; i++) {
    const [a, b, c, d, tn] = hebra(i);
    const f = Math.random() * 6.3;
    const ondula = azar(0, 6.3), amp = azar(0.004, 0.02);
    for (let s = 0; s < segmentos; s++) {
      for (const t of [s / segmentos, (s + 1) / segmentos]) {
        pos[q * 3] = bez(a, b, c, d, t, 0) + Math.sin(t * 9 + ondula) * amp * t;
        pos[q * 3 + 1] = bez(a, b, c, d, t, 1);
        pos[q * 3 + 2] = bez(a, b, c, d, t, 2) + Math.cos(t * 7 + ondula) * amp * t;
        avance[q] = t; tono[q] = tn; fase[q] = f;
        q++;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('avance', new THREE.BufferAttribute(avance, 1));
  geo.setAttribute('tono', new THREE.BufferAttribute(tono, 1));
  geo.setAttribute('fase', new THREE.BufferAttribute(fase, 1));
  return new THREE.LineSegments(geo, material);
}

// ── El hechicero: cabeza esculpida, cejas, bigote, barba, sombrero y ojos ───
function crearMago(mundo, lugar) {
  const { escena, movil } = mundo;
  const cabeza = new THREE.Group();
  cabeza.position.copy(lugar.cabeza);
  cabeza.rotation.y = movil ? -0.12 : -0.28;     // voltea hacia la mano
  cabeza.rotation.x = 0.06;
  cabeza.scale.setScalar(lugar.escalaCabeza);
  escena.add(cabeza);

  // La cara (eje z hacia el frente; la cabeza mide ~1.2 de alto)
  const pares = (f) => (x, y, z) => f(Math.abs(x), y, z);      // simétrico
  const cranio = elipse(0, 0.12, -0.04, 0.47, 0.56, 0.54);
  const cara = elipse(0, -0.2, 0.05, 0.33, 0.45, 0.4);
  const mandibula = elipse(0, -0.44, 0.1, 0.27, 0.18, 0.32);
  const pomulo = pares(elipse(0.26, -0.04, 0.24, 0.1, 0.06, 0.1));
  const ceja = pares(capsula([0.03, 0.14, 0.455], [0.33, 0.17, 0.34], 0.066, 0.05));
  const entrecejo = elipse(0, 0.12, 0.44, 0.07, 0.05, 0.045);
  const cuenca = pares(elipse(0.17, 0.035, 0.43, 0.115, 0.08, 0.1));
  const bolsa = pares(elipse(0.17, -0.055, 0.44, 0.07, 0.022, 0.026));
  const parpado = pares(elipse(0.17, 0.078, 0.432, 0.088, 0.042, 0.058));
  const parpadoBajo = pares(elipse(0.17, -0.014, 0.43, 0.08, 0.026, 0.052));
  const puente = capsula([0, 0.09, 0.46], [0, -0.15, 0.585], 0.038, 0.05);
  const punta = elipse(0, -0.175, 0.575, 0.058, 0.055, 0.055);
  const ala = pares(elipse(0.058, -0.2, 0.51, 0.045, 0.038, 0.045));
  const fosa = pares(elipse(0.03, -0.226, 0.545, 0.016, 0.01, 0.02));
  const surco = pares(capsula([0.08, -0.17, 0.535], [0.19, -0.37, 0.45], 0.012));
  const mejilla = pares(elipse(0.27, -0.22, 0.34, 0.09, 0.12, 0.07));
  const sdfCara = (x, y, z) => {
    let d = suave(cranio(x, y, z), cara(x, y, z), 0.18);
    d = suave(d, mandibula(x, y, z), 0.12);
    d = suave(d, pomulo(x, y, z), 0.1);
    d = suave(d, ceja(x, y, z), 0.07);
    d = suave(d, entrecejo(x, y, z), 0.05);
    d = quitar(d, cuenca(x, y, z), 0.05);
    d = suave(d, bolsa(x, y, z), 0.025);
    d = suave(d, parpado(x, y, z), 0.02);
    d = suave(d, parpadoBajo(x, y, z), 0.015);
    d = suave(d, puente(x, y, z), 0.05);
    d = suave(d, punta(x, y, z), 0.035);
    d = suave(d, ala(x, y, z), 0.03);
    d = quitar(d, fosa(x, y, z), 0.01);
    d = quitar(d, mejilla(x, y, z), 0.07);
    d = quitar(d, surco(x, y, z), 0.02);
    if (z > 0.15) {
      const ax = Math.abs(x);
      // arrugas de la frente
      if (y > 0.23 && y < 0.44 && ax < 0.3) d += 0.0028 * Math.sin(y * 64 + ax * ax * 8) * (1 - ax / 0.3) * Math.sin((y - 0.23) / 0.21 * Math.PI);
      // patas de gallo
      const rx = ax - 0.3, ry = y - 0.04, r = Math.hypot(rx, ry);
      if (rx > -0.04 && r < 0.1) d += 0.0012 * Math.sin(Math.atan2(ry, rx) * 18) * Math.exp(-(((r - 0.05) / 0.025) ** 2));
    }
    return d;
  };
  const piel = (x, y, z) => {
    const nariz = Math.exp(-((x / 0.08) ** 2 + ((y + 0.17) / 0.08) ** 2));
    const ojera = Math.exp(-(((Math.abs(x) - 0.17) / 0.1) ** 2 + ((y + 0.02) / 0.05) ** 2));
    return [0.86 + nariz * 0.08 - ojera * 0.25, 0.8 - ojera * 0.22, 0.82 + ojera * 0.05];
  };
  const pasoCara = movil ? 0.013 : 0.0098;
  const geoCara = esculpir(sdfCara, [-0.6, -0.7, -0.66], [0.6, 0.74, 0.7], pasoCara, { tinte: piel, oclusion: 0.08 });
  // casi negra: de la cara solo se adivinan la nariz y el ceño, y brillan los ojos
  const materialPiel = new THREE.MeshPhysicalMaterial({
    color: 0x2c2733, vertexColors: true, roughness: 0.7, metalness: 0,
    sheen: 0.8, sheenColor: new THREE.Color(0x6a4fb0), sheenRoughness: 0.35,
  });
  const caraMalla = new THREE.Mesh(geoCara, materialPiel);
  caraMalla.receiveShadow = true;
  caraMalla.castShadow = true;
  cabeza.add(caraMalla);

  // ojos: esfera oscura con iris que arde
  const materialOjo = new THREE.ShaderMaterial({
    uniforms: { uBrillo: { value: 1 } },
    vertexShader: 'varying vec3 vN; void main() { vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uBrillo; varying vec3 vN;
      void main() {
        float frente = clamp(vN.z, 0.0, 1.0);
        float iris = smoothstep(0.55, 0.92, frente);
        float pupila = smoothstep(0.985, 0.995, frente);
        vec3 c = mix(vec3(0.04, 0.05, 0.06), vec3(0.45, 1.0, 0.95), iris);
        c = mix(c, vec3(1.0), pupila * 0.9);
        gl_FragColor = vec4(c * (0.6 + uBrillo * 0.8), 1.0);
      }`,
  });
  const ojos = [];
  for (const s of [-1, 1]) {
    const ojo = new THREE.Mesh(new THREE.SphereGeometry(0.052, 32, 24), materialOjo);
    ojo.position.set(s * 0.17, 0.035, 0.405);
    ojo.rotation.y = -s * 0.08;
    cabeza.add(ojo);
    const halo = brillo('rgba(127,230,220,0.9)', 0.42, 0.85);
    halo.position.set(s * 0.17, 0.03, 0.445);
    cabeza.add(halo);
    const destello = brillo('rgba(240,255,253,1)', 0.1, 1);
    destello.scale.set(0.2, 0.045, 1);
    destello.position.set(s * 0.17, 0.024, 0.475);
    cabeza.add(destello);
    const luz = new THREE.PointLight(0x8ff0e6, 0.06, 0.5, 2);
    luz.position.set(s * 0.17, 0.07, 0.62);
    cabeza.add(luz);
    ojos.push({ halo, destello, luz });
  }

  // luces: una luna fría desde arriba (deja la sombra del ala sobre los ojos),
  // contraluz violeta por detrás y la llama del conjuro (la pone la mano)
  const luna = new THREE.SpotLight(0xb4c2ff, 22, 18, 0.45, 0.7, 1.4);
  luna.position.copy(lugar.cabeza).add(new THREE.Vector3(0.6, 5.5, -1.6).multiplyScalar(lugar.escalaCabeza));
  luna.target = cabeza;
  luna.castShadow = true;
  luna.shadow.mapSize.set(mundo.movil ? 1024 : 2048, mundo.movil ? 1024 : 2048);
  luna.shadow.bias = -0.0004;
  luna.shadow.radius = 4;
  escena.add(luna);
  const contra = new THREE.PointLight(0x8a5cff, 26, 9, 1.4);
  contra.position.copy(lugar.cabeza).add(new THREE.Vector3(1.7, 0.6, -1.5).multiplyScalar(lugar.escalaCabeza));
  escena.add(contra);
  const contra2 = new THREE.PointLight(0x5fd0d0, 0, 7, 1.6);
  contra2.position.copy(lugar.cabeza).add(new THREE.Vector3(-1.6, -0.6, -1.4).multiplyScalar(lugar.escalaCabeza));
  escena.add(contra2);
  // el reflejo del conjuro en el lado izquierdo de la cara (como en las pinturas)
  const reflejo = new THREE.PointLight(0x8fd8ff, 1.2, 6, 1.5);
  reflejo.position.copy(lugar.cabeza).add(new THREE.Vector3(-1.1, -0.15, 0.9).multiplyScalar(lugar.escalaCabeza));
  escena.add(reflejo);

  // dónde están las luces para el pelo (en coordenadas del mundo)
  mundo.luces = { llama: new THREE.Vector3(), ojos: new THREE.Vector3(), contra: contra.position.clone() };
  const luces = mundo.luces;

  // ── Barba: un volumen gris por dentro y miles de hebras por fuera ──
  const barbaVol = (() => {
    const partes = [
      elipse(0, -0.5, 0.3, 0.42, 0.33, 0.32), elipse(0, -0.95, 0.33, 0.37, 0.45, 0.26),
      elipse(0, -1.45, 0.3, 0.24, 0.42, 0.17), elipse(0, -1.85, 0.27, 0.12, 0.25, 0.1),
    ];
    const bigote = elipse(0, -0.3, 0.52, 0.2, 0.06, 0.07);
    return (x, y, z) => {
      let d = partes[0](x, y, z);
      for (let i = 1; i < partes.length; i++) d = suave(d, partes[i](x, y, z), 0.2);
      d = suave(d, bigote(x, y, z), 0.06);
      return d + 0.006 * Math.sin(x * 46 + Math.sin(y * 3) * 2);         // mechones
    };
  })();
  const barba = new THREE.Mesh(
    esculpir(barbaVol, [-0.6, -2.2, -0.2], [0.6, -0.05, 0.72], movil ? 0.022 : 0.016, { tinte: () => [0.8, 0.82, 0.86], oclusion: 0.12 }),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, color: 0x3a3a44 }),
  );
  barba.receiveShadow = true;
  cabeza.add(barba);

  const blanco = materialPelo(0xc9cdd6, { luces });
  const k = movil ? 0.55 : 1;
  const pelos = [];
  // barba
  pelos.push(crearPelo(Math.round(4200 * k), 12, () => {
    const u = azar(-1, 1);
    const a = u * 1.45;
    const y = -0.2 - Math.random() * 0.38 - (1 - Math.abs(u)) * 0.06;
    const raiz = [Math.sin(a) * 0.42 * (1 - (y + 0.2) * 0.4), y, 0.22 + Math.cos(a) * 0.4];
    const largo = 1 - Math.abs(u) * 0.55;
    const punta = [raiz[0] * 0.25 + azar(-0.12, 0.12), -0.9 - largo * 1.05 + azar(-0.15, 0.12), 0.25 + azar(-0.05, 0.08)];
    const c1 = [raiz[0] * 1.15, raiz[1] - 0.32, raiz[2] + 0.12];
    const c2 = [raiz[0] * 0.65 + azar(-0.05, 0.05), raiz[1] + (punta[1] - raiz[1]) * 0.62, 0.42 + azar(-0.04, 0.04)];
    return [raiz, c1, c2, punta, azar(0.5, 1.05)];
  }, blanco));
  // bigote, que cae por encima de la barba
  pelos.push(crearPelo(Math.round(900 * k), 10, () => {
    const s = Math.random() < 0.5 ? -1 : 1;
    const x = s * azar(0.01, 0.17);
    const raiz = [x, -0.265 + azar(-0.015, 0.015), 0.6 - Math.abs(x) * 0.4];
    const punta = [s * azar(0.26, 0.42), -0.55 - Math.random() * 0.3, 0.6 + azar(-0.03, 0.03)];
    return [raiz, [x + s * 0.08, raiz[1] - 0.02, raiz[2] + 0.06], [s * 0.3, -0.36, 0.66], punta, azar(0.6, 1.1)];
  }, blanco));
  // cejas largas y despeinadas
  pelos.push(crearPelo(Math.round(700 * k), 6, () => {
    const s = Math.random() < 0.5 ? -1 : 1;
    const t = Math.random();
    const raiz = [s * (0.05 + t * 0.29), 0.14 + t * 0.025 - t * t * 0.04, 0.47 - t * t * 0.12];
    const punta = [raiz[0] + s * (0.07 + t * 0.17), raiz[1] + azar(-0.02, 0.09) - t * 0.06, raiz[2] + 0.03];
    return [raiz, [raiz[0] + s * 0.03, raiz[1] + 0.035, raiz[2] + 0.04], [punta[0], punta[1] + 0.02, punta[2]], punta, azar(0.7, 1.1)];
  }, blanco));
  // pelo largo que sale de debajo del sombrero
  pelos.push(crearPelo(Math.round(2600 * k), 12, () => {
    const s = Math.random() < 0.5 ? -1 : 1;
    const a = s * azar(1.2, 3.0);
    const raiz = [Math.sin(a) * 0.52, 0.3 + azar(0, 0.12), Math.cos(a) * 0.52 - 0.04];
    const punta = [Math.sin(a) * azar(0.65, 0.95), -1.0 - Math.random() * 0.6, Math.cos(a) * 0.55 - 0.15];
    return [raiz, [Math.sin(a) * 0.68, raiz[1] - 0.3, Math.cos(a) * 0.62], [Math.sin(a) * 0.78, -0.55, Math.cos(a) * 0.6], punta, azar(0.45, 0.95)];
  }, blanco));
  // cuello de piel (pelaje oscuro de la capa)
  pelos.push(crearPelo(Math.round(3200 * k), 5, () => {
    const a = azar(-Math.PI, Math.PI);
    const raiz = [Math.sin(a) * azar(0.55, 0.85), -0.85 + azar(-0.12, 0.12), Math.cos(a) * 0.5 - 0.25];
    const fuera = [Math.sin(a), 0, Math.cos(a)];
    const largo = azar(0.18, 0.4);
    const punta = [raiz[0] + fuera[0] * largo, raiz[1] - largo * 0.6, raiz[2] + fuera[2] * largo * 0.7];
    return [raiz, [raiz[0] + fuera[0] * 0.1, raiz[1] + 0.05, raiz[2] + fuera[2] * 0.08], punta, punta, azar(0.12, 0.3)];
  }, materialPelo(0x9aa0b4, { luces, ambiente: 0.1 })));
  pelos.forEach((p) => cabeza.add(p));

  // hombros y capa: oscuros, se leen por el contraluz
  const capa = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ color: 0x110e1c, roughness: 0.9 }));
  capa.scale.set(1.2, 0.7, 0.6);
  capa.position.set(0, -1.95, -0.45);
  cabeza.add(capa);

  // ── Sombrero picudo: copa que se dobla hacia atrás y ala ancha y caída ──
  const sombrero = crearSombrero(movil);
  sombrero.position.set(0, 0.4, -0.02);
  sombrero.rotation.x = 0.06;
  cabeza.add(sombrero);

  const ojosMundo = new THREE.Vector3();
  return (t) => {
    cabeza.position.y = lugar.cabeza.y + Math.sin(t * 0.5) * 0.025;
    cabeza.rotation.y = (movil ? -0.12 : -0.28) + Math.sin(t * 0.23) * 0.03;
    cabeza.updateMatrixWorld();
    ojosMundo.set(0, 0.035, 0.45).applyMatrix4(cabeza.matrixWorld);
    luces.ojos.copy(ojosMundo);
    const latido = 0.8 + Math.sin(t * 1.6) * 0.15 + Math.sin(t * 6.7) * 0.04;
    materialOjo.uniforms.uBrillo.value = latido;
    for (const o of ojos) { o.halo.material.opacity = 0.55 + latido * 0.3; o.luz.intensity = 0.06 * latido; }
    for (const p of pelos) p.material.uniforms.uT.value = t;
  };
}

function crearSombrero(movil) {
  const grupo = new THREE.Group();
  // tela gastada: ruido, parches y costuras
  const [c, g] = lienzo(1024);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 1024, 1024);
  const img = g.getImageData(0, 0, 1024, 1024);
  for (let i = 0; i < img.data.length; i += 4) {
    const x = (i / 4) % 1024, y = Math.floor(i / 4 / 1024);
    const v = 128 + (Math.random() - 0.5) * 50 + Math.sin(x * 0.9) * 10 + Math.sin(y * 0.05 + Math.sin(x * 0.02) * 3) * 22;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
  }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 3; g.setLineDash([10, 8]);
  for (const x of [250, 760]) { g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 40, 300, x - 40, 700, x + 20, 1024); g.stroke(); }
  const alto = c;
  const normal = normalDesdeAltura(alto, 2.2);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  const [cc, gc] = lienzo(512);
  const deg = gc.createLinearGradient(0, 0, 512, 0);
  deg.addColorStop(0, '#0f0d18'); deg.addColorStop(0.5, '#18152a'); deg.addColorStop(1, '#0d0b16');
  gc.fillStyle = deg; gc.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40; i++) {           // desgaste
    gc.fillStyle = `rgba(${azar(60, 90)},${azar(55, 80)},${azar(90, 120)},${azar(0.05, 0.18)})`;
    gc.beginPath(); gc.ellipse(azar(0, 512), azar(0, 512), azar(10, 60), azar(10, 90), azar(0, 3), 0, Math.PI * 2); gc.fill();
  }
  const color = textura(cc);
  color.wrapS = color.wrapT = THREE.RepeatWrapping;
  const tela = new THREE.MeshStandardMaterial({ map: color, normalMap: normal, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.92, side: THREE.DoubleSide });

  // copa: tubo con radio que se adelgaza y arrugas
  const camino = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0), new THREE.Vector3(0.0, 0.55, -0.06), new THREE.Vector3(0.05, 1.05, -0.2),
    new THREE.Vector3(0.22, 1.42, -0.48), new THREE.Vector3(0.5, 1.5, -0.78), new THREE.Vector3(0.72, 1.32, -0.92),
  ]);
  const largo = movil ? 90 : 140, radial = movil ? 48 : 72;
  const copa = new THREE.TubeGeometry(camino, largo, 0.5, radial, false);
  const p = copa.attributes.position;
  const centro = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= largo; i++) {
    const s = i / largo;
    camino.getPointAt(s, centro);
    const r = 0.5 * Math.pow(1 - s, 1.15) + 0.012;
    for (let j = 0; j <= radial; j++) {
      const q = i * (radial + 1) + j;
      v.fromBufferAttribute(p, q).sub(centro);
      const ang = (j / radial) * Math.PI * 2;
      const arruga = 1 + 0.06 * Math.sin(ang * 5 + s * 14) * Math.sin(s * Math.PI) + 0.04 * Math.sin(ang * 11 + s * 30) * s;
      v.multiplyScalar((r / 0.5) * arruga).add(centro);
      p.setXYZ(q, v.x, v.y, v.z);
    }
  }
  copa.computeVertexNormals();
  const copaMalla = new THREE.Mesh(copa, tela);
  copaMalla.castShadow = true;
  copaMalla.receiveShadow = true;
  grupo.add(copaMalla);

  // ala: anillo que se cae hacia las orillas y ondula
  const ala = new THREE.RingGeometry(0.42, 1.2, movil ? 96 : 160, 14);
  ala.rotateX(-Math.PI / 2);
  const pa = ala.attributes.position;
  for (let q = 0; q < pa.count; q++) {
    const x = pa.getX(q), z = pa.getZ(q);
    const r = Math.hypot(x, z), ang = Math.atan2(z, x);
    const fuera = Math.max(0, r - 0.45);
    const y = -fuera * fuera * 0.32 + Math.sin(ang * 5 + 1) * 0.05 * fuera + Math.sin(ang * 13) * 0.014 * fuera + Math.max(0, z) * 0.05;
    pa.setXYZ(q, x, y, z * 0.95);
  }
  ala.computeVertexNormals();
  const alaMalla = new THREE.Mesh(ala, tela);
  alaMalla.castShadow = true;
  alaMalla.receiveShadow = true;
  grupo.add(alaMalla);

  // cinta con una luna de plata al frente
  const cinta = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.5, 0.1, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x0b0a12, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide }));
  cinta.position.y = 0.08;
  grupo.add(cinta);
  const plata = new THREE.MeshStandardMaterial({ color: 0xd8dee8, metalness: 1, roughness: 0.22, emissive: 0x24304a, emissiveIntensity: 0.6 });
  const luna = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 10, 40, Math.PI * 1.4), plata);
  luna.position.set(0, 0.08, 0.505);
  luna.rotation.z = Math.PI * 0.8;
  grupo.add(luna);
  const estrella = brillo(HIELO, 0.14, 0.9);
  estrella.position.set(0.03, 0.08, 0.54);
  grupo.add(estrella);
  return grupo;
}

// ── La mano del hechicero, palma arriba, con el conjuro ardiendo ─────────
function crearMano(mundo, lugar) {
  const { escena, camara, movil } = mundo;
  const mano = new THREE.Group();
  mano.position.copy(lugar.mano);
  // los dedos apuntan directo a la cámara (como quien estira la mano hacia el lente)
  {
    const d = mundo.vista.pos.clone().sub(lugar.mano).normalize();
    const X = d.clone().negate();
    const Y = new THREE.Vector3(0, 1, 0).addScaledVector(d, 0.55);
    Y.addScaledVector(X, -Y.dot(X)).normalize();
    const Z = new THREE.Vector3().crossVectors(X, Y);
    mano.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    mano.rotateX(lugar.giroMano);
  }
  mano.scale.setScalar(lugar.escalaMano);
  escena.add(mano);

  // Esqueleto de los dedos (ejes: x = hacia donde apuntan los dedos es -x; y = arriba; z = hacia la cámara)
  const dedos = [
    // base, dirección inicial, largo, radio, flexión de cada articulación (radianes, hacia arriba)
    { base: [-0.36, 0.0, -0.245], dir: [-1, 0, -0.14], largo: 0.78, radio: 0.068, curva: [0.02, 0.14, 0.12] },   // índice
    { base: [-0.38, 0.0, -0.08], dir: [-1, 0, -0.03], largo: 0.86, radio: 0.07, curva: [0.04, 0.16, 0.14] },      // medio
    { base: [-0.36, 0.0, 0.085], dir: [-1, 0, 0.06], largo: 0.8, radio: 0.065, curva: [0.06, 0.18, 0.16] },       // anular
    { base: [-0.32, -0.01, 0.235], dir: [-1, 0, 0.18], largo: 0.62, radio: 0.056, curva: [0.1, 0.22, 0.2] },   // meñique
  ];
  const tramos = [0.46, 0.3, 0.24];
  const burbuja = (a, b, r) => ({ cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, cz: (a.z + b.z) / 2, cr: a.distanceTo(b) / 2 + r });
  const piezas = [];
  const puntas = [];
  const anillos = [];
  for (const [n, d] of dedos.entries()) {
    const dh = new THREE.Vector3(...d.dir).normalize();
    let p = new THREE.Vector3(...d.base);
    let fi = 0;
    const juntas = [p.clone()];
    let dir = dh.clone();
    for (let s = 0; s < 3; s++) {
      fi += d.curva[s];
      dir = dh.clone().multiplyScalar(Math.cos(fi)).add(new THREE.Vector3(0, Math.sin(fi), 0));
      const r0 = d.radio * (1 - s * 0.13), r1 = d.radio * (1 - (s + 1) * 0.13);
      const q = p.clone().addScaledVector(dir, d.largo * tramos[s]);
      piezas.push({ tipo: 'hueso', f: capsula(p.toArray(), q.toArray(), r0, r1), ...burbuja(p, q, r0) });
      if (s > 0) piezas.push({ tipo: 'nudillo', f: elipse(p.x, p.y - r0 * 0.2, p.z, r0 * 1.0, r0 * 0.95, r0 * 1.02), ...burbuja(p, p, r0 * 1.2) });
      // pliegue de la articulación en el lado de la palma
      if (s > 0) {
        const lado = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(r0 * 0.9);
        const arriba = new THREE.Vector3(0, 1, 0).multiplyScalar(r0 * 0.98);
        piezas.push({ tipo: 'pliegue', f: capsula(p.clone().add(arriba).sub(lado).toArray(), p.clone().add(arriba).add(lado).toArray(), 0.007), ...burbuja(p, p, r0 * 1.2) });
      }
      if (s === 0 && (n === 0 || n === 2)) anillos.push({ en: p.clone().lerp(q, 0.5), dir: dir.clone(), r: r0, gema: n === 0 });
      p = q;
      juntas.push(p.clone());
    }
    puntas.push({ en: p.clone(), dir: dir.clone(), r: d.radio * 0.7 });
  }
  // pulgar: grueso, hacia atrás y arriba
  {
    const tramosPulgar = [[[0.1, 0.0, -0.3], [-0.55, 0.32, -0.75], 0.3, 0.095], [null, [-0.8, 0.45, -0.42], 0.25, 0.078], [null, [-0.88, 0.48, -0.1], 0.2, 0.068]];
    let p = new THREE.Vector3(0.1, 0.0, -0.3);
    for (const [, d, largo, r] of tramosPulgar) {
      const dir = new THREE.Vector3(...d).normalize();
      const q = p.clone().addScaledVector(dir, largo);
      piezas.push({ tipo: 'hueso', f: capsula(p.toArray(), q.toArray(), r, r * 0.88), ...burbuja(p, q, r) });
      p = q;
    }
    puntas.push({ en: p.clone(), dir: new THREE.Vector3(-0.88, 0.48, -0.1).normalize(), r: 0.05 });
  }
  const palma = elipse(-0.04, 0, 0, 0.42, 0.105, 0.36);
  const tenar = elipse(0.06, 0.035, -0.22, 0.22, 0.095, 0.14);
  const hipotenar = elipse(0.08, 0.025, 0.22, 0.24, 0.08, 0.12);
  const almohadillas = elipse(-0.32, 0.03, 0, 0.1, 0.06, 0.32);
  const muneca = capsula([0.38, -0.01, 0.0], [1.3, -0.05, 0.02], 0.2, 0.23);
  const hueso = elipse(0.45, -0.06, 0.18, 0.05, 0.05, 0.05);
  const lineas = [
    capsula([-0.3, 0.103, 0.26], [-0.02, 0.11, -0.16], 0.008),
    capsula([-0.27, 0.1, -0.24], [0.1, 0.108, 0.14], 0.008),
    capsula([-0.24, 0.103, -0.3], [0.24, 0.1, -0.12], 0.008),
  ];
  const sdfMano = (x, y, z) => {
    let d = suave(palma(x, y, z), tenar(x, y, z), 0.09);
    d = suave(d, hipotenar(x, y, z), 0.08);
    d = suave(d, almohadillas(x, y, z), 0.05);
    d = suave(d, muneca(x, y, z), 0.14);
    d = suave(d, hueso(x, y, z), 0.04);
    // cada pieza solo se calcula si el punto está cerca de ella (así esculpir es rápido)
    for (const pz of piezas) {
      if (pz.tipo === 'pliegue') continue;
      if (Math.hypot(x - pz.cx, y - pz.cy, z - pz.cz) - pz.cr > d + 0.04) continue;
      if (pz.tipo === 'hueso') d = suave(d, pz.f(x, y, z), 0.035);
      else d = suave(d, pz.f(x, y, z), 0.02);
    }
    if (d < 0.03) for (const pz of piezas) {
      if (pz.tipo === 'pliegue' && Math.hypot(x - pz.cx, y - pz.cy, z - pz.cz) < pz.cr) d = quitar(d, pz.f(x, y, z), 0.01);
    }
    if (y > 0.05 && d < 0.03) for (const l of lineas) d = quitar(d, l(x, y, z), 0.012);
    return d;
  };
  const geo = esculpir(sdfMano, [-1.3, -0.3, -0.85], [1.35, 0.8, 0.48], movil ? 0.017 : 0.0125, {
    oclusion: 0.07,
    tinte: (x, y) => [0.9 + Math.max(0, y) * 0.3, 0.84, 0.88],
  });
  const piel = new THREE.MeshPhysicalMaterial({
    color: 0xa69c9c, vertexColors: true, roughness: 0.58, sheen: 0.5, sheenColor: new THREE.Color(0x9a90a8), sheenRoughness: 0.5, clearcoat: 0.12,
  });
  const malla = new THREE.Mesh(geo, piel);
  malla.castShadow = true;
  mano.add(malla);

  // uñas largas, negras y brillantes
  const una = new THREE.MeshPhysicalMaterial({ color: 0x050407, roughness: 0.15, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
  for (const { en, dir, r } of puntas) {
    const cono = new THREE.Mesh(new THREE.ConeGeometry(r * 0.75, 0.17, 16), una);
    cono.geometry.translate(0, 0.085, 0);
    cono.scale.z = 0.55;
    cono.position.copy(en).addScaledVector(dir, -0.03).add(new THREE.Vector3(0, -r * 0.45, 0));
    cono.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().add(new THREE.Vector3(0, -0.15, 0)).normalize());
    mano.add(cono);
  }
  // anillos de plata
  const plata = new THREE.MeshStandardMaterial({ color: 0xe0e6ee, metalness: 1, roughness: 0.18 });
  for (const a of anillos) {
    const aro = new THREE.Mesh(new THREE.TorusGeometry(a.r * 1.08, 0.016, 12, 40), plata);
    aro.position.copy(a.en);
    aro.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), a.dir);
    mano.add(aro);
    if (a.gema) {
      const gema = new THREE.Mesh(new THREE.OctahedronGeometry(0.03), new THREE.MeshBasicMaterial({ color: 0xa8fff6 }));
      gema.position.copy(a.en).add(new THREE.Vector3(0, a.r * 1.1, 0));
      mano.add(gema);
    }
  }

  // manga de la túnica: tubo con pliegues que va de la muñeca hacia el cuerpo
  {
    mano.updateMatrixWorld(true);
    const hombro = mano.worldToLocal(lugar.hombro.clone());
    const muneca = new THREE.Vector3(0.75, -0.05, 0);
    const codo = muneca.clone().lerp(hombro, 0.55).add(new THREE.Vector3(0, -0.35, 0));
    const camino = new THREE.CatmullRomCurve3([muneca, muneca.clone().add(new THREE.Vector3(0.6, -0.05, 0)), codo, hombro]);
    const L = 80, R = 56;
    const tubo = new THREE.TubeGeometry(camino, L, 1, R, false);
    const p = tubo.attributes.position;
    const c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= L; i++) {
      const s = i / L;
      camino.getPointAt(s, c);
      const r = 0.3 + s * 0.55;
      for (let j = 0; j <= R; j++) {
        const q = i * (R + 1) + j;
        const ang = (j / R) * Math.PI * 2;
        v.fromBufferAttribute(p, q).sub(c).multiplyScalar(r * (1 + 0.08 * Math.sin(ang * 7 + s * 5) + 0.04 * Math.sin(ang * 15))).add(c);
        p.setXYZ(q, v.x, v.y, v.z);
      }
    }
    tubo.computeVertexNormals();
    const manga = new THREE.Mesh(tubo, new THREE.MeshStandardMaterial({ color: 0x1a1528, roughness: 0.85, side: THREE.DoubleSide }));
    manga.receiveShadow = true;
    mano.add(manga);
  }

  // ── El conjuro ──
  const conjuro = new THREE.Group();
  conjuro.position.set(-0.2, 0.42, -0.02);
  conjuro.scale.setScalar(0.62);
  mano.add(conjuro);
  // llama mágica: fuego de ruido que sube, blanco al centro, cian y violeta afuera
  const llama = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.5), new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uT; varying vec2 vUv;
      ${RUIDO}
      void main() {
        vec2 p = vUv;
        float n = fbm(vec2(p.x * 3.0, p.y * 2.2 - uT * 1.4));
        float n2 = fbm(vec2(p.x * 6.0 + 3.0, p.y * 4.0 - uT * 2.3));
        float x = (p.x - 0.5) * 2.0 + (n - 0.5) * 0.9 * p.y;
        float forma = 1.0 - smoothstep(0.0, 1.0, abs(x) / max(0.02, (1.0 - p.y) * 0.75 + 0.05));
        forma *= smoothstep(0.0, 0.12, p.y) * (1.0 - smoothstep(0.55, 1.0, p.y + n2 * 0.25));
        float nucleo = pow(forma, 3.0);
        vec3 c = vec3(0.45, 0.25, 1.0) * forma * 0.9 + vec3(0.35, 0.95, 1.0) * pow(forma, 1.6) + vec3(1.0) * nucleo * 0.9;
        gl_FragColor = vec4(c * 1.4, 1.0);
      }`,
  }));
  llama.position.y = 0.35;
  conjuro.add(llama);
  const brasa = brillo('rgba(200,250,255,1)', 0.45, 1);
  brasa.position.y = 0.12;
  conjuro.add(brasa);
  const aura = brillo('rgba(130,110,255,0.8)', 2.6, 0.45);
  aura.position.y = 0.3;
  conjuro.add(aura);
  const aura2 = brillo(CIAN, 1.2, 0.5);
  aura2.position.y = 0.2;
  conjuro.add(aura2);
  // sello en la palma y dos anillos que giran alrededor de la llama
  const sello = texturaSello(1024, { fuerte: 1.5 });
  const piso = new THREE.Mesh(new THREE.CircleGeometry(0.62, 64), aditivo(sello, { opacity: 0.85 }));
  piso.rotation.x = -Math.PI / 2;
  piso.position.y = -0.48;
  conjuro.add(piso);
  const anillosMagia = [];
  for (const [r, inclina, vel] of [[0.55, 1.1, 0.6], [0.72, -0.7, -0.4]]) {
    const aro = new THREE.Mesh(new THREE.RingGeometry(r * 0.9, r, 96), aditivo(sello, { opacity: 0.55 }));
    aro.rotation.x = inclina;
    aro.position.y = 0.2;
    aro.userData.vel = vel;
    conjuro.add(aro);
    anillosMagia.push(aro);
  }
  // hilos de energía en espiral
  const hilos = [];
  for (let h = 0; h < 5; h++) {
    const n = 60;
    const geoH = new THREE.BufferGeometry();
    geoH.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const linea = new THREE.Line(geoH, new THREE.LineBasicMaterial({ color: h % 2 ? 0x9f8cff : 0x9ff3ee, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    linea.userData = { fase: (h / 5) * Math.PI * 2, vel: azar(0.8, 1.4), n };
    conjuro.add(linea);
    hilos.push(linea);
  }
  // chispas
  const N = 140;
  const chispas = new THREE.BufferGeometry();
  const cp = new Float32Array(N * 3);
  chispas.setAttribute('position', new THREE.BufferAttribute(cp, 3));
  const semillas = Array.from({ length: N }, () => [Math.random(), azar(0.3, 1), azar(0, 6.3), azar(0.1, 0.6)]);
  conjuro.add(new THREE.Points(chispas, new THREE.PointsMaterial({ size: 0.035, map: texturaResplandor(HIELO), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
  // la luz de la llama: ilumina la mano y un lado de la cara
  const luz = new THREE.PointLight(0x9fd8ff, 4, 9, 1.3);
  luz.position.y = 0.25;
  conjuro.add(luz);
  const luzBaja = new THREE.PointLight(0x9a7cff, 0.5, 2.5, 2);
  luzBaja.position.set(0.3, 0.4, 0.4);
  conjuro.add(luzBaja);

  mundo.conjuro = conjuro;
  const enMundo = new THREE.Vector3();
  const cam = new THREE.Vector3();
  return (t) => {
    mano.position.y = lugar.mano.y + Math.sin(t * 0.7) * 0.03;
    mano.updateMatrixWorld();
    conjuro.getWorldPosition(enMundo);
    if (mundo.luces) mundo.luces.llama.copy(enMundo).y += 0.25;
    camara.getWorldPosition(cam);
    llama.lookAt(cam);
    llama.material.uniforms.uT.value = t;
    const parpadeo = 1 + Math.sin(t * 9.1) * 0.06 + Math.sin(t * 23.7) * 0.04 + Math.sin(t * 3.3) * 0.08;
    luz.intensity = 4 * parpadeo;
    brasa.scale.setScalar(0.45 * parpadeo);
    aura.material.opacity = 0.4 + Math.sin(t * 1.3) * 0.08;
    piso.rotation.z = t * 0.5;
    for (const a of anillosMagia) a.rotation.z = t * a.userData.vel;
    for (const h of hilos) {
      const { fase, vel, n } = h.userData;
      const arr = h.geometry.attributes.position.array;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        const a = fase + k * 7 + t * vel * 2;
        const r = 0.42 * (1 - k * 0.8) + Math.sin(t * 2 + fase + k * 5) * 0.03;
        arr[i * 3] = Math.cos(a) * r;
        arr[i * 3 + 1] = -0.4 + k * 1.3;
        arr[i * 3 + 2] = Math.sin(a) * r;
      }
      h.geometry.attributes.position.needsUpdate = true;
    }
    for (let i = 0; i < N; i++) {
      const [f, v, a0, r0] = semillas[i];
      const k = (f + t * v * 0.3) % 1;
      const a = a0 + k * 6;
      cp[i * 3] = Math.cos(a) * r0 * (1 - k * 0.5);
      cp[i * 3 + 1] = -0.3 + k * 1.7;
      cp[i * 3 + 2] = Math.sin(a) * r0 * (1 - k * 0.5);
    }
    chispas.attributes.position.needsUpdate = true;
  };
}

// ── Las canciones: cartas de magia que giran alrededor de la llama ─────────
function crearCartas(mundo, canciones, sola, lugar) {
  const { escena } = mundo;
  const ANCHO = 512, ALTO = 680;
  const cache = new Map();
  const reverso = (() => {
    const [c, g] = lienzo(ANCHO, ALTO);
    g.fillStyle = '#07060e'; g.fillRect(0, 0, ANCHO, ALTO);
    marco(g);
    g.globalAlpha = 0.85;
    g.drawImage(texturaSello(512).image, 56, 140, 400, 400);
    g.globalAlpha = 1;
    return textura(c);
  })();
  function marco(g) {
    g.strokeStyle = '#c9d2d0'; g.lineWidth = 6; g.strokeRect(14, 14, ANCHO - 28, ALTO - 28);
    g.lineWidth = 2; g.strokeRect(28, 28, ANCHO - 56, ALTO - 56);
    g.fillStyle = '#c9d2d0';
    for (const [x, y] of [[28, 28], [ANCHO - 28, 28], [28, ALTO - 28], [ANCHO - 28, ALTO - 28]]) { g.fillRect(x - 3, y - 16, 6, 32); g.fillRect(x - 12, y - 6, 24, 6); }
  }
  function recortar(g, texto, max) {
    if (g.measureText(texto).width <= max) return texto;
    while (texto.length > 1 && g.measureText(texto + '…').width > max) texto = texto.slice(0, -1);
    return texto + '…';
  }
  function pintar(c, cancion, img) {
    const g = c.getContext('2d');
    const fondo = g.createLinearGradient(0, 0, 0, ALTO);
    fondo.addColorStop(0, '#120f22'); fondo.addColorStop(1, '#05040a');
    g.fillStyle = fondo; g.fillRect(0, 0, ANCHO, ALTO);
    marco(g);
    g.save();
    g.beginPath(); g.ellipse(ANCHO / 2, 250, 186, 196, 0, 0, Math.PI * 2); g.clip();
    if (img) g.drawImage(img, ANCHO / 2 - 196, 54, 392, 392);
    else {
      g.fillStyle = '#17142a'; g.fillRect(0, 0, ANCHO, ALTO);
      g.font = '400 200px "UnifrakturMaguntia", serif'; g.fillStyle = '#9ff3ee'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText((cancion.titulo || '?').charAt(0).toUpperCase(), ANCHO / 2, 260);
    }
    g.restore();
    g.strokeStyle = '#dfe5e3'; g.lineWidth = 5;
    g.beginPath(); g.ellipse(ANCHO / 2, 250, 186, 196, 0, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1.5; g.beginPath(); g.ellipse(ANCHO / 2, 250, 198, 208, 0, 0, Math.PI * 2); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = '400 46px "IM Fell English", serif'; g.fillStyle = '#eef3f1';
    g.shadowColor = '#9f8cff'; g.shadowBlur = 14;
    g.fillText(recortar(g, cancion.titulo || '', ANCHO - 90), ANCHO / 2, 534);
    g.shadowBlur = 0;
    g.font = '800 28px "Shippori Mincho B1", serif'; g.fillStyle = '#9ff3ee';
    g.fillText(recortar(g, cancion.artista || '', ANCHO - 110), ANCHO / 2, 582);
    g.font = '800 22px "Shippori Mincho B1", serif'; g.fillStyle = 'rgba(201,210,208,0.6)';
    g.fillText('— 召喚 —', ANCHO / 2, 628);
  }
  function caraDe(cancion) {
    if (cache.has(cancion.id)) return cache.get(cancion.id);
    const [c] = lienzo(ANCHO, ALTO);
    pintar(c, cancion, null);
    const tex = textura(c);
    cache.set(cancion.id, tex);
    if (cancion.portada) {
      const img = new Image();
      img.crossOrigin = 'anonymous';   // si Deezer no deja, se queda la inicial
      img.onload = () => { pintar(c, cancion, img); tex.needsUpdate = true; mundo.redibujar(); };
      img.src = cancion.portada;
    }
    return tex;
  }

  // 8 cartas (5 en celular): números de Fibonacci
  const visibles = sola ? Math.min(1, canciones.length) : Math.min(canciones.length, mundo.movil ? 5 : 8);
  const cartas = [];
  const geo = new THREE.PlaneGeometry(0.78, 1.04);
  const marcoGeo = new THREE.PlaneGeometry(0.95, 1.22);
  for (let i = 0; i < visibles; i++) {
    const grupo = new THREE.Group();
    const cara = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: caraDe(canciones[i]), fog: false }));
    const dorso = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: reverso, fog: false }));
    dorso.rotation.y = Math.PI;
    const aura = new THREE.Mesh(marcoGeo, aditivo(texturaResplandor('rgba(150,120,255,0.9)'), { opacity: 0.5 }));
    aura.position.z = -0.02;
    grupo.add(aura, cara, dorso);
    const destello = brillo(HIELO, 0.32, 0.9);
    destello.position.set(0.36, 0.5, 0.02);
    grupo.add(destello);
    grupo.userData = { indice: i, fase: azar(0, Math.PI * 2), giro: azar(-0.5, 0.5) + (i % 3 === 2 ? Math.PI : 0), cara, aura, destello, toca: false, escala: (sola ? 1.5 : 1.25) * (mundo.movil ? 0.8 : 1) };
    grupo.userData.accion = () => navegar('tumba.php?id=' + canciones[grupo.userData.indice].id)();
    escena.add(grupo);
    mundo.tocables.push(grupo);
    cartas.push(grupo);
  }
  const espera = canciones.slice(visibles).map((_, i) => i + visibles);
  // Espiral áurea: cada media vuelta el radio crece φ veces, y cada carta sale
  // girada el ángulo de oro (137.5°) respecto a la anterior, como las semillas del girasol.
  const PHI = (1 + Math.sqrt(5)) / 2;
  const ORO = Math.PI * (3 - Math.sqrt(5));
  const VUELTAS = 2;
  const centro = lugar.cabeza.clone().add(new THREE.Vector3(0, -0.2, -0.45).multiplyScalar(lugar.escalaCabeza));   // nace detrás de él
  const rMin = mundo.movil ? 0.55 : 0.85;
  const espiral = (k, desfase, salida) => {
    const th = k * VUELTAS * Math.PI * 2 + desfase;
    const r = rMin * Math.pow(PHI, (k * VUELTAS * Math.PI * 2) / Math.PI);
    salida.set(centro.x + Math.cos(th) * r, centro.y - (mundo.movil ? 1.6 : 1.9) + k * (mundo.movil ? 3.0 : 3.6), centro.z + Math.sin(th) * r * 0.85);
    return salida;
  };
  // los brazos de la espiral, dibujados con puntitos de luz que giran
  if (!sola) {
    const pts = [];
    const v = new THREE.Vector3();
    for (let brazo = 0; brazo < 3; brazo++) for (let q = 0; q <= 260; q++) {
      espiral(q / 260, brazo * ORO * 2, v);
      pts.push(v.x - centro.x, v.y - centro.y, v.z - centro.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const brazos = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.035, color: 0xb9a8ff, map: texturaResplandor('rgba(255,255,255,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
    brazos.position.copy(centro);
    escena.add(brazos);
    mundo.cuadros.push((t) => { brazos.rotation.y = -t * 0.06; });
  }
  let avance = 0;
  let velocidad = 1;

  // estela: la magia sale de la llama y alimenta a cada carta
  const M = 160;
  const estela = new THREE.BufferGeometry();
  const ep = new Float32Array(M * 3);
  estela.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  escena.add(new THREE.Points(estela, new THREE.PointsMaterial({ size: 0.045, map: texturaResplandor(CIAN), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 })));
  const semillas = Array.from({ length: M }, () => [Math.random(), azar(0, Math.PI * 2), azar(0.04, 0.16)]);

  const llama = new THREE.Vector3();
  const objetivo = new THREE.Vector3();
  return (t, dt) => {
    mundo.conjuro?.getWorldPosition(llama);
    llama.y += 0.35;
    // si el puntero está sobre una carta, el carrusel casi se detiene para poder tocarla
    const sobreCarta = cartas.includes(mundo.sobre);
    velocidad += ((sobreCarta ? 0.15 : 1) - velocidad) * Math.min(1, dt * 4);
    avance += dt * 0.032 * velocidad;
    cartas.forEach((c, i) => {
      const d = c.userData;
      d.toca = mundo.sobre === c;
      let aparece = 1;
      if (sola) {
        objetivo.set(lugar.cabeza.x + 1.15 * lugar.escalaCabeza, lugar.cabeza.y - 0.1 + Math.sin(t * 0.9) * 0.08, lugar.cabeza.z + 0.6);
        c.position.lerp(objetivo, quieto ? 1 : Math.min(1, dt * 3));
      } else {
        const k = (i / cartas.length + avance + 0.06) % 1;
        // al volver al centro, la carta renace con otra canción
        if (d.k !== undefined && k < d.k && espera.length) {
          espera.push(d.indice);
          d.indice = espera.shift();
          d.cara.material.map = caraDe(canciones[d.indice]);
          d.cara.material.needsUpdate = true;
        }
        d.k = k;
        espiral(k, i * ORO, c.position);
        c.position.y += Math.sin(t * 0.8 + d.fase) * 0.06;
        aparece = Math.min(1, k / 0.1) * Math.min(1, (1 - k) / 0.12);
      }
      if (d.toca) d.giro += (Math.round(d.giro / (Math.PI * 2)) * Math.PI * 2 - d.giro) * Math.min(1, dt * 6);
      else d.giro += dt * (sola ? 0.5 : 0.9 + Math.sin(d.fase) * 0.2) * velocidad;
      c.rotation.set(Math.sin(t * 0.7 + d.fase) * 0.12, d.giro, Math.sin(t * 0.5 + d.fase) * 0.1);
      const e = d.escala * (d.toca ? 1.2 : 1) * (0.55 + (d.k ?? 0.5) * 0.7) * aparece;
      c.scale.setScalar(sola ? c.scale.x + (e - c.scale.x) * (Math.min(1, dt * 8) || 1) : e);
      c.visible = aparece > 0.02;
      d.aura.material.opacity = (d.toca ? 0.95 : 0.42) + Math.sin(t * 2 + d.fase) * 0.1;
      d.destello.material.opacity = Math.max(0, Math.sin(t * 1.6 + d.fase * 3)) ** 8;
    });
    for (let i = 0; i < M; i++) {
      const [f, a0, r] = semillas[i];
      const k = (f + t * 0.22) % 1;
      const carta = cartas.length ? cartas[i % cartas.length].position : llama;
      const s = k * k * (3 - 2 * k);
      ep[i * 3] = llama.x + (carta.x - llama.x) * s + Math.cos(a0 + k * 8) * r;
      ep[i * 3 + 1] = llama.y + (carta.y - llama.y) * s + Math.sin(k * Math.PI) * 0.3 + Math.sin(a0 + k * 8) * r;
      ep[i * 3 + 2] = llama.z + (carta.z - llama.z) * s;
    }
    estela.attributes.position.needsUpdate = true;
  };
}
