// Oráculo: el cielo abierto. Una luna enorme con la fase de hoy (iluminada por un
// sol de verdad, así su sombra cae como en el cielo), un astrolabio de plata que
// gira alrededor, cartas de tarot que orbitan y estrellas fugaces.
import { escenario, particulas, irA, azar, THREE, texturaResplandor, normalDesdeAltura } from '../mundos.js';
import { texturasLuna } from './luna-hd.js';

export function crear(canvas, { edad = 0.25, nombre = '' }) {
  const mundo = escenario(canvas, { fondo: 0x04060a, densidad: 0, sombras: false });
  if (!mundo) return false;
  const { escena } = mundo;
  mundo.vista = { pos: new THREE.Vector3(0, 0.6, 12), mira: new THREE.Vector3(0, 0.1, 0), ancho: mundo.movil ? 8.5 : 13, paralaje: 1.6 };
  mundo.renderer.toneMappingExposure = 1.2;

  // ── Cielo profundo: miles de estrellas y nebulosas frías ──────────────────
  {
    const pos = [];
    const col = [];
    const c = new THREE.Color();
    for (let i = 0; i < 4000; i++) {
      const r = azar(40, 90);
      const a = azar(0, Math.PI * 2);
      const b = Math.acos(azar(-1, 1));
      pos.push(r * Math.sin(b) * Math.cos(a), r * Math.cos(b), -Math.abs(r * Math.sin(b) * Math.sin(a)) - 10);
      c.setHSL(azar(0.48, 0.62), azar(0.1, 0.5), azar(0.7, 1));
      col.push(c.r, c.g, c.b);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size: 0.22, vertexColors: true, map: texturaResplandor('rgba(255,255,255,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    escena.add(new THREE.Points(geo, mat));
    for (let i = 0; i < 9; i++) {
      const nube = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaResplandor(i % 3 ? 'rgba(80,140,170,0.5)' : 'rgba(127,214,208,0.45)'), blending: THREE.AdditiveBlending, depthWrite: false, opacity: azar(0.12, 0.3) }));
      nube.position.set(azar(-40, 40), azar(-15, 25), azar(-60, -35));
      nube.scale.set(azar(25, 50), azar(14, 30), 1);
      escena.add(nube);
    }
  }

  // ── La luna: esfera con cráteres, iluminada desde el ángulo de la fase ───
  const { map, normalMap } = texturasLuna(normalDesdeAltura, mundo.movil ? 1024 : 2048);
  const luna = new THREE.Mesh(new THREE.SphereGeometry(2.6, 128, 96),
    new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 1, metalness: 0 }));
  luna.rotation.y = -1.2;
  luna.position.set(0, 0.6, -1);
  escena.add(luna);
  // El sol rodea a la luna según la fase: nueva = detrás, llena = enfrente.
  const angulo = edad * Math.PI * 2;
  const sol = new THREE.DirectionalLight(0xf4f8f8, 4.2);
  sol.position.set(Math.sin(angulo) * 10, 1.5, -Math.cos(angulo) * 10 - 1);
  sol.target = luna;
  escena.add(sol);
  escena.add(new THREE.AmbientLight(0x2a4250, 0.28));   // la luz cenicienta del lado oscuro
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaResplandor('rgba(180,225,232,0.6)'), blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35 + (1 - Math.cos(angulo)) / 2 * 0.5 }));
  halo.position.copy(luna.position);
  halo.position.z -= 2;
  halo.scale.setScalar(15);
  escena.add(halo);
  luna.userData.accion = irA('.oraculo');
  mundo.tocables.push(luna);

  // ── Astrolabio: anillos de plata con marcas, girando en ejes distintos ───
  const plata = new THREE.MeshStandardMaterial({ color: 0xd5dbd9, metalness: 1, roughness: 0.25, emissive: 0x1d4a4f, emissiveIntensity: 0.2 });
  const anillos = [];
  const marcas = (radio, cuantas, largo) => {
    const g = new THREE.Group();
    for (let i = 0; i < cuantas; i++) {
      const a = (i / cuantas) * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, i % 6 === 0 ? largo * 2 : largo, 0.03), plata);
      m.position.set(Math.cos(a) * radio, Math.sin(a) * radio, 0);
      m.rotation.z = a + Math.PI / 2;
      g.add(m);
    }
    return g;
  };
  for (const [radio, grosor, eje, vel] of [[3.4, 0.035, [0.3, 0, 0], 0.12], [3.9, 0.025, [1.25, 0.4, 0], -0.08], [4.4, 0.05, [Math.PI / 2, 0, 0.3], 0.05]]) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TorusGeometry(radio, grosor, 8, 180), plata));
    g.add(marcas(radio, 72, 0.12));
    g.rotation.set(...eje);
    g.position.copy(luna.position);
    g.userData.vel = vel;
    escena.add(g);
    anillos.push(g);
  }
  // anillo de letras (las fases en japonés y los meses)
  {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 96;
    const g = c.getContext('2d');
    g.font = '800 54px "Shippori Mincho B1", serif'; g.textBaseline = 'middle'; g.fillStyle = '#dff8f5'; g.shadowColor = '#7fd6d0'; g.shadowBlur = 16;
    const texto = '新月 · 三日月 · 上弦 · 十三夜 · 満月 · 十六夜 · 下弦 · 有明 · ';
    g.fillText(texto + texto, 10, 50);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
    const banda = new THREE.Mesh(new THREE.CylinderGeometry(4.15, 4.15, 0.22, 128, 1, true),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    banda.position.copy(luna.position);
    banda.rotation.x = 0.25;
    banda.userData.vel = 0.06;
    escena.add(banda);
    anillos.push(banda);
  }

  // ── Cartas de tarot que orbitan ───────────────────────────────────────────
  const dorso = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 420;
    const g = c.getContext('2d');
    g.fillStyle = '#0b1213'; g.fillRect(0, 0, 256, 420);
    g.strokeStyle = '#aeb7b4'; g.lineWidth = 4; g.strokeRect(14, 14, 228, 392);
    g.translate(128, 210);
    for (let i = 0; i < 24; i++) { g.rotate(Math.PI / 12); g.strokeStyle = i % 2 ? 'rgba(127,214,208,0.6)' : 'rgba(174,183,180,0.5)'; g.beginPath(); g.moveTo(0, 30); g.lineTo(0, 90); g.stroke(); }
    g.beginPath(); g.arc(0, 0, 28, 0, Math.PI * 2); g.strokeStyle = '#dff8f5'; g.lineWidth = 3; g.stroke();
    g.beginPath(); g.arc(-8, 0, 22, -1.2, 1.2); g.stroke();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const cara = (titulo) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 420;
    const g = c.getContext('2d');
    g.fillStyle = '#d9d2be'; g.fillRect(0, 0, 256, 420);
    g.strokeStyle = '#1a1613'; g.lineWidth = 4; g.strokeRect(14, 14, 228, 392);
    g.fillStyle = '#8a1626'; g.font = '400 54px "UnifrakturMaguntia", serif'; g.textAlign = 'center'; g.fillText(titulo, 128, 380);
    g.fillStyle = '#1a1613'; g.beginPath(); g.arc(128, 180, 70, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d9d2be'; g.beginPath(); g.arc(150, 170, 64, 0, Math.PI * 2); g.fill();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const cartas = ['Luna', 'Torre', 'Estrella', 'Muerte', 'Ermitaño'].map((t, i, todas) => {
    const g = new THREE.Group();
    const frente = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.23), new THREE.MeshStandardMaterial({ map: cara(t), roughness: 0.7, side: THREE.FrontSide, emissive: 0x6d6658, emissiveIntensity: 0.6 }));
    const atras = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.23), new THREE.MeshBasicMaterial({ map: dorso, side: THREE.FrontSide }));
    atras.rotation.y = Math.PI;
    g.add(frente, atras);
    g.userData.a = (i / todas.length) * Math.PI * 2;
    escena.add(g);
    return g;
  });

  // Nombre de la fase escrito en el cielo, bajo la luna
  if (nombre) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
    const g = c.getContext('2d');
    g.font = '400 110px "UnifrakturMaguntia", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#7fd6d0'; g.shadowBlur = 30; g.fillStyle = '#ecefed'; g.fillText(nombre, 512, 80);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 }));
    s.position.set(0, -2.7, 1.5);
    s.scale.set(4.6, 0.72, 1);
    escena.add(s);
  }

  particulas(mundo, { cuantas: 160, caja: [16, 10, 8], centro: [0, 0.5, 0], color: 'rgba(200,240,250,1)', tam: 0.07, sube: 0.06, opacidad: 0.8 });

  // Estrellas fugaces
  const fugaz = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.04), new THREE.MeshBasicMaterial({ color: 0xdff8f5, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  escena.add(fugaz);
  let proxima = 3;
  let vida = 0;

  mundo.cuadros.push((t, dt) => {
    luna.rotation.y = -1.2 + t * 0.02;
    anillos.forEach((a) => { a.rotation.z += a.userData.vel * (dt || 0); if (a.geometry?.type === 'CylinderGeometry') a.rotation.y += a.userData.vel * (dt || 0); });
    cartas.forEach((c, i) => {
      const a = c.userData.a + t * 0.12;
      c.position.set(Math.cos(a) * 5.4, 0.6 + Math.sin(t * 0.6 + i) * 0.5, Math.sin(a) * 2.2 - 0.5);
      c.rotation.set(Math.sin(t * 0.5 + i) * 0.2, -a + Math.PI / 2 + t * 0.4, Math.sin(t * 0.3 + i) * 0.15);
    });
    proxima -= dt || 0;
    if (proxima <= 0 && t > 0) { vida = 1; proxima = azar(4, 9); fugaz.position.set(azar(-6, 10), azar(4, 7), -6); fugaz.rotation.z = -0.4; }
    if (vida > 0) { vida -= (dt || 0) * 1.2; fugaz.position.x -= (dt || 0) * 14; fugaz.position.y -= (dt || 0) * 5.6; fugaz.material.opacity = Math.max(0, vida); }
  });

  return mundo.arrancar();
}
