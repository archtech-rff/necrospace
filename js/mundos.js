// Las escenas 3D de cada zona, con la misma calidad que la portada.
// Cada página trae <canvas data-mundo="capilla"> y, si hace falta, sus datos en
// <script type="application/json" id="mundo-datos">. Si el navegador no tiene WebGL,
// la página se queda con su cabecera normal.
import {
  THREE, texturaResplandor, texturaRuido, texturaInscripcion, conViento, geometriaLycoris, geometriaPasto,
  materialPiedra, materialSuelo, materialEmpedrado, texturaLuna, texturaMurcielago, texturaSillares,
  texturaLycoris, ventanal, roseton, ojiva, mosaico, normalDesdeAltura, crearLlama, relojLlamas,
} from './escena.js';
import { edadDeLaLuna } from './extras.js';

const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LLAMA = 0xf4e7c0;
const azar = (a, b) => a + Math.random() * (b - a);

// ── Lo que comparten todas las escenas ──────────────────────────────────────
// Renderer, cámara con paralaje, tamaño, pausa fuera de pantalla y objetos que se tocan.
function escenario(canvas, { fondo = 0x090b0c, niebla = 0x141a1b, densidad = 0.04, sombras = true } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  // en celular, menos pixeles: se ve igual de nítido y va mucho más fluido
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.25 : 1.75));
  renderer.shadowMap.enabled = sombras;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const escena = new THREE.Scene();
  escena.background = new THREE.Color(fondo);
  if (densidad) escena.fog = new THREE.FogExp2(niebla, densidad);
  const camara = new THREE.PerspectiveCamera(45, 2, 0.1, 300);
  const viento = { uTiempo: { value: 0 }, uViento: { value: quieto ? 0.5 : 1 } };

  const mundo = {
    renderer, escena, camara, viento,
    movil: canvas.clientWidth < 720,
    // dónde está la cámara y a dónde mira; ancho = lo que debe caber en pantalla
    vista: { pos: new THREE.Vector3(0, 2, 10), mira: new THREE.Vector3(0, 1.5, 0), ancho: 12, paralaje: 1 },
    tocables: [],
    cuadros: [],          // funciones (t, dt) que se llaman en cada cuadro
    sobre: null,
  };

  // Que lo importante quepa a lo ancho, también en celular.
  mundo.acomodar = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    // vista.fov permite lentes más abiertos (como el 0.5 de los celulares)
    camara.fov = mundo.vista.fov ? (camara.aspect < 1 ? mundo.vista.fov * 1.12 : mundo.vista.fov) : camara.aspect < 1 ? 60 : 45;
    camara.updateProjectionMatrix();
    const tan = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
    const lejos = mundo.vista.ancho / (2 * tan * camara.aspect);
    mundo.distancia = Math.max(lejos, mundo.vista.pos.distanceTo(mundo.vista.mira));
  };

  // Puntero: la cámara se asoma hacia donde está, y resalta lo que se puede tocar.
  const rayo = new THREE.Raycaster();
  const puntero = new THREE.Vector2();
  const mirada = new THREE.Vector2();
  mundo.empujon = 0;
  let antes = new THREE.Vector2();
  const ubicar = (e) => {
    const r = canvas.getBoundingClientRect();
    puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    rayo.setFromCamera(puntero, camara);
    const toque = rayo.intersectObjects(mundo.tocables, true)[0];
    let o = toque?.object;
    while (o && !o.userData.accion) o = o.parent;
    mundo.sobre = o ?? null;
    canvas.style.cursor = mundo.sobre ? 'pointer' : 'default';
  };
  canvas.addEventListener('pointermove', (e) => {
    ubicar(e);
    mundo.empujon = Math.min(0.6, mundo.empujon + puntero.distanceTo(antes) * 1.2);
    antes.copy(puntero);
    if (quieto) dibujar(0);
  });
  canvas.addEventListener('pointerleave', () => { mundo.sobre = null; puntero.set(0, 0); });
  canvas.addEventListener('click', (e) => { ubicar(e); mundo.sobre?.userData.accion(); });

  const reloj = new THREE.Clock();
  let visible = true;
  const dir = new THREE.Vector3();
  function dibujar(dt) {
    const t = quieto ? 0 : reloj.elapsedTime;
    mirada.lerp(puntero, quieto ? 1 : Math.min(1, dt * 2.5));
    const { pos, mira, paralaje } = mundo.vista;
    dir.copy(pos).sub(mira).normalize().multiplyScalar(mundo.distancia);
    camara.position.copy(mira).add(dir);
    camara.position.x += mirada.x * 1.2 * paralaje;
    camara.position.y += mirada.y * 0.4 * paralaje;
    camara.lookAt(mira.x + mirada.x * 0.3 * paralaje, mira.y, mira.z);
    viento.uTiempo.value = t;
    relojLlamas.value = quieto ? 0.7 : t;
    if (!quieto) {
      mundo.empujon *= Math.exp(-dt * 1.4);
      viento.uViento.value = 1 + mundo.empujon;
    }
    for (const f of mundo.cuadros) f(t, dt);
    renderer.render(escena, camara);
  }
  // para texturas que llegan después: con movimiento reducido solo se dibuja un cuadro
  mundo.redibujar = () => { if (quieto) dibujar(0); };
  mundo.arrancar = () => {
    mundo.acomodar();
    addEventListener('resize', () => { mundo.acomodar(); if (quieto) dibujar(0); });
    new ResizeObserver(() => { mundo.acomodar(); if (quieto) dibujar(0); }).observe(canvas);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
    if (quieto) dibujar(0);
    else renderer.setAnimationLoop(() => { if (visible && !document.hidden) dibujar(Math.min(reloj.getDelta(), 0.05)); });
    return true;
  };
  return mundo;
}

// ── Piezas que se repiten entre escenas ─────────────────────────────────────

// Una vela de cera con llama que parpadea. vida: 0 (casi consumida) a 1 (nueva).
// Las primeras de cada escena llevan luz de verdad; las demás solo brillan (es más ligero).
function crearVela(mundo, { vida = 1, color = 0xe9e3d3, llamaColor = 'rgba(250,236,196,1)', alto = 0.6, conLuz = true, radio = 0.07 } = {}) {
  const grupo = new THREE.Group();
  const h = 0.12 + alto * vida;
  const cera = new THREE.Mesh(
    new THREE.CylinderGeometry(radio * 0.92, radio, h, 16),
    new THREE.MeshStandardMaterial({ color, roughness: 0.55, emissive: 0x5a4a2a, emissiveIntensity: 0.35 }));
  cera.position.y = h / 2;
  cera.castShadow = true;
  grupo.add(cera);
  // cera derretida en la orilla
  const borde = new THREE.Mesh(new THREE.TorusGeometry(radio * 0.85, radio * 0.18, 6, 16), cera.material);
  borde.rotation.x = Math.PI / 2;
  borde.position.y = h;
  grupo.add(borde);
  void llamaColor;
  const mecha = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 4), new THREE.MeshBasicMaterial({ color: 0x120c08 }));
  mecha.position.y = h + 0.02;
  const llama = crearLlama(radio * 1.05, radio * 2.9);
  llama.position.y = h + 0.012;
  // resplandor tenue, apenas un aura alrededor de la llama
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: mundo.texHalo ??= texturaResplandor('rgba(244,214,160,0.5)'), blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.22 }));
  halo.position.y = h + 0.1;
  halo.scale.setScalar(radio * 9);
  grupo.add(mecha, llama, halo);
  let luz = null;
  if (conLuz) {
    luz = new THREE.PointLight(LLAMA, 1.6, 5, 2);
    luz.position.y = h + 0.2;
    grupo.add(luz);
  }
  const fase = Math.random() * 10;
  const ritmo = 5 + Math.random() * 4;
  grupo.userData.vela = { llama, halo, luz, cerca: 0 };
  mundo.cuadros.push((t, dt) => {
    const d = grupo.userData.vela;
    const meta = mundo.sobre === grupo ? 1 : 0;
    d.cerca += (meta - d.cerca) * Math.min(1, dt * 7 || 1);
    const p = quieto ? 1 : 0.86 + 0.1 * Math.sin(t * ritmo + fase) + 0.06 * Math.sin(t * ritmo * 2.7 + fase * 3);
    llama.material.uniforms.uFuerza.value = 0.85 + p * 0.15 + d.cerca * 0.35;
    halo.material.opacity = (0.16 + d.cerca * 0.3) * p;
    if (luz) luz.intensity = (1.4 + d.cerca * 3) * p;
  });
  return grupo;
}

// Lycoris 3D con viento, rojas o blancas, instanciadas.
// flexion: 1 = al aire libre; 0 = adentro, donde no hay viento.
function sembrarLycoris(mundo, lugares, blanca = false, flexion = 1) {
  const paleta = blanca
    ? { petalo0: '#c9d3cf', petalo1: '#fbfdfc', estambre: '#eef3f1', antera: '#e9d68e', tallo0: '#274a39', tallo1: '#4c7a5c' }
    : { petalo0: '#a30d22', petalo1: '#f02a45', estambre: '#e02a40', antera: '#f3cf7a', tallo0: '#274a39', tallo1: '#4c7a5c' };
  const geo = geometriaLycoris(paleta);
  const mat = conViento(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5 }), mundo.viento, 0.11 * flexion, blanca ? 0.3 : 0.5);
  const malla = new THREE.InstancedMesh(geo, mat, lugares.length);
  const m = new THREE.Object3D();
  lugares.forEach(([x, y, z, s], i) => {
    m.position.set(x, y, z);
    m.rotation.set(azar(-0.08, 0.08), azar(0, 6.28), azar(-0.08, 0.08));
    m.scale.setScalar(s);
    m.updateMatrix();
    malla.setMatrixAt(i, m.matrix);
  });
  malla.frustumCulled = false;
  return malla;
}

// Partículas que flotan: polvo en la luz, chispas, luciérnagas.
function particulas(mundo, { cuantas = 120, caja = [10, 5, 8], centro = [0, 2.5, 0], color = 'rgba(244,231,192,1)', tam = 0.06, sube = 0.05, opacidad = 0.8 }) {
  const semillas = Array.from({ length: cuantas }, () => [azar(-0.5, 0.5) * caja[0], azar(0, 1) * caja[1], azar(-0.5, 0.5) * caja[2], azar(0, 6.28)]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(cuantas * 3), 3));
  const puntos = new THREE.Points(geo, new THREE.PointsMaterial({
    size: tam, map: texturaResplandor(color), transparent: true, opacity: opacidad, blending: THREE.AdditiveBlending, depthWrite: false }));
  puntos.position.set(...centro);
  puntos.position.y -= caja[1] / 2;
  mundo.escena.add(puntos);
  mundo.cuadros.push((t) => {
    const pos = geo.attributes.position;
    semillas.forEach(([x, y, z, f], i) => {
      const yy = ((y + t * sube * (0.6 + (f % 1))) % caja[1] + caja[1]) % caja[1];
      pos.setXYZ(i, x + Math.sin(t * 0.3 + f) * 0.4, yy + Math.sin(t * 0.7 + f * 2) * 0.1, z + Math.cos(t * 0.25 + f) * 0.4);
    });
    pos.needsUpdate = true;
  });
  return puntos;
}

// Niebla baja que se desliza.
function nieblaBaja(mundo, { cuantos = 10, ancho = 30, fondo = 14, alto = 0.6, opacidad = 0.12, color = 'rgba(175,195,195,0.5)' } = {}) {
  const tex = texturaResplandor(color);
  const bancos = Array.from({ length: cuantos }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: opacidad * azar(0.6, 1.2), depthWrite: false }));
    s.position.set(azar(-0.5, 0.5) * ancho, alto + azar(0, 0.6), azar(-fondo, 3));
    s.scale.set(azar(9, 18), azar(2, 3.6), 1);
    s.userData.v = azar(0.1, 0.3);
    mundo.escena.add(s);
    return s;
  });
  mundo.cuadros.push((t, dt) => {
    for (const b of bancos) { b.position.x += b.userData.v * dt; if (b.position.x > ancho / 2 + 8) b.position.x = -ancho / 2 - 8; }
  });
}

// Cielo de noche con la luna de hoy, estrellas y nubes.
function cielo(mundo, { luna = [14, 13, -40], tamLuna = 4, estrellas = 600 } = {}) {
  const edad = edadDeLaLuna();
  const iluminada = (1 - Math.cos(edad * 2 * Math.PI)) / 2;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaLuna(edad), transparent: true, fog: false, depthWrite: false }));
  sprite.position.set(...luna);
  sprite.scale.setScalar(tamLuna);
  sprite.renderOrder = 2;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaResplandor('rgba(190,225,228,0.5)'), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.35 + iluminada * 0.6 }));
  halo.position.copy(sprite.position);
  halo.scale.setScalar(tamLuna * 6);
  halo.renderOrder = 1;
  mundo.escena.add(halo, sprite);
  const puntos = [];
  for (let i = 0; i < estrellas; i++) puntos.push(azar(-90, 90), azar(4, 60), azar(-45, -90));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(puntos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xdfe9e7, size: 0.16, fog: false, transparent: true, opacity: 0.65 });
  mundo.escena.add(new THREE.Points(geo, mat));
  mundo.cuadros.push((t) => { mat.opacity = 0.55 + 0.12 * Math.sin(t * 0.8); });
  return { iluminada, edad };
}

// Murciélagos que cruzan el cielo.
function murcielagos(mundo, cuantos = 6, altura = 10, fondo = -26) {
  const tex = texturaMurcielago();
  const bichos = Array.from({ length: cuantos }, (_, i) => {
    const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false, depthWrite: false }));
    b.userData = { x: azar(-34, 34), y: altura + azar(0, 6), z: fondo - azar(0, 10), v: azar(2, 4), f: i * 1.7, tam: azar(0.6, 1.1) };
    mundo.escena.add(b);
    return b;
  });
  mundo.cuadros.push((t, dt) => {
    for (const b of bichos) {
      const d = b.userData;
      d.x += d.v * dt;
      if (d.x > 36) { d.x = -36; d.y = altura + azar(0, 6); }
      b.position.set(d.x, d.y + Math.sin(t * 2.2 + d.f) * 0.5, d.z);
      b.scale.set(d.tam * 1.8, d.tam * (0.35 + 0.65 * Math.abs(Math.sin(t * 9 + d.f))), 1);
    }
  });
}

// Piedra de muro con sillares, repetida.
function materialMuro(repetir = [4, 2], tono = 0x9aa6a6) {
  const map = texturaSillares();
  map.repeat.set(...repetir);
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.6, color: tono, roughness: 0.95 });
}

// Piedra moteada repetida (pisos, columnas).
function materialRuido(colores, repetir = [4, 4], extra = {}) {
  const map = texturaRuido(colores, 256, 2600);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(...repetir);
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.3, roughness: 0.92, ...extra });
}

// Columna gótica: basa, fuste de haces y capitel.
function columna(material, alto = 5, radio = 0.32) {
  const g = new THREE.Group();
  const basa = new THREE.Mesh(new THREE.CylinderGeometry(radio * 1.5, radio * 1.7, 0.35, 12), material);
  basa.position.y = 0.17;
  g.add(basa);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const haz = new THREE.Mesh(new THREE.CylinderGeometry(radio * 0.5, radio * 0.5, alto, 10), material);
    haz.position.set(Math.cos(a) * radio * 0.55, alto / 2 + 0.3, Math.sin(a) * radio * 0.55);
    g.add(haz);
  }
  const fuste = new THREE.Mesh(new THREE.CylinderGeometry(radio * 0.75, radio * 0.75, alto, 14), material);
  fuste.position.y = alto / 2 + 0.3;
  const capitel = new THREE.Mesh(new THREE.CylinderGeometry(radio * 1.5, radio * 0.9, 0.4, 12), material);
  capitel.position.y = alto + 0.5;
  g.add(fuste, capitel);
  g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  return g;
}

// Arco apuntado de piedra (para naves y portales).
function arcoOjival(material, ancho = 3, alto = 2, grosor = 0.35, fondo = 0.5) {
  const forma = new THREE.Shape();
  const r = ancho * 0.8;
  const exterior = (s) => {
    const w = ancho / 2 + s;
    forma.moveTo(-w, 0);
    forma.quadraticCurveTo(-w, alto * 0.9 + s, 0, alto + s * 1.2);
    forma.quadraticCurveTo(w, alto * 0.9 + s, w, 0);
  };
  exterior(grosor);
  forma.lineTo(ancho / 2, 0);
  forma.quadraticCurveTo(ancho / 2, alto * 0.9, 0, alto);
  forma.quadraticCurveTo(-ancho / 2, alto * 0.9, -ancho / 2, 0);
  forma.closePath();
  void r;
  const geo = new THREE.ExtrudeGeometry(forma, { depth: fondo, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 18 });
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  return m;
}

// Texto pintado en un plano (letreros, nombres).
function letrero(texto, { ancho = 1024, alto = 256, fuente = '400 150px "UnifrakturMaguntia", serif', color = '#ECEFED', sombra = '#000', fondo = null, brillo = null } = {}) {
  const c = document.createElement('canvas');
  c.width = ancho;
  c.height = alto;
  const g = c.getContext('2d');
  if (fondo) { g.fillStyle = fondo; g.fillRect(0, 0, ancho, alto); }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let tam = parseInt(fuente.match(/(\d+)px/)[1], 10);
  const con = (n) => fuente.replace(/\d+px/, n + 'px');
  g.font = con(tam);
  while (g.measureText(texto).width > ancho * 0.9 && tam > 20) { tam -= 6; g.font = con(tam); }
  if (brillo) { g.shadowColor = brillo; g.shadowBlur = 30; }
  g.fillStyle = sombra;
  g.fillText(texto, ancho / 2 + 4, alto / 2 + 5);
  g.shadowBlur = 0;
  g.fillStyle = color;
  g.fillText(texto, ancho / 2, alto / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Rayo de luz (volumétrico falso): un cono aditivo que se desvanece.
function rayoDeLuz(color = 0x9fe0dc, alto = 8, radio = 1.6, opacidad = 0.12) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 128;
  const g = c.getContext('2d');
  const d = g.createLinearGradient(0, 0, 0, 128);
  d.addColorStop(0, 'rgba(255,255,255,1)');
  d.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 4, 128);
  const tex = new THREE.CanvasTexture(c);
  const cono = new THREE.Mesh(new THREE.CylinderGeometry(radio * 0.25, radio, alto, 24, 1, true),
    new THREE.MeshBasicMaterial({ color, map: tex, transparent: true, opacity: opacidad, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  cono.geometry.translate(0, -alto / 2, 0);
  return cono;
}

// Ir a un elemento de la página con un movimiento suave.
const irA = (selector) => () => document.querySelector(selector)?.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' });
const navegar = (href) => () => { location.href = href; };

export { escenario, crearVela, sembrarLycoris, particulas, nieblaBaja, cielo, murcielagos, materialMuro, materialRuido, columna, arcoOjival, letrero, rayoDeLuz, irA, navegar, quieto, azar, LLAMA };
export { crearLlama, normalDesdeAltura };
export { THREE, texturaResplandor, texturaRuido, texturaInscripcion, conViento, geometriaPasto, materialPiedra, materialSuelo, materialEmpedrado, texturaLuna, texturaLycoris, ventanal, roseton, ojiva, mosaico };
