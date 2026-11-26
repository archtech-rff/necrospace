// Cementerio en 3D (Three.js). Cada lápida es un enlace: al tocarla, entras.
//   crearCementerio(canvas, [{ titulo, sub, href }, ...])
// Devuelve true si la escena arrancó, false si el navegador no tiene WebGL
// (en ese caso la página muestra las puertas normales).
import * as THREE from 'https://esm.sh/three@0.170.0';
import { edadDeLaLuna } from './extras.js';

const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const COLOR_NOCHE = 0x090b0c;   // tinta
const COLOR_LLAMA = 0xf4e7c0;   // fuego pálido

export async function crearCementerio(canvas, lapidas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return false;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const escena = new THREE.Scene();
  escena.background = new THREE.Color(COLOR_NOCHE);
  escena.fog = new THREE.FogExp2(0x161c1d, 0.042); // niebla gris verdosa

  const camara = new THREE.PerspectiveCamera(45, 2, 0.1, 200);

  // El viento: un reloj compartido por flores, pasto y todo lo que se mece.
  const viento = { uTiempo: { value: 0 }, uViento: { value: quieto ? 0.5 : 1 } };
  const movil = canvas.clientWidth < 720;
  const vertical = canvas.clientWidth < canvas.clientHeight;

  // Las letras de las lápidas usan las fuentes del sitio: esperar a que carguen.
  try {
    await Promise.all([
      document.fonts.load('400 96px "UnifrakturMaguntia"'),
      document.fonts.load('800 40px "Shippori Mincho B1"'),
    ]);
  } catch { /* si fallan se usa la letra de respaldo */ }

  // ── Luz de luna ───────────────────────────────────────────────────────────
  const LUNA = new THREE.Vector3(15, 13.5, -30);
  escena.add(new THREE.HemisphereLight(0x7f9aa3, 0x0a0c0c, 0.6));
  // La luna del fondo es la de hoy: misma fase que la real, y alumbra según qué tan llena esté.
  const edadLuna = edadDeLaLuna();
  const iluminada = (1 - Math.cos(edadLuna * 2 * Math.PI)) / 2;   // 0 = nueva, 1 = llena
  const horaBruja = new Date().getHours() === 3;                  // de 3 a 4 de la mañana
  const luzLuna = new THREE.DirectionalLight(0xc4dbe2, 1.5 + iluminada * 1.9);
  luzLuna.position.copy(LUNA);
  luzLuna.castShadow = true;
  luzLuna.shadow.mapSize.set(1024, 1024);
  luzLuna.shadow.camera.left = -14;
  luzLuna.shadow.camera.right = 14;
  luzLuna.shadow.camera.top = 12;
  luzLuna.shadow.camera.bottom = -12;
  luzLuna.shadow.camera.far = 70;
  luzLuna.shadow.bias = -0.0015;
  escena.add(luzLuna);

  const luna = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaLuna(edadLuna), transparent: true, fog: false, depthWrite: false }));
  luna.position.copy(LUNA);
  luna.scale.set(3.6, 3.6, 1);
  const haloLuna = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texturaResplandor(horaBruja ? 'rgba(214,52,74,0.6)' : 'rgba(190,225,228,0.5)'),
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.35 + iluminada * 0.65 }));
  haloLuna.position.copy(LUNA);
  haloLuna.scale.set(22, 22, 1);
  haloLuna.renderOrder = 1;
  luna.renderOrder = 2;          // la luna se pinta encima de su resplandor
  escena.add(haloLuna, luna);

  // Relámpago lejano: de vez en cuando el cielo se enciende un instante.
  const relampago = new THREE.AmbientLight(0xcfe6ff, 0);
  escena.add(relampago);
  let proximoRayo = 9 + Math.random() * 10;
  let destello = 0;

  // ── Nubes de tormenta ─────────────────────────────────────────────────────
  const texturaNube = texturaResplandor('rgba(150,165,168,0.55)');
  const nubes = Array.from({ length: 22 }, (_, i) => {
    const nube = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texturaNube, transparent: true, opacity: 0.16 + Math.random() * 0.26, depthWrite: false, fog: false,
      color: i % 3 === 0 ? 0x6f9fb5 : 0xd0d8d6 }));
    nube.position.set((Math.random() - 0.5) * 90, 9 + Math.random() * 16, -42 - Math.random() * 14);
    nube.scale.set(26 + Math.random() * 22, 7 + Math.random() * 7, 1);
    nube.userData.v = 0.15 + Math.random() * 0.3;
    nube.userData.opacidad = nube.material.opacity;
    escena.add(nube);
    return nube;
  });

  // ── Estrellas ─────────────────────────────────────────────────────────────
  {
    const puntos = [];
    for (let i = 0; i < 500; i++) {
      puntos.push((Math.random() - 0.5) * 160, 6 + Math.random() * 50, -40 - Math.random() * 40);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(puntos, 3));
    escena.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xdfe9e7, size: 0.13, fog: false, transparent: true, opacity: 0.6 })));
  }

  // ── Suelo con relieve ─────────────────────────────────────────────────────
  {
    const geo = new THREE.PlaneGeometry(120, 120, 90, 90);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const lejos = Math.min(1, Math.hypot(x, z + 1) / 16) ** 2; // casi plano donde están las lápidas
      pos.setY(i, lejos * (Math.sin(x * 0.45) * 0.28 + Math.cos(z * 0.38) * 0.3 + Math.sin(x * 1.7 + z * 1.3) * 0.07));
    }
    geo.computeVertexNormals();
    // Tierra mojada: lodo, musgo, hojas, y charcos donde se refleja la luna.
    const suelo = new THREE.Mesh(geo, materialSuelo());
    suelo.receiveShadow = true;
    escena.add(suelo);

    // Camino empedrado frente a las lápidas
    const camino = new THREE.Mesh(new THREE.PlaneGeometry(24, 2.6), materialEmpedrado());
    camino.rotation.x = -Math.PI / 2;
    camino.position.set(0, 0.025, vertical ? 3.4 : 2.7);
    camino.receiveShadow = true;
    escena.add(camino);
  }

  // ── Piedra ────────────────────────────────────────────────────────────────
  const ANCHO = 1.35;
  const ALTO = 2.35;
  const FONDO = 0.3;
  const forma = new THREE.Shape();
  forma.moveTo(-ANCHO / 2, 0);
  // arco ojival (apuntado), como ventana de catedral
  forma.lineTo(-ANCHO / 2, ALTO * 0.56);
  forma.quadraticCurveTo(-ANCHO / 2, ALTO * 0.86, 0, ALTO);
  forma.quadraticCurveTo(ANCHO / 2, ALTO * 0.86, ANCHO / 2, ALTO * 0.56);
  forma.lineTo(ANCHO / 2, 0);
  forma.closePath();
  const geoLapida = new THREE.ExtrudeGeometry(forma, {
    depth: FONDO, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2, curveSegments: 20 });
  const piedra = texturaRuido(['#4a4e50', '#404446', '#575c5e', '#2f3335'], 256, 2600);
  piedra.wrapS = piedra.wrapT = THREE.RepeatWrapping;
  piedra.repeat.set(0.9, 0.9);
  const matPiedra = new THREE.MeshStandardMaterial({ map: piedra, bumpMap: piedra, bumpScale: 0.35, roughness: 0.97, metalness: 0 });
  const matBase = new THREE.MeshStandardMaterial({ map: piedra, roughness: 1, color: 0x6d7375 });
  // Tres piedras distintas para las lápidas: granito, mármol y pizarra.
  // Cada una trae color, relieve (normal map) y brillo propio (roughness map).
  const piedras = ['granito', 'marmol', 'pizarra'].map((tipo) => materialPiedra(tipo, ANCHO, ALTO));
  const geoBase = new THREE.BoxGeometry(ANCHO + 0.5, 0.22, FONDO + 0.6);
  const geoCruzV = new THREE.BoxGeometry(0.11, 0.52, 0.1);
  const geoCruzH = new THREE.BoxGeometry(0.34, 0.1, 0.1);

  // ── Catedral gótica al fondo ──────────────────────────────────────────────
  {
    const catedral = crearCatedral();
    escena.userData.reloj = catedral.userData.reloj;
    escena.userData.vitrales = catedral.userData.vitrales;
    catedral.position.set(9, -3.2, -50);
    catedral.scale.setScalar(0.88);
    escena.add(catedral);
  }

  // ── Reja de hierro con puntas ─────────────────────────────────────────────
  const reja = new THREE.Group();
  {
    const hierro = new THREE.MeshStandardMaterial({ color: 0x0a070d, roughness: 0.5, metalness: 0.75 });
    const cuantas = 110;
    const paso = 0.4;
    const barras = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 6), hierro, cuantas);
    const puntas = new THREE.InstancedMesh(new THREE.ConeGeometry(0.075, 0.32, 6), hierro, cuantas);
    const m = new THREE.Object3D();
    for (let i = 0; i < cuantas; i++) {
      const x = (i - (cuantas - 1) / 2) * paso;
      const alta = i % 6 === 0 ? 0.35 : 0; // cada tanto, un barrote más alto
      m.position.set(x, 1.15 + alta / 2, 0);
      m.scale.set(1, 1 + alta / 2.3, 1);
      m.updateMatrix();
      barras.setMatrixAt(i, m.matrix);
      m.position.set(x, 2.46 + alta, 0);
      m.scale.set(1, 1, 1);
      m.updateMatrix();
      puntas.setMatrixAt(i, m.matrix);
    }
    barras.castShadow = true;
    reja.add(barras, puntas);
    for (const y of [0.55, 2.0]) {
      const riel = new THREE.Mesh(new THREE.BoxGeometry(cuantas * paso, 0.07, 0.07), hierro);
      riel.position.y = y;
      reja.add(riel);
    }
    escena.add(reja);
  }

  // ── Cruces de piedra y árboles secos ──────────────────────────────────────
  for (const [x, z, s, giro] of [[-9.5, -6.5, 1.25, 0.2], [8.6, -7.5, 1.4, -0.25], [-15, -11, 1.6, 0.1], [14.5, -12, 1.2, -0.1], [-3.2, -10, 1.1, 0.05], [-6.4, -13, 1.5, 0]]) {
    const cruz = new THREE.Group();
    const palo = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.6, 0.26), matPiedra);
    palo.position.y = 1.3;
    const brazo = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.3, 0.26), matPiedra);
    brazo.position.y = 1.85;
    const pie = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.7), matBase);
    pie.position.y = 0.1;
    for (const parte of [palo, brazo, pie]) { parte.castShadow = true; cruz.add(parte); }
    cruz.position.set(x, 0, z);
    cruz.rotation.set(0, giro, giro * 0.3);
    cruz.scale.setScalar(s);
    escena.add(cruz);
  }
  {
    const corteza = new THREE.MeshStandardMaterial({ color: 0x0c080e, roughness: 1 });
    escena.userData.arboles = [];
    const rama = (padre, largo, radio, nivel) => {
      const geo = new THREE.CylinderGeometry(radio * 0.55, radio, largo, 6);
      geo.translate(0, largo / 2, 0);
      const tronco = new THREE.Mesh(geo, corteza);
      tronco.castShadow = nivel > 1;
      padre.add(tronco);
      if (nivel === 0) return;
      const hijas = nivel > 2 ? 3 : 2;
      for (let k = 0; k < hijas; k++) {
        const nudo = new THREE.Group();
        nudo.position.y = largo * (0.7 + Math.random() * 0.3);
        nudo.rotation.set(0, (k / hijas) * Math.PI * 2 + Math.random(), 0.45 + Math.random() * 0.6, 'YXZ');
        tronco.add(nudo);
        rama(nudo, largo * 0.7, radio * 0.58, nivel - 1);
      }
    };
    for (const [x, z, s] of [[-12, -5, 1.25], [12.5, -9, 1.5], [-20, -16, 1.8], [21, -18, 1.6]]) {
      const arbol = new THREE.Group();
      rama(arbol, 2.7, 0.24, 4);
      arbol.position.set(x, -0.1, z);
      arbol.rotation.y = Math.random() * 6;
      arbol.scale.setScalar(s);
      escena.add(arbol);
      escena.userData.arboles.push(arbol);
    }
  }

  // Lápidas de fondo, perdidas en la niebla (no se pueden tocar).
  {
    const cuantas = 46;
    const fondo = new THREE.InstancedMesh(geoLapida, matPiedra, cuantas);
    const m = new THREE.Object3D();
    for (let i = 0; i < cuantas; i++) {
      const lado = i % 2 ? 1 : -1;
      const z = -5 - Math.random() * 30;
      m.position.set(lado * (1.5 + Math.random() * 22), -0.1 - Math.random() * 0.25, z);
      m.rotation.set((Math.random() - 0.5) * 0.14, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.16);
      const s = 0.55 + Math.random() * 0.45;
      m.scale.set(s, s * (0.8 + Math.random() * 0.5), s);
      m.updateMatrix();
      fondo.setMatrixAt(i, m.matrix);
    }
    fondo.castShadow = true;
    fondo.receiveShadow = true;
    escena.add(fondo);
  }

  // ── Las lápidas que son enlaces, cada una con su vela ─────────────────────
  const texturaLlama = texturaResplandor('rgba(250,236,196,1)', true);
  const piezas = lapidas.map((dato, i) => {
    const grupo = new THREE.Group();

    const piedraPropia = piedras[i % piedras.length];
    const cuerpo = new THREE.Mesh(geoLapida, piedraPropia.material);
    cuerpo.castShadow = true;
    cuerpo.receiveShadow = true;
    cuerpo.position.z = -FONDO / 2;
    cuerpo.rotation.z = (Math.sin(i * 12.9898) * 43758.5453 % 1) * 0.05; // un poco chueca
    grupo.add(cuerpo);

    const cruzV = new THREE.Mesh(geoCruzV, matPiedra);
    cruzV.position.set(0, ALTO + 0.2, 0);
    const cruzH = new THREE.Mesh(geoCruzH, matPiedra);
    cruzH.position.set(0, ALTO + 0.27, 0);
    cruzV.castShadow = cruzH.castShadow = true;
    grupo.add(cruzV, cruzH);

    const base = new THREE.Mesh(geoBase, matBase);
    base.position.y = 0.08;
    base.castShadow = true;
    base.receiveShadow = true;
    grupo.add(base);

    // Inscripción grabada
    const grabado = texturaInscripcion(dato, piedraPropia.tinta, piedraPropia.filo);
    const letras = new THREE.Mesh(
      new THREE.PlaneGeometry(ANCHO * 0.94, ALTO * 0.94),
      new THREE.MeshStandardMaterial({
        map: grabado.map, normalMap: grabado.normalMap, normalScale: new THREE.Vector2(1.6, 1.6),
        transparent: true, roughness: piedraPropia.tintaBrillo, metalness: piedraPropia.tintaMetal, depthWrite: false }));
    letras.position.set(0, ALTO / 2 + 0.02, FONDO / 2 + 0.045);
    letras.rotation.z = cuerpo.rotation.z;
    grupo.add(letras);

    // Vela al pie
    const vela = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.08, 0.34, 12),
      new THREE.MeshStandardMaterial({ color: 0xf0f2ee, roughness: 0.6, emissive: 0x55503a, emissiveIntensity: 0.6 }));
    vela.position.set(0.42, 0.36, FONDO / 2 + 0.38);
    grupo.add(vela);
    const llama = crearLlama(0.075, 0.2);
    llama.position.set(0.42, 0.54, FONDO / 2 + 0.38);
    grupo.add(llama);
    const mecha = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 4), new THREE.MeshBasicMaterial({ color: 0x120c08 }));
    mecha.position.set(0.42, 0.55, FONDO / 2 + 0.38);
    grupo.add(mecha);
    const luz = new THREE.PointLight(COLOR_LLAMA, 0, 6.5, 2);
    luz.position.set(0.42, 0.78, FONDO / 2 + 0.55);
    grupo.add(luz);

    grupo.userData = { href: dato.href, luz, llama, llamaX: llama.position.x, fase: Math.random() * 10, ritmo: 5 + Math.random() * 4, cerca: 0 };
    cuerpo.userData.grupo = grupo;
    letras.userData.grupo = grupo;
    escena.add(grupo);
    return grupo;
  });
  const tocables = piezas.flatMap((g) => g.children.filter((h) => h.userData.grupo));

  // ── Niebla baja que se desliza ────────────────────────────────────────────
  const texturaNiebla = texturaResplandor('rgba(175,195,195,0.5)');
  const bancos = Array.from({ length: 14 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaNiebla, transparent: true, opacity: 0.1 + Math.random() * 0.1, depthWrite: false }));
    s.position.set((Math.random() - 0.5) * 34, 0.5 + Math.random() * 0.7, 3 - Math.random() * 22);
    s.scale.set(11 + Math.random() * 9, 2.2 + Math.random() * 1.6, 1);
    s.userData.v = 0.12 + Math.random() * 0.2;
    escena.add(s);
    return s;
  });

  // ── Luciérnagas ───────────────────────────────────────────────────────────
  const N = 70;
  const semillas = Array.from({ length: N }, () => [(Math.random() - 0.5) * 22, 0.4 + Math.random() * 2.6, 4 - Math.random() * 14, Math.random() * 6.28]);
  const geoBichos = new THREE.BufferGeometry();
  geoBichos.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
  escena.add(new THREE.Points(geoBichos, new THREE.PointsMaterial({
    color: 0xc8f0e0, size: 0.14, map: texturaResplandor('rgba(210,255,235,1)'), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })));

  // ── Plumas negras que caen ────────────────────────────────────────────────
  const P = 90;
  const petalos = Array.from({ length: P }, () => ({
    x: (Math.random() - 0.5) * 24, y: Math.random() * 8, z: 5 - Math.random() * 14,
    v: 0.25 + Math.random() * 0.35, f: Math.random() * 6.28 }));
  const geoPetalos = new THREE.BufferGeometry();
  geoPetalos.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(P * 3), 3));
  escena.add(new THREE.Points(geoPetalos, new THREE.PointsMaterial({
    map: texturaPluma(), size: 0.42, transparent: true, alphaTest: 0.2, depthWrite: false })));

  // ── Flores: sobre todo lycoris radiata (higanbana) ────────────────────────
  // Cerca de la cámara son flores 3D de verdad (pétalos rizados, estambres largos)
  // que se mecen con el viento. Lejos, entre la niebla, son siluetas pintadas.
  const geoRoja = geometriaLycoris({ petalo0: '#a30d22', petalo1: '#f02a45', estambre: '#e02a40', antera: '#f3cf7a', tallo0: '#274a39', tallo1: '#4c7a5c' });
  const geoBlanca = geometriaLycoris({ petalo0: '#c9d3cf', petalo1: '#fbfdfc', estambre: '#eef3f1', antera: '#e9d68e', tallo0: '#274a39', tallo1: '#4c7a5c' });
  const matRoja = conViento(new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.5 }), viento, 0.11, 0.5);
  const matNieve = conViento(new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.5 }), viento, 0.11, 0.3);

  const sitio = new THREE.Object3D();
  const sembrar = (geo, mat, cuantas, lugar) => {
    const malla = new THREE.InstancedMesh(geo, mat, cuantas);
    for (let i = 0; i < cuantas; i++) {
      const [x, z, tam] = lugar(i);
      sitio.position.set(x, 0, z);
      sitio.rotation.set((Math.random() - 0.5) * 0.16, Math.random() * 6.28, (Math.random() - 0.5) * 0.16);
      sitio.scale.setScalar(tam);
      sitio.updateMatrix();
      malla.setMatrixAt(i, sitio.matrix);
    }
    malla.frustumCulled = false;
    return malla;
  };
  // Un lugar libre: al frente y a los lados, nunca dentro de una lápida.
  const lugarLibre = () => {
    for (let intento = 0; intento < 30; intento++) {
      const x = (Math.random() - 0.5) * (vertical ? 9 : 26);
      const z = (vertical ? 6.6 : 4.8) - Math.random() * (vertical ? 13 : 7.4);
      const ocupado = vertical ? (Math.abs(x) < 3.5 && z < 1.5 && z > -6.6) : (Math.abs(x) < 7.6 && z < 1.1 && z > -2.6);
      if (ocupado) continue;
      // frente a las lápidas las flores son bajas, para no tapar los nombres
      const enfrente = !vertical && Math.abs(x) < 7.8;
      return [x, z, enfrente ? 0.6 + Math.random() * 0.3 : 1.05 + Math.random() * 0.75];
    }
    return [12, 5, 1];
  };
  // Las flores del campo brotan al azar: nacen del suelo, viven un rato,
  // se marchitan y vuelven a salir en otro lugar. Nunca hay dos visitas iguales.
  const campos = [];
  const nuevaFlor = (nace) => {
    const [x, z, tam] = lugarLibre();
    return {
      x, z, tam, giro: Math.random() * 6.28, incX: (Math.random() - 0.5) * 0.18, incZ: (Math.random() - 0.5) * 0.18,
      nace, muere: quieto ? Infinity : Math.max(nace, 0) + 24 + Math.random() * 60, escala: -1 };
  };
  const campo = (geo, mat, cuantas) => {
    const malla = new THREE.InstancedMesh(geo, mat, cuantas);
    malla.frustumCulled = false;
    // al abrir la página ya hay más de la mitad; las demás van saliendo
    const flores = Array.from({ length: cuantas }, (_, i) => nuevaFlor(quieto || i < cuantas * 0.55 ? -10 : 1 + Math.random() * 22));
    campos.push({ malla, flores });
    escena.add(malla);
  };
  const suave = (v) => v * v * (3 - 2 * v);
  const brotar = (t) => {
    for (const { malla, flores } of campos) {
      let cambio = false;
      flores.forEach((f, i) => {
        let e;
        if (t < f.nace) e = 0;
        else if (t < f.muere) e = suave(Math.min(1, (t - f.nace) / 3.5));
        else if (t < f.muere + 3) e = 1 - suave((t - f.muere) / 3);
        else { Object.assign(f, nuevaFlor(t + Math.random() * 5)); e = 0; }
        if (e === f.escala) return;
        f.escala = e;
        sitio.position.set(f.x, 0, f.z);
        sitio.rotation.set(f.incX, f.giro, f.incZ);
        sitio.scale.setScalar(Math.max(0.0001, f.tam * e));
        sitio.updateMatrix();
        malla.setMatrixAt(i, sitio.matrix);
        cambio = true;
      });
      if (cambio) malla.instanceMatrix.needsUpdate = true;
    }
  };
  campo(geoRoja, matRoja, movil ? 50 : 150);
  campo(geoBlanca, matNieve, movil ? 6 : 18);
  brotar(0);
  for (const g of piezas) {            // un manojo al pie de cada lápida
    const manojo = [[-0.74, 0.5, 0.86], [-0.5, 0.74, 0.72], [-0.96, 0.72, 0.8], [-0.7, 0.96, 0.62]];
    g.add(sembrar(geoRoja, matRoja, manojo.length, (i) => manojo[i]));
  }

  // Flores lejanas (siluetas): se pierden en la niebla.
  const matLycoris = new THREE.SpriteMaterial({ map: texturaLycoris(), transparent: true, alphaTest: 0.08, color: 0xd9d9d9 });
  const matAzul = new THREE.SpriteMaterial({ map: texturaFlor('#7fb6cc', '#dff6f4'), transparent: true, alphaTest: 0.08, color: 0xbfc9c7 });
  const floresLejos = [];
  for (let i = 0; i < (movil ? 50 : 110); i++) {
    const x = (Math.random() - 0.5) * 44;
    const z = -4.5 - Math.random() * 16;
    const material = Math.random() < 0.88 ? matLycoris : matAzul;
    const alto = material === matLycoris ? 0.75 + Math.random() * 0.55 : 0.4 + Math.random() * 0.25;
    const flor = new THREE.Sprite(material);
    flor.center.set(0.5, 0);
    flor.position.set(x, 0, z);
    flor.scale.set(alto * 0.66, alto, 1);
    flor.userData.x = x;
    escena.add(flor);
    floresLejos.push(flor);
  }

  // ── Pasto que se mece ─────────────────────────────────────────────────────
  {
    const pasto = sembrar(geometriaPasto(), conViento(new THREE.MeshStandardMaterial({
      vertexColors: true, side: THREE.DoubleSide, roughness: 1 }), viento, 0.6), movil ? 3500 : 11000, () => {
      const x = (Math.random() - 0.5) * 46;
      const z = 7.5 - Math.random() * 26;
      return [x, z, 0.6 + Math.random() * 1.1];
    });
    pasto.receiveShadow = true;
    escena.add(pasto);
  }

  // ── Murciélagos que cruzan frente a la luna ───────────────────────────────
  const texturaAla = texturaMurcielago();
  const murcielagos = Array.from({ length: movil ? 4 : 9 }, (_, i) => {
    const bicho = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaAla, transparent: true, fog: false, depthWrite: false }));
    bicho.userData = { x: -34 + Math.random() * 68, y: 11 + Math.random() * 7, z: -24 - Math.random() * 10, v: 2.2 + Math.random() * 2, f: i * 1.7, tam: 0.7 + Math.random() * 0.5 };
    bicho.position.set(bicho.userData.x, bicho.userData.y, bicho.userData.z);
    bicho.scale.set(bicho.userData.tam * 1.8, bicho.userData.tam, 1);
    escena.add(bicho);
    return bicho;
  });

  // ── Hitodama: fuegos fatuos que vagan entre las tumbas ────────────────────
  const texturaFatuo = texturaResplandor(horaBruja ? 'rgba(230,60,80,1)' : 'rgba(140,235,222,1)', true);
  const fatuos = Array.from({ length: movil ? 2 : 5 }, (_, i) => {
    const fuego = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaFatuo, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 }));
    fuego.userData = { x: -10 + i * 5 + Math.random() * 2, z: -3 - Math.random() * 7, f: Math.random() * 6.28 };
    fuego.position.set(fuego.userData.x, 1.6, fuego.userData.z);
    fuego.scale.set(0.5, 0.8, 1);
    escena.add(fuego);
    return fuego;
  });

  // ── Acomodo según la forma de la pantalla ─────────────────────────────────
  let distancia = 10;
  let alturaCamara = 2.6;
  let alturaMirada = 2.3;
  function acomodar() {
    const ancho = canvas.clientWidth;
    const alto = canvas.clientHeight;
    if (ancho === 0 || alto === 0) return;
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    const vertical = camara.aspect < 1;
    const n = piezas.length;
    let anchoEscena;
    if (vertical && n > 4) {
      // celular: filas de hasta 3, la más llena al frente
      const filas = Math.ceil(n / 3);
      const base = Math.floor(n / filas);
      const sobran = n % filas;
      let i = 0;
      for (let f = 0; f < filas; f++) {
        const enFila = base + (f >= filas - sobran ? 1 : 0);
        for (let j = 0; j < enFila; j++, i++) {
          const g = piezas[i];
          g.position.set((j - (enFila - 1) / 2) * 1.8, 0, 0.8 - (filas - 1 - f) * 3);
          g.rotation.y = -g.position.x * 0.05;
        }
      }
      anchoEscena = 3 * 1.8 + 0.5;
      reja.position.z = 0.8 - (filas - 1) * 3 - 2.2;
      camara.fov = 58;
      alturaCamara = 6.4;   // desde arriba, para ver las filas de atrás
      alturaMirada = 2.4;
    } else {
      const paso = 1.95;
      piezas.forEach((g, i) => {
        const c = i - (n - 1) / 2;
        g.position.set(c * paso, 0, -Math.abs(c) * 0.5);
        g.rotation.y = -c * 0.085;
      });
      anchoEscena = n * paso + 0.8;
      reja.position.z = -4;
      camara.fov = 45;
      alturaCamara = 2.6;
      alturaMirada = 2.3;
    }
    const tan = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
    distancia = THREE.MathUtils.clamp(anchoEscena / (2 * tan * camara.aspect), 7.5, 19);
    camara.updateProjectionMatrix();
  }

  // ── Puntero: paralaje, resaltar y entrar ──────────────────────────────────
  const rayo = new THREE.Raycaster();
  const puntero = new THREE.Vector2(0, 0);
  const mirada = new THREE.Vector2(0, 0);
  let sobre = null;

  function ubicar(evento) {
    const r = canvas.getBoundingClientRect();
    puntero.set(((evento.clientX - r.left) / r.width) * 2 - 1, -((evento.clientY - r.top) / r.height) * 2 + 1);
    rayo.setFromCamera(puntero, camara);
    const toque = rayo.intersectObjects(tocables, false)[0];
    sobre = toque ? toque.object.userData.grupo : null;
    canvas.style.cursor = sobre ? 'pointer' : 'default';
  }
  let empujon = 0;                 // mover el cursor levanta viento
  let ultimoX = 0;
  let ultimoY = 0;
  canvas.addEventListener('pointermove', (e) => {
    ubicar(e);
    empujon = Math.min(0.6, empujon + Math.hypot(puntero.x - ultimoX, puntero.y - ultimoY) * 1.2);
    ultimoX = puntero.x;
    ultimoY = puntero.y;
    if (quieto) dibujar(0);
  });
  canvas.addEventListener('pointerleave', () => { sobre = null; puntero.set(0, 0); });
  canvas.addEventListener('click', (e) => { ubicar(e); if (sobre) location.href = sobre.userData.href; });

  // ── Dibujo ────────────────────────────────────────────────────────────────
  const reloj = new THREE.Clock();
  let visible = true;

  function dibujar(dt) {
    const t = reloj.elapsedTime;

    mirada.lerp(puntero, quieto ? 1 : Math.min(1, dt * 2.5));
    camara.position.set(mirada.x * 1.5, alturaCamara + mirada.y * 0.45, distancia);
    camara.lookAt(mirada.x * 0.4, alturaMirada, -1);

    viento.uTiempo.value = quieto ? 0 : t;
    relojLlamas.value = quieto ? 0.7 : t;
    // reloj de la catedral: marca la hora real
    const ahora = new Date();
    const manecillas = escena.userData.reloj;
    manecillas.horas.rotation.z = -(((ahora.getHours() % 12) + ahora.getMinutes() / 60) / 12) * Math.PI * 2;
    manecillas.minutos.rotation.z = -((ahora.getMinutes() + ahora.getSeconds() / 60) / 60) * Math.PI * 2;

    if (!quieto) {
      empujon *= Math.exp(-dt * 1.4);
      viento.uViento.value = 1 + empujon;

      // relámpago: un destello suave que se apaga, nunca parpadeo rápido
      proximoRayo -= dt;
      if (proximoRayo <= 0) { destello = 1; proximoRayo = 14 + Math.random() * 18; }
      destello *= Math.exp(-dt * 3.2);
      relampago.intensity = destello * 2.4;
      for (const n of nubes) n.material.opacity = n.userData.opacidad + destello * 0.35;
    }
    const rafaga = quieto ? 0 : Math.sin(t * 1.25) * 0.55 + Math.sin(t * 2.8) * 0.2 + Math.sin(t * 0.4) * 0.45 + 0.35;

    for (const g of piezas) {
      const d = g.userData;
      const meta = g === sobre ? 1 : 0;
      d.cerca += (meta - d.cerca) * (quieto ? 1 : Math.min(1, dt * 7));
      const parpadeo = quieto ? 1 : 0.86 + 0.1 * Math.sin(t * d.ritmo + d.fase) + 0.06 * Math.sin(t * d.ritmo * 2.7 + d.fase * 3);
      d.luz.intensity = (2.4 + d.cerca * 7) * parpadeo;
      d.llama.scale.set(0.075, 0.2 * (1 + d.cerca * 0.3), 1);
      d.llama.material.uniforms.uFuerza.value = 0.85 + parpadeo * 0.15 + d.cerca * 0.3;
      g.position.y = d.cerca * 0.12;
      d.llama.position.x = d.llamaX + rafaga * 0.012; // la llama se inclina con el viento
    }

    if (!quieto) {
      for (const b of bancos) {
        b.position.x += b.userData.v * dt;
        if (b.position.x > 20) b.position.x = -20;
      }
      for (const n of nubes) {
        n.position.x += n.userData.v * dt;
        if (n.position.x > 50) n.position.x = -50;
      }
      for (const bicho of murcielagos) {
        const d = bicho.userData;
        d.x += d.v * dt;
        if (d.x > 36) { d.x = -36; d.y = 11 + Math.random() * 7; }
        bicho.position.set(d.x, d.y + Math.sin(t * 2.2 + d.f) * 0.5, d.z);
        bicho.scale.set(d.tam * 1.8, d.tam * (0.35 + 0.65 * Math.abs(Math.sin(t * 9 + d.f))), 1); // aleteo
      }
      for (const fuego of fatuos) {
        const d = fuego.userData;
        fuego.position.set(d.x + Math.sin(t * 0.3 + d.f) * 2.2, 1.5 + Math.sin(t * 0.9 + d.f * 2) * 0.45, d.z + Math.cos(t * 0.23 + d.f) * 1.6);
        fuego.material.opacity = 0.55 + 0.35 * Math.sin(t * 2.4 + d.f);
      }
      for (const flor of floresLejos) {
        flor.position.x = flor.userData.x + Math.sin(t * 1.25 + flor.userData.x * 0.55 + flor.position.z * 0.35) * 0.05;
      }
      (escena.userData.arboles ?? []).forEach((arbol, i) => {
        arbol.rotation.z = Math.sin(t * 0.7 + i * 1.9) * 0.012 + rafaga * 0.006;
      });
      const pos = geoBichos.attributes.position;
      semillas.forEach(([x, y, z, f], i) => {
        pos.setXYZ(i, x + Math.sin(t * 0.35 + f) * 1.3, y + Math.sin(t * 0.6 + f * 2) * 0.35, z + Math.cos(t * 0.3 + f) * 1.1);
      });
      pos.needsUpdate = true;
      const caen = geoPetalos.attributes.position;
      petalos.forEach((p, i) => {
        p.y -= p.v * dt;
        p.x += (0.5 + rafaga * 0.6) * dt;   // el viento se las lleva
        if (p.x > 13) p.x = -13;
        if (p.y < 0) p.y = 8;
        caen.setXYZ(i, p.x + Math.sin(t * 0.7 + p.f) * 0.5, p.y, p.z + Math.cos(t * 0.5 + p.f) * 0.3);
      });
      caen.needsUpdate = true;
    } else {
      const caen = geoPetalos.attributes.position;
      petalos.forEach((p, i) => caen.setXYZ(i, p.x, p.y, p.z));
      caen.needsUpdate = true;
      const pos = geoBichos.attributes.position;
      semillas.forEach(([x, y, z], i) => pos.setXYZ(i, x, y, z));
      pos.needsUpdate = true;
    }
    brotar(quieto ? 0 : t);
    // los vitrales respiran, como si adentro hubiera velas
    (escena.userData.vitrales ?? []).forEach((luz, i) => {
      luz.material.opacity = quieto ? 0.6 : 0.52 + 0.16 * Math.sin(t * 1.7 + i * 2.1) + 0.06 * Math.sin(t * 6.3 + i);
    });
    renderer.render(escena, camara);
  }

  function ciclo() {
    if (!visible || document.hidden) return;
    dibujar(Math.min(reloj.getDelta(), 0.05));
  }

  acomodar();
  addEventListener('resize', () => { acomodar(); if (quieto) dibujar(0); });
  // El lienzo puede tomar su tamaño real después de arrancar: entonces se vuelve a acomodar.
  new ResizeObserver(() => { acomodar(); if (quieto) dibujar(0); }).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

  if (quieto) dibujar(0);            // un solo cuadro, sin animación
  else renderer.setAnimationLoop(ciclo);
  return true;
}

// ── Llama de vela ───────────────────────────────────────────────────────────
// Un shader dibuja la llama: gota angosta que se estrecha hacia arriba, núcleo
// casi blanco, base azulada, y un vaivén con ruido para que nunca se repita.
// Siempre mira a la cámara. Todas las llamas comparten el mismo reloj.
const relojLlamas = { value: 0 };
function crearLlama(ancho = 0.07, alto = 0.2) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { uTiempo: relojLlamas, uSemilla: { value: Math.random() * 100 }, uFuerza: { value: 1 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 centro = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec2 escala = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
        centro.xy += position.xy * escala;
        gl_Position = projectionMatrix * centro;
      }`,
    fragmentShader: `
      uniform float uTiempo;
      uniform float uSemilla;
      uniform float uFuerza;
      varying vec2 vUv;
      float azar(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float ruido(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(azar(i), azar(i + vec2(1.0, 0.0)), f.x), mix(azar(i + vec2(0.0, 1.0)), azar(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float t = uTiempo + uSemilla;
        float y = vUv.y;
        // la punta se mece más que la base, a ritmo irregular
        float vaiven = (ruido(vec2(t * 1.3, y * 1.5)) - 0.5) * 0.22 * y * y + sin(t * 2.1) * 0.015 * y;
        float x = vUv.x - 0.5 - vaiven;
        // ancho de la gota: redonda abajo, aguja arriba, y respira
        float largo = 0.78 + 0.12 * ruido(vec2(t * 2.7, 3.0));
        float perfil = sqrt(max(0.0, y / 0.22)) * smoothstep(0.0, 0.22, y) ;
        perfil = min(perfil, 1.0) * pow(max(0.0, 1.0 - y / largo), 0.75);
        float ancho = 0.34 * perfil * (0.92 + 0.08 * ruido(vec2(t * 4.0, y * 6.0)));
        float d = abs(x) / max(ancho, 0.0001);
        float cuerpo = smoothstep(1.0, 0.45, d) * step(y, largo);
        float nucleo = smoothstep(0.7, 0.0, d) * smoothstep(largo * 0.75, largo * 0.15, y) * smoothstep(0.02, 0.12, y);
        float base = smoothstep(0.24, 0.04, y) * smoothstep(1.0, 0.3, d);
        vec3 color = mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.8, 0.45), smoothstep(0.0, 0.7, 1.0 - d));
        color = mix(color, vec3(1.0, 0.97, 0.9), nucleo);
        color = mix(color, vec3(0.3, 0.45, 1.0), base * 0.7);
        float alfa = cuerpo * (1.0 - base * 0.45);
        // resplandor muy leve alrededor
        float halo = exp(-length(vec2(x * 3.0, (y - 0.28) * 1.6)) * 7.0) * 0.18;
        gl_FragColor = vec4(color * (alfa + halo) * uFuerza, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const llama = new THREE.Mesh(geo, material);
  llama.scale.set(ancho, alto, 1);
  llama.renderOrder = 5;
  llama.frustumCulled = false;
  llama.userData.base = { ancho, alto };
  return llama;
}

// ── Texturas dibujadas en un canvas (no se descarga ninguna imagen) ─────────

// Mancha suave de luz. Con forma de llama si gota = true.
function texturaResplandor(color, gota = false) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const cy = gota ? 82 : 64;
  const degradado = g.createRadialGradient(64, cy, 0, 64, cy, gota ? 46 : 64);
  degradado.addColorStop(0, gota ? 'rgba(255,250,230,1)' : color);
  if (gota) degradado.addColorStop(0.35, color);
  degradado.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = degradado;
  if (gota) {
    g.beginPath();
    g.moveTo(64, 4);
    g.bezierCurveTo(96, 54, 104, 84, 64, 124);
    g.bezierCurveTo(24, 84, 32, 54, 64, 4);
    g.fill();
  } else {
    g.fillRect(0, 0, 128, 128);
  }
  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

// Superficie moteada (piedra, tierra).
function texturaRuido(colores, lado, motas) {
  const c = document.createElement('canvas');
  c.width = c.height = lado;
  const g = c.getContext('2d');
  g.fillStyle = colores[0];
  g.fillRect(0, 0, lado, lado);
  for (let i = 0; i < motas; i++) {
    g.fillStyle = colores[1 + (i % (colores.length - 1))];
    g.globalAlpha = 0.25 + Math.random() * 0.5;
    const r = 1 + Math.random() * 3.5;
    g.fillRect(Math.random() * lado, Math.random() * lado, r, r * (0.6 + Math.random()));
  }
  g.globalAlpha = 0.5;
  g.strokeStyle = colores[colores.length - 1];
  for (let i = 0; i < 9; i++) { // grietas
    g.lineWidth = 0.6 + Math.random();
    g.beginPath();
    let x = Math.random() * lado;
    let y = Math.random() * lado;
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 40; y += Math.random() * 30; g.lineTo(x, y); }
    g.stroke();
  }
  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

// Texto grabado en la piedra: sombra oscura + filo claro.
function texturaInscripcion({ titulo, sub }, tinta = '#0d1011', filo = 'rgba(255,255,255,0.4)') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 760;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';

  const grabar = (texto, x, y) => {
    g.fillStyle = filo;                 // filo de luz del borde inferior
    g.fillText(texto, x + 2, y + 3);
    g.fillStyle = 'rgba(4,5,6,0.9)';    // sombra del borde superior
    g.fillText(texto, x - 1, y - 2);
    g.fillStyle = tinta;                // lo que rellena el grabado
    g.fillText(texto, x, y);
  };

  // cruz
  g.fillStyle = tinta;
  g.fillRect(250, 150, 12, 70);
  g.fillRect(228, 170, 56, 12);

  if (sub) {
    g.font = '800 46px "Shippori Mincho B1", serif';
    grabar(sub, 256, 282);
  }

  // título: parte en líneas las palabras que no caben
  g.font = '400 104px "UnifrakturMaguntia", "Times New Roman", serif';
  const lineas = [];
  let linea = '';
  for (const palabra of String(titulo).split(/\s+/)) {
    const prueba = linea ? linea + ' ' + palabra : palabra;
    if (linea && g.measureText(prueba).width > 440) { lineas.push(linea); linea = palabra; } else linea = prueba;
  }
  lineas.push(linea);
  let tamano = 104;
  while (tamano > 44 && Math.max(...lineas.map((l) => g.measureText(l).width)) > 450) {
    tamano -= 6;
    g.font = `400 ${tamano}px "UnifrakturMaguntia", "Times New Roman", serif`;
  }
  const y0 = 430 - ((lineas.length - 1) * tamano) / 2;
  lineas.forEach((l, i) => grabar(l, 256, y0 + i * tamano * 1.02));

  // filete
  g.fillStyle = tinta;
  g.fillRect(156, y0 + lineas.length * tamano * 0.9, 200, 4);

  // Relieve: la silueta del texto, difuminada, se vuelve un hueco en la piedra.
  const silueta = document.createElement('canvas');
  silueta.width = c.width;
  silueta.height = c.height;
  const gs = silueta.getContext('2d');
  gs.drawImage(c, 0, 0);
  gs.globalCompositeOperation = 'source-in';
  gs.fillStyle = '#000';
  gs.fillRect(0, 0, c.width, c.height);
  const altura = document.createElement('canvas');
  altura.width = c.width;
  altura.height = c.height;
  const ga = altura.getContext('2d');
  ga.fillStyle = '#fff';
  ga.fillRect(0, 0, c.width, c.height);
  ga.filter = 'blur(2px)';
  ga.drawImage(silueta, 0, 0);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return { map, normalMap: normalDesdeAltura(altura, 3) };
}

// Pluma negra.
function texturaPluma() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.translate(32, 32);
  g.rotate(0.7);
  g.fillStyle = '#060808';
  g.strokeStyle = 'rgba(160,175,172,0.55)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(0, -28);
  g.bezierCurveTo(13, -12, 13, 12, 1, 28);
  g.bezierCurveTo(-13, 12, -13, -12, 0, -28);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(0, -26);
  g.lineTo(1, 30);
  g.stroke();
  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

// Lycoris radiata (higanbana): pétalos finos y rizados, estambres largos.
function texturaLycoris() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const g = c.getContext('2d');
  const cx = 128;
  const cy = 118;
  g.lineCap = 'round';
  g.strokeStyle = '#2f5d4a';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx, 384);
  g.quadraticCurveTo(cx - 10, 250, cx, cy + 4);
  g.stroke();
  const rojos = ['#c2253a', '#b3122a', '#d8324a'];
  g.lineWidth = 6.5;
  for (let i = 0; i < 20; i++) {
    const a = Math.PI + (i / 19) * Math.PI + (Math.random() - 0.5) * 0.16;
    const largo = 60 + Math.random() * 15;
    const x1 = cx + Math.cos(a) * largo;
    const y1 = cy + Math.sin(a) * largo * 0.82;
    const lado = Math.cos(a) >= 0 ? 1 : -1;
    g.strokeStyle = rojos[i % 3];
    g.beginPath();
    g.moveTo(cx, cy);
    g.quadraticCurveTo(x1, y1, x1 + Math.cos(a + lado * 2.2) * 26, y1 + Math.sin(a + lado * 2.2) * 26);
    g.stroke();
  }
  g.lineWidth = 1.7;
  for (let i = 0; i < 16; i++) {
    const a = Math.PI + (i / 15) * Math.PI;
    const largo = 102 + Math.random() * 12;
    const ex = cx + Math.cos(a) * largo;
    const ey = cy + Math.sin(a) * largo * 0.75 - 20;
    g.strokeStyle = '#f0606e';
    g.beginPath();
    g.moveTo(cx, cy);
    g.quadraticCurveTo(cx + Math.cos(a) * largo * 0.6, cy + Math.sin(a) * largo * 0.6 + 10, ex, ey);
    g.stroke();
    g.fillStyle = '#ffd6c8';
    g.beginPath();
    g.arc(ex, ey, 2.8, 0, Math.PI * 2);
    g.fill();
  }
  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

// Flor sencilla de cinco pétalos (las blancas y las azules).
function texturaFlor(petalo, centro) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const g = c.getContext('2d');
  g.strokeStyle = '#2f5d4a';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(64, 192);
  g.quadraticCurveTo(58, 120, 64, 60);
  g.stroke();
  g.fillStyle = petalo;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    g.beginPath();
    g.ellipse(64 + Math.cos(a) * 22, 56 + Math.sin(a) * 22, 20, 12, a, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = centro;
  g.beginPath();
  g.arc(64, 56, 9, 0, Math.PI * 2);
  g.fill();
  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}


// ── Viento ──────────────────────────────────────────────────────────────────
// Hace que un material se doble con el viento: entre más alto el punto, más se mueve.
// El empuje va siempre en la misma dirección del mundo aunque la planta esté girada.
// brillo: cuánto de su propio color conserva en la oscuridad (para que el rojo no se apague).
function conViento(material, viento, flexion, brillo = 0) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTiempo = viento.uTiempo;
    shader.uniforms.uViento = viento.uViento;
    shader.vertexShader = 'uniform float uTiempo;\nuniform float uViento;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 raiz = instanceMatrix[3].xyz;
        mat3 giro = mat3(instanceMatrix);
      #else
        vec3 raiz = vec3(0.0);
        mat3 giro = mat3(1.0);
      #endif
      float fase = raiz.x * 0.55 + raiz.z * 0.35;
      float altoV = max(position.y, 0.0);
      // brisa: una ola lenta que recorre el campo, con temblores chicos encima
      float rafaga = sin(uTiempo * 0.7 + fase) * 0.3 + sin(uTiempo * 1.9 + fase * 1.7) * 0.06
                   + sin(uTiempo * 0.23 + raiz.x * 0.12) * 0.25 + 0.15;
      float doblez = altoV * altoV * uViento * ${flexion.toFixed(3)};
      vec3 empuje = vec3(rafaga * doblez, -abs(rafaga) * doblez * 0.2, cos(uTiempo * 1.05 + fase) * doblez * 0.35);
      float tam = length(giro[0]);       // una flor que apenas brota casi no se mece
      transformed += transpose(giro) * empuje * min(1.0, tam) / (tam * tam);`);
    if (brillo > 0) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vColor.rgb * ${brillo.toFixed(3)};`);
    }
  };
  return material;
}

// ── Lycoris radiata en 3D ───────────────────────────────────────────────────
// Como la flor real: un tallo sin hojas, y arriba un ramillete de 6 flores;
// cada una con 6 pétalos angostos y ondulados que se enroscan hacia atrás,
// y estambres muy largos que salen y se curvan hacia arriba.
function geometriaLycoris(paleta) {
  const pos = [];
  const col = [];
  const idx = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const C = (hex) => new THREE.Color(hex);
  const ARRIBA = V(0, 1, 0);

  // Tubo delgado a lo largo de una curva.
  const tubo = (curva, radio, c0, c1, pasos, lados) => {
    const base = pos.length / 3;
    for (let i = 0; i <= pasos; i++) {
      const t = i / pasos;
      const p = curva(t);
      const tan = curva(Math.min(1, t + 0.02)).sub(curva(Math.max(0, t - 0.02))).normalize();
      const n1 = V(0, 1, 0).cross(tan);
      if (n1.lengthSq() < 1e-4) n1.set(1, 0, 0);
      n1.normalize();
      const n2 = tan.clone().cross(n1).normalize();
      const r = typeof radio === 'function' ? radio(t) : radio;
      const c = c0.clone().lerp(c1, t);
      for (let k = 0; k < lados; k++) {
        const a = (k / lados) * Math.PI * 2;
        const v = p.clone().addScaledVector(n1, Math.cos(a) * r).addScaledVector(n2, Math.sin(a) * r);
        pos.push(v.x, v.y, v.z);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < pasos; i++) {
      for (let k = 0; k < lados; k++) {
        const a = base + i * lados + k;
        const b = base + i * lados + ((k + 1) % lados);
        idx.push(a, b, a + lados, b, b + lados, a + lados);
      }
    }
  };

  // Cinta con pliegue al centro y bordes ondulados: un pétalo.
  const cinta = (curva, lado, normal, ancho, c0, c1, pasos) => {
    const base = pos.length / 3;
    for (let i = 0; i <= pasos; i++) {
      const t = i / pasos;
      const p = curva(t);
      const n = normal(t);
      const w = ancho(t);
      const c = c0.clone().lerp(c1, Math.sin(t * Math.PI) * 0.75 + t * 0.25);
      const onda = Math.sin(t * 17) * w * 0.4;
      const puntos = [
        [p.clone().addScaledVector(lado, -w).addScaledVector(n, onda), 1],
        [p.clone().addScaledVector(n, -w * 0.5), 0.66],          // nervio central, más oscuro
        [p.clone().addScaledVector(lado, w).addScaledVector(n, -onda), 1],
      ];
      for (const [v, k] of puntos) {
        pos.push(v.x, v.y, v.z);
        col.push(c.r * k, c.g * k, c.b * k);
      }
    }
    for (let i = 0; i < pasos; i++) {
      for (let k = 0; k < 2; k++) {
        const a = base + i * 3 + k;
        idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
      }
    }
  };

  const petalo0 = C(paleta.petalo0);
  const petalo1 = C(paleta.petalo1);
  const estambre = C(paleta.estambre);
  const antera = C(paleta.antera);
  const tallo0 = C(paleta.tallo0);
  const tallo1 = C(paleta.tallo1);

  // Tallo
  const ALTO = 0.8;
  const tallo = (t) => V(Math.sin(t * 1.6) * 0.03, t * ALTO, Math.sin(t * 2.3) * 0.016);
  tubo(tallo, (t) => 0.012 - 0.005 * t, tallo0, tallo1, 10, 5);
  const cima = tallo(1);

  const FLORES = 6;
  for (let f = 0; f < FLORES; f++) {
    const ang = (f / FLORES) * Math.PI * 2 + 0.3;
    const eje = V(Math.cos(ang), 0.3 + 0.12 * Math.sin(f * 2.4), Math.sin(ang)).normalize();
    const base = cima.clone().addScaledVector(eje, 0.055);
    tubo((t) => cima.clone().lerp(base, t), 0.0045, tallo1, petalo0, 2, 3); // pedicelo

    const u = eje.clone().cross(ARRIBA).normalize();
    const v = u.clone().cross(eje).normalize();

    // 6 pétalos que se abren y se enroscan hacia atrás
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + f * 0.7;
      const radial = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      const lateral = eje.clone().cross(radial).normalize();
      const R = 0.07 + 0.014 * Math.sin(k * 2.1 + f);
      const vuelta = 3.3 + 0.5 * Math.sin(k + f * 1.3);
      const curva = (t) => {
        const th = t * vuelta;
        return base.clone()
          .addScaledVector(eje, R * Math.sin(th) * 1.2)
          .addScaledVector(radial, R * (1 - Math.cos(th)))
          .addScaledVector(lateral, Math.sin(t * 9 + k) * 0.007);
      };
      const normal = (t) => {
        const th = t * vuelta;
        return eje.clone().multiplyScalar(-Math.sin(th)).addScaledVector(radial, Math.cos(th)).normalize();
      };
      const ancho = (t) => 0.0035 + 0.0115 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.04)), 0.7);
      cinta(curva, lateral, normal, ancho, petalo0, petalo1, 10);
    }

    // 6 estambres y un estilo: largos, hacia afuera y luego hacia arriba
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + f;
      const abre = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      const largo = 0.2 + 0.035 * Math.sin(k * 1.7 + f) + (k === 6 ? 0.045 : 0);
      const curva = (t) => base.clone()
        .addScaledVector(eje, largo * t * (1 - 0.3 * t))
        .addScaledVector(abre, 0.04 * t)
        .addScaledVector(ARRIBA, largo * 0.8 * t * t);
      tubo(curva, 0.0021, estambre, estambre, 7, 3);
      if (k < 6) tubo((t) => curva(0.94 + 0.06 * t), 0.0058, antera, antera, 1, 4); // antera
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// Una brizna de pasto: tira angosta que termina en punta.
function geometriaPasto() {
  const pos = [];
  const col = [];
  const idx = [];
  const abajo = new THREE.Color('#0c1412');
  const punta = new THREE.Color('#587868');
  const PASOS = 4;
  for (let i = 0; i <= PASOS; i++) {
    const t = i / PASOS;
    const w = 0.016 * (1 - t * 0.92);
    const y = t * 0.34;
    const z = t * t * 0.07; // ya nace un poco doblada
    const c = abajo.clone().lerp(punta, t);
    pos.push(-w, y, z, w, y, z);
    col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    if (i < PASOS) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// ── Piedra con material ─────────────────────────────────────────────────────
// De un dibujo en grises (claro = alto, oscuro = hundido) saca el normal map,
// que es lo que hace que la luz marque poros, vetas y grabados.
function normalDesdeAltura(lienzo, fuerza) {
  const w = lienzo.width;
  const h = lienzo.height;
  const origen = lienzo.getContext('2d').getImageData(0, 0, w, h).data;
  const salida = document.createElement('canvas');
  salida.width = w;
  salida.height = h;
  const g = salida.getContext('2d');
  const imagen = g.createImageData(w, h);
  const alto = (x, y) => origen[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (alto(x + 1, y) - alto(x - 1, y)) * fuerza;
      const dy = (alto(x, y + 1) - alto(x, y - 1)) * fuerza;
      const largo = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      imagen.data[i] = (-dx / largo * 0.5 + 0.5) * 255;
      imagen.data[i + 1] = (dy / largo * 0.5 + 0.5) * 255;
      imagen.data[i + 2] = (1 / largo * 0.5 + 0.5) * 255;
      imagen.data[i + 3] = 255;
    }
  }
  g.putImageData(imagen, 0, 0);
  const textura = new THREE.CanvasTexture(salida);
  textura.anisotropy = 4;
  return textura;
}

// Granito, mármol o pizarra, con manchas de lluvia, musgo y líquenes.
// Devuelve el material y los colores con que se graba el texto en esa piedra.
function materialPiedra(tipo, ancho, alto) {
  const W = 512;
  const H = 896;
  const lienzo = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const color = lienzo();
  const altura = lienzo();
  const brillo = lienzo(); // claro = áspero, oscuro = pulido o mojado
  const gc = color.getContext('2d');
  const ga = altura.getContext('2d');
  const gb = brillo.getContext('2d');
  const azar = (a, b) => a + Math.random() * (b - a);
  const gris = (v) => `rgb(${v},${v},${v})`;

  const receta = {
    granito: { base: '#6f7577', aspero: 205, tinta: '#0c0e0f', filo: 'rgba(255,255,255,0.42)', tintaBrillo: 0.9, tintaMetal: 0 },
    marmol: { base: '#cfd5d3', aspero: 105, tinta: '#15191a', filo: 'rgba(255,255,255,0.65)', tintaBrillo: 0.8, tintaMetal: 0 },
    pizarra: { base: '#2b3133', aspero: 150, tinta: '#d9e2df', filo: 'rgba(0,0,0,0.6)', tintaBrillo: 0.35, tintaMetal: 0.85 },
  }[tipo];

  gc.fillStyle = receta.base;
  gc.fillRect(0, 0, W, H);
  ga.fillStyle = gris(150);
  ga.fillRect(0, 0, W, H);
  gb.fillStyle = gris(receta.aspero);
  gb.fillRect(0, 0, W, H);

  if (tipo === 'granito') {
    const granos = ['#3a3f41', '#8b9193', '#a9afb1', '#55595b', '#1f2223', '#7a6f6a'];
    for (let i = 0; i < 26000; i++) {
      const x = Math.random() * W;
      const y = Math.random() * H;
      const r = azar(0.6, 2.6);
      gc.fillStyle = granos[i % granos.length];
      gc.globalAlpha = azar(0.35, 0.9);
      gc.fillRect(x, y, r, r * azar(0.6, 1.4));
      ga.fillStyle = gris(Math.round(azar(90, 215)));
      ga.fillRect(x, y, r, r);
    }
    gc.globalAlpha = 1;
  } else if (tipo === 'marmol') {
    for (let i = 0; i < 60; i++) {           // nubes suaves
      const x = Math.random() * W;
      const y = Math.random() * H;
      const r = azar(60, 190);
      const nube = gc.createRadialGradient(x, y, 0, x, y, r);
      nube.addColorStop(0, i % 2 ? 'rgba(160,172,170,0.20)' : 'rgba(255,255,255,0.22)');
      nube.addColorStop(1, 'rgba(0,0,0,0)');
      gc.fillStyle = nube;
      gc.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 16; i++) {           // vetas
      let x = Math.random() * W;
      let y = -20;
      const grosor = azar(0.5, 3.2);
      gc.beginPath();
      ga.beginPath();
      gc.moveTo(x, y);
      ga.moveTo(x, y);
      while (y < H + 20) {
        x += azar(-34, 34);
        y += azar(14, 60);
        gc.lineTo(x, y);
        ga.lineTo(x, y);
      }
      gc.strokeStyle = i % 4 === 0 ? 'rgba(74,104,110,0.55)' : 'rgba(70,78,80,0.5)';
      gc.lineWidth = grosor;
      gc.stroke();
      ga.strokeStyle = gris(105);
      ga.lineWidth = grosor;
      ga.stroke();
    }
  } else {
    for (let i = 0; i < 520; i++) {          // capas de pizarra
      const y = Math.random() * H;
      const x = Math.random() * W;
      const largo = azar(40, 260);
      gc.strokeStyle = i % 3 === 0 ? 'rgba(120,140,145,0.16)' : 'rgba(0,0,0,0.28)';
      gc.lineWidth = azar(0.6, 2.4);
      gc.beginPath();
      gc.moveTo(x, y);
      gc.lineTo(x + largo, y + azar(-5, 5));
      gc.stroke();
      ga.strokeStyle = gris(Math.round(azar(95, 200)));
      ga.lineWidth = gc.lineWidth;
      ga.beginPath();
      ga.moveTo(x, y);
      ga.lineTo(x + largo, y + azar(-5, 5));
      ga.stroke();
    }
  }

  // Poros y golpes
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const r = azar(1, 5);
    ga.fillStyle = gris(40);
    ga.beginPath();
    ga.arc(x, y, r, 0, Math.PI * 2);
    ga.fill();
    gc.fillStyle = 'rgba(0,0,0,0.28)';
    gc.beginPath();
    gc.arc(x, y, r, 0, Math.PI * 2);
    gc.fill();
  }

  // Escurrimientos de lluvia: bajan desde arriba; ahí la piedra está más oscura y lisa
  for (let i = 0; i < 46; i++) {
    const x = Math.random() * W;
    const y = azar(0, H * 0.35);
    const largo = azar(120, 620);
    const w = azar(3, 18);
    const lluvia = gc.createLinearGradient(0, y, 0, y + largo);
    lluvia.addColorStop(0, 'rgba(8,12,12,0.34)');
    lluvia.addColorStop(1, 'rgba(8,12,12,0)');
    gc.fillStyle = lluvia;
    gc.fillRect(x, y, w, largo);
    const mojado = gb.createLinearGradient(0, y, 0, y + largo);
    mojado.addColorStop(0, 'rgba(40,40,40,0.5)');
    mojado.addColorStop(1, 'rgba(40,40,40,0)');
    gb.fillStyle = mojado;
    gb.fillRect(x, y, w, largo);
  }

  // Musgo al pie y líquenes sueltos
  const musgo = gc.createLinearGradient(0, H * 0.68, 0, H);
  musgo.addColorStop(0, 'rgba(52,84,62,0)');
  musgo.addColorStop(1, 'rgba(42,74,54,0.78)');
  gc.fillStyle = musgo;
  gc.fillRect(0, H * 0.68, W, H * 0.32);
  for (let i = 0; i < 900; i++) {
    const y = H - Math.pow(Math.random(), 2.2) * H * 0.42;
    const x = Math.random() * W;
    const r = azar(2, 9);
    gc.fillStyle = ['rgba(58,96,66,0.55)', 'rgba(36,62,46,0.6)', 'rgba(96,128,88,0.4)'][i % 3];
    gc.beginPath();
    gc.arc(x, y, r, 0, Math.PI * 2);
    gc.fill();
    ga.fillStyle = gris(Math.round(azar(170, 235)));
    ga.beginPath();
    ga.arc(x, y, r, 0, Math.PI * 2);
    ga.fill();
    gb.fillStyle = 'rgba(240,240,240,0.5)';
    gb.beginPath();
    gb.arc(x, y, r, 0, Math.PI * 2);
    gb.fill();
  }
  for (let i = 0; i < 22; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H * 0.8;
    const r = azar(6, 22);
    const liquen = gc.createRadialGradient(x, y, 0, x, y, r);
    liquen.addColorStop(0, 'rgba(190,205,180,0.42)');
    liquen.addColorStop(0.7, 'rgba(150,175,150,0.25)');
    liquen.addColorStop(1, 'rgba(0,0,0,0)');
    gc.fillStyle = liquen;
    gc.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Orillas gastadas
  const orilla = gc.createLinearGradient(0, 0, W, 0);
  orilla.addColorStop(0, 'rgba(0,0,0,0.38)');
  orilla.addColorStop(0.12, 'rgba(0,0,0,0)');
  orilla.addColorStop(0.88, 'rgba(0,0,0,0)');
  orilla.addColorStop(1, 'rgba(0,0,0,0.38)');
  gc.fillStyle = orilla;
  gc.fillRect(0, 0, W, H);

  // La cara de la lápida mide ancho × alto: una sola imagen la cubre entera.
  const preparar = (textura, esColor) => {
    textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
    textura.repeat.set(1 / ancho, 1 / alto);
    textura.offset.set(0.5, 0);
    textura.anisotropy = 4;
    if (esColor) textura.colorSpace = THREE.SRGBColorSpace;
    return textura;
  };
  const material = new THREE.MeshStandardMaterial({
    map: preparar(new THREE.CanvasTexture(color), true),
    normalMap: preparar(normalDesdeAltura(altura, tipo === 'marmol' ? 1.6 : 3.2), false),
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: preparar(new THREE.CanvasTexture(brillo), false),
    roughness: 1,
    metalness: 0,
  });
  return { material, tinta: receta.tinta, filo: receta.filo, tintaBrillo: receta.tintaBrillo, tintaMetal: receta.tintaMetal };
}

// ── Catedral gótica ─────────────────────────────────────────────────────────
// Fachada de dos torres con agujas, rosetón con tracería, portal de arcos
// apuntados, galerías, pináculos y arbotantes. Está tan lejos que la niebla la
// borraría, así que lleva su propia luz pintada: las caras que miran a la luna
// son más claras y los vitrales brillan.
function crearCatedral() {
  const grupo = new THREE.Group();
  const LUZ = new THREE.Vector3(0.55, 0.5, 0.67).normalize();
  // Todo lleva material: sillares gastados en los muros y cobre con pátina en techos y agujas.
  const liso = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, map: texturaSillares() });
  const cobre = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, map: texturaCobre() });
  const PIEDRA = '#46565a';
  const TECHO = '#3f6a66';   // cobre viejo, verdoso

  // Pinta en cada cara qué tanto le da la luz (así se ve con volumen).
  // conFachada: la cara del frente conserva sus coordenadas, porque ahí va una fachada pintada
  const hornear = (geo, hex, conFachada = false) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.computeVertexNormals();
    const original = g.attributes.uv;
    // muros y techos toman el color de su textura; lo demás (cruces) lleva su propio tono
    const tinte = hex === PIEDRA || hex === TECHO ? new THREE.Color(1.35, 1.35, 1.35) : new THREE.Color(hex).multiplyScalar(2.2);
    const baldosa = hex === TECHO ? 3.2 : 6;      // cuántas unidades mide un mosaico de textura
    const n = g.attributes.normal;
    const p = g.attributes.position;
    const colores = new Float32Array(n.count * 3);
    const uv = new Float32Array(n.count * 2);
    for (let i = 0; i < n.count; i++) {
      const nx = n.getX(i);
      const ny = n.getY(i);
      const nz = n.getZ(i);
      const luz = 0.42 + 0.85 * Math.max(0, nx * LUZ.x + ny * LUZ.y + nz * LUZ.z);
      colores[i * 3] = tinte.r * luz;
      colores[i * 3 + 1] = tinte.g * luz;
      colores[i * 3 + 2] = tinte.b * luz;
      // la textura se proyecta según hacia dónde mira cada cara, sin estirarse
      if (conFachada && nz > 0.9) {
        uv[i * 2] = original.getX(i);
        uv[i * 2 + 1] = original.getY(i);
        continue;
      }
      const frente = Math.abs(nz) >= Math.abs(nx);
      uv[i * 2] = (frente ? p.getX(i) : p.getZ(i)) / baldosa;
      uv[i * 2 + 1] = (Math.abs(ny) > 0.9 ? (frente ? p.getZ(i) : p.getX(i)) : p.getY(i)) / baldosa;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colores, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  };
  const pieza = (geo, hex, x, y, z) => {
    const m = new THREE.Mesh(hornear(geo, hex), hex === TECHO ? cobre : liso);
    m.position.set(x, y, z);
    grupo.add(m);
    return m;
  };
  // Caja cuya cara del frente lleva una fachada pintada.
  const cajaConFachada = (w, h, d, textura, x, y, z) => {
    const frente = new THREE.MeshBasicMaterial({ map: textura, fog: false });
    const m = new THREE.Mesh(hornear(new THREE.BoxGeometry(w, h, d), PIEDRA, true), [liso, liso, liso, liso, frente, liso]);
    m.position.set(x, y, z);
    grupo.add(m);
  };
  const pinaculo = (x, y, z, s = 1) => {
    pieza(new THREE.BoxGeometry(0.55 * s, 1.3 * s, 0.55 * s), PIEDRA, x, y + 0.65 * s, z);
    pieza(new THREE.ConeGeometry(0.46 * s, 2.5 * s, 4), PIEDRA, x, y + 2.55 * s, z).rotation.y = Math.PI / 4;
  };
  const cruz = (x, y, z, s = 1) => {
    pieza(new THREE.BoxGeometry(0.14 * s, 1.5 * s, 0.14 * s), '#a9b6b3', x, y + 0.75 * s, z);
    pieza(new THREE.BoxGeometry(0.75 * s, 0.14 * s, 0.14 * s), '#a9b6b3', x, y + 1.05 * s, z);
  };

  // Nave: cuerpo largo hacia atrás, techo a dos aguas y frente con hastial
  const NAVE_W = 14;
  const NAVE_H = 13;
  cajaConFachada(NAVE_W, NAVE_H, 2, fachadaNave(), 0, NAVE_H / 2, 0);
  pieza(new THREE.BoxGeometry(NAVE_W - 1, NAVE_H, 26), PIEDRA, 0, NAVE_H / 2, -14);
  const hastial = new THREE.Shape();
  hastial.moveTo(-NAVE_W / 2, 0);
  hastial.lineTo(0, 6.6);
  hastial.lineTo(NAVE_W / 2, 0);
  hastial.closePath();
  const frenteHastial = new THREE.Mesh(
    new THREE.ShapeGeometry(hastial),
    new THREE.MeshBasicMaterial({ map: fachadaHastial(NAVE_W, 6.6), fog: false }));
  frenteHastial.position.set(0, NAVE_H, 1.01);
  grupo.add(frenteHastial);
  pieza(new THREE.ExtrudeGeometry(hastial, { depth: 27, bevelEnabled: false }), TECHO, 0, NAVE_H, -26);
  cruz(0, NAVE_H + 6.6, 1, 1.1);

  // Reloj del hastial: chiquito, pero marca la hora de verdad.
  const esfera = new THREE.Mesh(new THREE.CircleGeometry(0.66, 32), new THREE.MeshBasicMaterial({ map: texturaReloj(), fog: false }));
  esfera.position.set(0, NAVE_H + 4.5, 1.05);
  grupo.add(esfera);
  const manecilla = (ancho, largo) => {
    const geo = new THREE.PlaneGeometry(ancho, largo);
    geo.translate(0, largo / 2 - 0.05, 0);       // gira desde su base
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x0a0d0e, fog: false }));
    m.position.set(0, NAVE_H + 4.5, 1.07);
    grupo.add(m);
    return m;
  };
  grupo.userData.reloj = { horas: manecilla(0.09, 0.36), minutos: manecilla(0.055, 0.56) };
  for (let i = 0; i < 7; i++) {                      // crestería del hastial
    const t = (i + 1) / 8;
    for (const lado of [-1, 1]) pinaculo(lado * (NAVE_W / 2) * (1 - t), NAVE_H + 6.6 * t - 0.5, 1.1, 0.34);
  }
  // Aguja del crucero
  pieza(new THREE.CylinderGeometry(0.75, 0.9, 3, 8), PIEDRA, 0, NAVE_H + 7.2, -15);
  pieza(new THREE.ConeGeometry(0.95, 12, 8), TECHO, 0, NAVE_H + 14.7, -15);
  cruz(0, NAVE_H + 20.6, -15, 0.8);

  // Torres gemelas
  const TORRE_W = 7;
  const TORRE_H = 20;
  const texturaTorre = fachadaTorre();
  for (const lado of [-1, 1]) {
    const x = lado * (NAVE_W / 2 + TORRE_W / 2);
    cajaConFachada(TORRE_W, TORRE_H, TORRE_W, texturaTorre, x, TORRE_H / 2, -2.4);
    // contrafuertes de esquina, escalonados
    for (const ex of [-1, 1]) {
      const bx = x + ex * (TORRE_W / 2 + 0.25);
      pieza(new THREE.BoxGeometry(1.1, 12, 1.5), PIEDRA, bx, 6, 1.4);
      pieza(new THREE.BoxGeometry(0.85, 6.5, 1.1), PIEDRA, bx, 15.2, 1.25);
      pinaculo(bx, 12, 1.6, 0.62);
      pinaculo(bx, 18.4, 1.3, 0.7);
    }
    // campanario octagonal y aguja
    pieza(new THREE.CylinderGeometry(2.9, 3.2, 4.4, 8), PIEDRA, x, TORRE_H + 2.2, -2.4).rotation.y = Math.PI / 8;
    for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      pinaculo(x + ex * 3, TORRE_H, -2.4 + ez * 3, 0.95);
    }
    const ALTO_AGUJA = 11.5;
    const aguja = pieza(new THREE.ConeGeometry(3.05, ALTO_AGUJA, 8), TECHO, x, TORRE_H + 4.4 + ALTO_AGUJA / 2, -2.4);
    aguja.rotation.y = Math.PI / 8;
    cruz(x, TORRE_H + 4.4 + ALTO_AGUJA, -2.4, 0.9);
    // ganchillos (crockets): los picos que erizan las aristas de la aguja
    const picos = new THREE.InstancedMesh(hornear(new THREE.ConeGeometry(0.13, 0.55, 4), TECHO), cobre, 8 * 9);
    const m = new THREE.Object3D();
    const ARRIBA = new THREE.Vector3(0, 1, 0);
    let k = 0;
    for (let arista = 0; arista < 8; arista++) {
      const a = (arista / 8) * Math.PI * 2;
      for (let j = 1; j <= 9; j++) {
        const t = j / 10.5;
        const r = 3.05 * (1 - t);
        m.position.set(x + Math.cos(a) * r, TORRE_H + 4.4 + ALTO_AGUJA * t, -2.4 + Math.sin(a) * r);
        m.quaternion.setFromUnitVectors(ARRIBA, new THREE.Vector3(Math.cos(a) * 0.75, 0.66, Math.sin(a) * 0.75).normalize());
        m.updateMatrix();
        picos.setMatrixAt(k++, m.matrix);
      }
    }
    grupo.add(picos);
  }

  // Naves laterales, contrafuertes con pináculo y arbotantes
  for (const lado of [-1, 1]) {
    pieza(new THREE.BoxGeometry(6, 6.5, 22), PIEDRA, lado * 10, 3.25, -17);
    for (let i = 0; i < 4; i++) {
      const z = -8.5 - i * 5.4;
      const xp = lado * 16.6;
      pieza(new THREE.BoxGeometry(1, 9.5, 1.5), PIEDRA, xp, 4.75, z);
      pinaculo(xp, 9.5, z, 0.8);
      const arco = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(xp, 8.6, z), new THREE.Vector3(lado * 11, 12.4, z), new THREE.Vector3(lado * 6.6, 11.6, z));
      pieza(new THREE.TubeGeometry(arco, 14, 0.24, 5), PIEDRA, 0, 0, 0);
      const arcoBajo = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(xp, 6, z), new THREE.Vector3(lado * 13.6, 8.2, z), new THREE.Vector3(lado * 12.6, 6.6, z));
      pieza(new THREE.TubeGeometry(arcoBajo, 10, 0.2, 5), PIEDRA, 0, 0, 0);
    }
  }
  // Resplandor de los vitrales: la luz de adentro se derrama hacia afuera
  const brillo = texturaResplandor('rgba(150,232,222,0.6)');
  grupo.userData.vitrales = [[0, 7.65, 8.5], [-10.5, 9.3, 6], [10.5, 9.3, 6], [-4.9, 7.6, 3.4], [4.9, 7.6, 3.4]].map(([x, y, tam]) => {
    const luz = new THREE.Sprite(new THREE.SpriteMaterial({ map: brillo, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.6 }));
    luz.position.set(x, y, 2.2);
    luz.scale.set(tam, tam, 1);
    grupo.add(luz);
    return luz;
  });
  return grupo;
}

// ── Dibujo de fachadas (tracería, vitrales, arquerías) ──────────────────────
const VIDRIOS = ['#c9f2ea', '#8fdcd6', '#62aecb', '#eefcf9', '#3f86a0', '#a8d8c4'];
const SOMBRA = '#161d20';
const PIEDRA_CLARA = '#6f8286';
const PIEDRA_MEDIA = '#46565a';
const PIEDRA_HONDA = '#2a3538';

// Camino de un arco apuntado (ojival).
function ojiva(g, x, y, w, h) {
  g.beginPath();
  g.moveTo(x, y + h);
  g.lineTo(x, y + w * 0.82);
  g.quadraticCurveTo(x + w * 0.03, y + w * 0.2, x + w / 2, y);
  g.quadraticCurveTo(x + w * 0.97, y + w * 0.2, x + w, y + w * 0.82);
  g.lineTo(x + w, y + h);
  g.closePath();
}

// Vitral: mosaico de vidrios de colores fríos, encerrado en la figura actual.
function mosaico(g, x, y, w, h, grano) {
  g.save();
  g.clip();
  for (let yy = y; yy < y + h; yy += grano) {
    for (let xx = x; xx < x + w; xx += grano) {
      g.fillStyle = VIDRIOS[Math.floor(Math.random() * VIDRIOS.length)];
      g.globalAlpha = 0.75 + Math.random() * 0.25;
      g.fillRect(xx, yy, grano + 1, grano + 1);
    }
  }
  g.globalAlpha = 1;
  g.restore();
}

// Ventanal gótico: vidrio, maineles que lo parten en lancetas y un óculo arriba.
function ventanal(g, x, y, w, h, lancetas) {
  ojiva(g, x - 5, y - 6, w + 10, h + 6);     // hueco en sombra
  g.fillStyle = SOMBRA;
  g.fill();
  ojiva(g, x, y, w, h);
  mosaico(g, x, y, w, h, Math.max(5, w / 14));
  g.strokeStyle = PIEDRA_CLARA;
  g.lineWidth = Math.max(3, w * 0.045);
  ojiva(g, x, y, w, h);
  g.stroke();
  const ancho = w / lancetas;
  const arranque = y + w * 0.78;
  for (let i = 0; i < lancetas; i++) {         // lancetas con su cabeza apuntada
    ojiva(g, x + i * ancho, arranque, ancho, y + h - arranque);
    g.stroke();
  }
  const r = w * 0.2;                           // óculo con cuadrifolio
  const cx = x + w / 2;
  const cy = y + w * 0.46;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.beginPath();
    g.arc(cx + Math.cos(a) * r * 0.45, cy + Math.sin(a) * r * 0.45, r * 0.42, 0, Math.PI * 2);
    g.stroke();
  }
}

// Rosetón con tracería: cuadrifolio al centro, 12 pétalos y corona de 12 óculos.
function roseton(g, cx, cy, R) {
  g.beginPath();
  g.arc(cx, cy, R * 1.1, 0, Math.PI * 2);
  g.fillStyle = SOMBRA;
  g.fill();
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.save();
  g.clip();
  g.fillStyle = '#8fdcd6';
  g.fillRect(cx - R, cy - R, R * 2, R * 2);
  for (let i = 0; i < 700; i++) {              // gajos de vidrio
    const a = Math.random() * Math.PI * 2;
    const r0 = Math.random() * R;
    g.beginPath();
    g.arc(cx, cy, r0 + R * 0.09, a, a + 0.16);
    g.arc(cx, cy, r0, a + 0.16, a, true);
    g.closePath();
    g.fillStyle = VIDRIOS[i % VIDRIOS.length];
    g.fill();
  }
  g.restore();
  g.strokeStyle = PIEDRA_CLARA;
  g.lineCap = 'round';
  g.lineWidth = R * 0.04;
  for (const r of [R, R * 0.6, R * 0.17]) {
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.lineWidth = R * 0.022;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const b = a + Math.PI / 12;
    g.beginPath();                              // radios
    g.moveTo(cx + Math.cos(a) * R * 0.17, cy + Math.sin(a) * R * 0.17);
    g.lineTo(cx + Math.cos(a) * R * 0.6, cy + Math.sin(a) * R * 0.6);
    g.stroke();
    g.beginPath();                              // cabeza apuntada de cada pétalo
    g.moveTo(cx + Math.cos(a) * R * 0.44, cy + Math.sin(a) * R * 0.44);
    g.quadraticCurveTo(cx + Math.cos(b) * R * 0.5, cy + Math.sin(b) * R * 0.5, cx + Math.cos(b) * R * 0.6, cy + Math.sin(b) * R * 0.6);
    g.quadraticCurveTo(cx + Math.cos(b) * R * 0.5, cy + Math.sin(b) * R * 0.5, cx + Math.cos(a + Math.PI / 6) * R * 0.44, cy + Math.sin(a + Math.PI / 6) * R * 0.44);
    g.stroke();
    const ox = cx + Math.cos(b) * R * 0.8;      // corona de óculos con trifolio
    const oy = cy + Math.sin(b) * R * 0.8;
    g.beginPath();
    g.arc(ox, oy, R * 0.17, 0, Math.PI * 2);
    g.stroke();
    for (let k = 0; k < 3; k++) {
      const c = b + (k / 3) * Math.PI * 2;
      g.beginPath();
      g.arc(ox + Math.cos(c) * R * 0.075, oy + Math.sin(c) * R * 0.075, R * 0.07, 0, Math.PI * 2);
      g.stroke();
    }
  }
  for (let i = 0; i < 4; i++) {                 // cuadrifolio central
    const a = (i / 4) * Math.PI * 2;
    g.beginPath();
    g.arc(cx + Math.cos(a) * R * 0.075, cy + Math.sin(a) * R * 0.075, R * 0.07, 0, Math.PI * 2);
    g.stroke();
  }
}

// Fila de arquitos ciegos (galería).
function arqueria(g, x, y, w, h, cuantos) {
  const paso = w / cuantos;
  for (let i = 0; i < cuantos; i++) {
    ojiva(g, x + i * paso + paso * 0.14, y, paso * 0.72, h);
    g.fillStyle = PIEDRA_HONDA;
    g.fill();
    g.strokeStyle = PIEDRA_CLARA;
    g.lineWidth = 2;
    g.stroke();
  }
}

// Cornisa con su sombra.
function cornisa(g, y, w) {
  g.fillStyle = PIEDRA_CLARA;
  g.fillRect(0, y, w, 7);
  g.fillStyle = SOMBRA;
  g.fillRect(0, y + 7, w, 6);
}

// Balaustrada calada de cuadrifolios.
function balaustrada(g, y, w, alto) {
  g.fillStyle = PIEDRA_MEDIA;
  g.fillRect(0, y, w, alto);
  g.strokeStyle = PIEDRA_CLARA;
  g.lineWidth = 2;
  const paso = alto * 0.95;
  for (let x = paso / 2; x < w; x += paso) {
    g.beginPath();
    g.arc(x, y + alto / 2, alto * 0.36, 0, Math.PI * 2);
    g.fillStyle = SOMBRA;
    g.fill();
    g.stroke();
  }
  cornisa(g, y - 6, w);
}

// Portal: arcos apuntados uno dentro de otro, puerta y gablete con ganchillos.
function portal(g, cx, base, w, h) {
  const arcos = 6;
  for (let k = 0; k < arcos; k++) {
    const f = 1 - k * 0.11;
    ojiva(g, cx - (w * f) / 2, base - h * f, w * f, h * f);
    g.fillStyle = k % 2 ? PIEDRA_HONDA : PIEDRA_MEDIA;
    g.fill();
    g.strokeStyle = PIEDRA_CLARA;
    g.lineWidth = 2;
    g.stroke();
  }
  const f = 1 - arcos * 0.11;
  ojiva(g, cx - (w * f) / 2, base - h * f, w * f, h * f);
  g.fillStyle = '#080a0b';
  g.fill();
  g.fillStyle = PIEDRA_MEDIA;                  // parteluz
  g.fillRect(cx - 3, base - h * f * 0.62, 6, h * f * 0.62);
  // gablete
  const alto = h * 1.28;
  g.strokeStyle = PIEDRA_CLARA;
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(cx - w * 0.62, base - h * 0.5);
  g.lineTo(cx, base - alto);
  g.lineTo(cx + w * 0.62, base - h * 0.5);
  g.stroke();
  g.fillStyle = PIEDRA_CLARA;
  for (let i = 1; i < 9; i++) {
    const t = i / 9;
    for (const lado of [-1, 1]) {
      g.beginPath();
      g.arc(cx + lado * w * 0.62 * (1 - t), base - h * 0.5 - (alto - h * 0.5) * t - 4, 5, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.fillRect(cx - 3, base - alto - 30, 6, 34);
  g.fillRect(cx - 12, base - alto - 20, 24, 6);
  g.beginPath();                                // trifolio del gablete
  g.arc(cx, base - h * 0.98, w * 0.07, 0, Math.PI * 2);
  g.lineWidth = 3;
  g.stroke();
}

// Sillares, desgaste y la luz de la luna entrando en diagonal.
function fondoPiedra(g, w, h) {
  g.fillStyle = PIEDRA_MEDIA;
  g.fillRect(0, 0, w, h);
  const ALTO = 22;
  const ANCHO = 48;
  for (let y = 0, fila = 0; y < h; y += ALTO, fila++) {
    for (let x = fila % 2 ? -ANCHO / 2 : 0; x < w; x += ANCHO) {
      // cada sillar tiene su propio tono, un filo de luz arriba y sombra abajo
      const tono = Math.random();
      g.fillStyle = tono < 0.5 ? `rgba(0,0,0,${(tono * 0.3).toFixed(3)})` : `rgba(200,225,228,${((tono - 0.5) * 0.14).toFixed(3)})`;
      g.fillRect(x, y, ANCHO, ALTO);
      g.fillStyle = 'rgba(205,228,230,0.10)';
      g.fillRect(x + 1, y + 1, ANCHO - 2, 1.5);
      g.fillStyle = 'rgba(0,0,0,0.34)';
      g.fillRect(x, y + ALTO - 2, ANCHO, 2);
      g.fillRect(x + ANCHO - 2, y, 2, ALTO);
      if (Math.random() < 0.06) {                 // sillar roto o repuesto
        g.fillStyle = 'rgba(0,0,0,0.22)';
        g.fillRect(x + 4, y + 4, ANCHO * 0.5, ALTO * 0.5);
      }
    }
  }
  for (let i = 0; i < Math.round((w * h) / 9000); i++) {   // hollín que escurre
    const x = Math.random() * w;
    const y = Math.random() * h;
    const largo = 60 + Math.random() * 260;
    const hollin = g.createLinearGradient(0, y, 0, y + largo);
    hollin.addColorStop(0, 'rgba(0,0,0,0.34)');
    hollin.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = hollin;
    g.fillRect(x, y, 4 + Math.random() * 16, largo);
  }
  for (let i = 0; i < Math.round((w * h) / 2600); i++) {   // líquenes y musgo
    g.fillStyle = ['rgba(120,160,140,0.16)', 'rgba(70,110,95,0.2)', 'rgba(190,210,200,0.10)'][i % 3];
    g.beginPath();
    g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 7, 0, Math.PI * 2);
    g.fill();
  }
}
// Muro de sillares que se repite sin que se note la unión.
function texturaSillares() {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 440;
  fondoPiedra(c.getContext('2d'), 480, 440);
  const textura = aTextura(c);
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
  return textura;
}
// Cobre viejo: tejas en escama, pátina verde que escurre y manchas oscuras.
function texturaCobre() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3f6a66';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) {                  // pátina que escurre
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const largo = 40 + Math.random() * 160;
    const veta = g.createLinearGradient(0, y, 0, y + largo);
    veta.addColorStop(0, i % 3 ? 'rgba(150,215,200,0.34)' : 'rgba(10,30,30,0.4)');
    veta.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = veta;
    g.fillRect(x, y, 3 + Math.random() * 12, largo);
  }
  for (let fila = 0; fila < 8; fila++) {          // tejas en escama
    for (let x = fila % 2 ? -16 : 0; x < 256; x += 32) {
      const y = fila * 32;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + 18);
      g.quadraticCurveTo(x + 16, y + 40, x + 32, y + 18);
      g.lineTo(x + 32, y);
      g.strokeStyle = 'rgba(8,24,24,0.6)';
      g.lineWidth = 2;
      g.stroke();
      g.beginPath();
      g.moveTo(x + 3, y + 3);
      g.lineTo(x + 3, y + 17);
      g.strokeStyle = 'rgba(190,240,228,0.22)';
      g.lineWidth = 1.5;
      g.stroke();
    }
  }
  for (let i = 0; i < 50; i++) {
    g.fillStyle = 'rgba(20,40,38,0.35)';
    g.beginPath();
    g.arc(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 5, 0, Math.PI * 2);
    g.fill();
  }
  const textura = aTextura(c);
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
  return textura;
}
function luzDeLuna(g, w, h) {
  const luz = g.createLinearGradient(w, 0, 0, h);
  luz.addColorStop(0, 'rgba(190,225,230,0.16)');
  luz.addColorStop(0.5, 'rgba(0,0,0,0)');
  luz.addColorStop(1, 'rgba(0,0,0,0.42)');
  g.fillStyle = luz;
  g.fillRect(0, 0, w, h);
}
function aTextura(lienzo) {
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 8;
  return textura;
}

// Frente de la nave: portales abajo, galería, rosetón y balaustrada.
function fachadaNave() {
  const W = 1024;
  const H = 952;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  fondoPiedra(g, W, H);
  for (const x of [0, W - 46]) {                // contrafuertes a los lados
    g.fillStyle = PIEDRA_CLARA;
    g.fillRect(x, 0, 46, H);
    g.fillStyle = SOMBRA;
    g.fillRect(x === 0 ? 46 : x - 8, 0, 8, H);
    arqueria(g, x + 4, 120, 38, 110, 1);
    arqueria(g, x + 4, 420, 38, 110, 1);
  }
  balaustrada(g, 14, W, 44);
  arqueria(g, 60, 76, W - 120, 78, 22);          // galería alta
  cornisa(g, 166, W);
  roseton(g, W / 2, 392, 205);
  ventanal(g, 92, 250, 120, 300, 2);             // lancetas que flanquean el rosetón
  ventanal(g, W - 212, 250, 120, 300, 2);
  cornisa(g, 618, W);
  arqueria(g, 60, 634, W - 120, 62, 26);          // galería de los reyes
  cornisa(g, 704, W);
  portal(g, W / 2, H, 330, 236);
  portal(g, 190, H, 190, 170);
  portal(g, W - 190, H, 190, 170);
  luzDeLuna(g, W, H);
  return aTextura(c);
}

// Hastial (el triángulo de arriba): arquería escalonada y óculo.
function fachadaHastial(ancho, alto) {
  const W = 1024;
  const H = Math.round((1024 * alto) / ancho);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  fondoPiedra(g, W, H);
  for (let i = 0; i < 9; i++) {                  // lancetas que suben hacia el centro
    const d = Math.abs(i - 4);
    const h = 215 - d * 44;
    ojiva(g, 212 + i * 68, H - h - 20, 46, h);
    g.fillStyle = PIEDRA_HONDA;
    g.fill();
    g.strokeStyle = PIEDRA_CLARA;
    g.lineWidth = 3;
    g.stroke();
  }
  g.strokeStyle = PIEDRA_CLARA;                 // marco de piedra del reloj
  g.lineWidth = 7;
  g.beginPath();
  g.arc(W / 2, H - 330, 54, 0, Math.PI * 2);
  g.stroke();
  cornisa(g, H - 16, W);
  luzDeLuna(g, W, H);
  const textura = aTextura(c);
  // la figura mide ancho × alto con el origen al centro de su base
  textura.repeat.set(1 / ancho, 1 / alto);
  textura.offset.set(0.5, 0);
  return textura;
}

// Frente de cada torre: portal chico, ventanales en dos pisos y campanario.
function fachadaTorre() {
  const W = 512;
  const H = 1464;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  fondoPiedra(g, W, H);
  for (const x of [0, W - 40]) {
    g.fillStyle = PIEDRA_CLARA;
    g.fillRect(x, 0, 40, H);
    g.fillStyle = SOMBRA;
    g.fillRect(x === 0 ? 40 : x - 7, 0, 7, H);
    for (const y of [120, 520, 900]) arqueria(g, x + 4, y, 32, 120, 1);
  }
  balaustrada(g, 12, W, 40);
  // campanario: lancetas muy altas con celosías
  for (const x of [82, 276]) {
    ojiva(g, x, 80, 154, 400);
    g.fillStyle = '#1d3a40';   // adentro del campanario hay una luz tenue
    g.fill();
    g.strokeStyle = PIEDRA_CLARA;
    g.lineWidth = 6;
    g.stroke();
    g.strokeStyle = 'rgba(10,14,15,0.85)';
    g.lineWidth = 9;
    for (let y = 190; y < 470; y += 20) {
      g.beginPath();
      g.moveTo(x + 10, y);
      g.lineTo(x + 144, y);
      g.stroke();
    }
    g.strokeStyle = PIEDRA_CLARA;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x + 77, 150);
    g.lineTo(x + 77, 480);
    g.stroke();
  }
  cornisa(g, 492, W);
  arqueria(g, 50, 508, W - 100, 70, 10);
  cornisa(g, 586, W);
  ventanal(g, 136, 620, 240, 330, 4);            // gran ventanal
  cornisa(g, 968, W);
  arqueria(g, 50, 984, W - 100, 60, 12);
  cornisa(g, 1052, W);
  ventanal(g, 70, 1080, 150, 150, 2);
  ventanal(g, W - 220, 1080, 150, 150, 2);
  portal(g, W / 2, H, 210, 190);
  luzDeLuna(g, W, H);
  return aTextura(c);
}

// Silueta de murciélago con las alas abiertas.
function texturaMurcielago() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#050607';
  g.beginPath();
  g.moveTo(64, 20);                      // cabeza y orejas
  g.lineTo(60, 10);
  g.lineTo(62, 20);
  g.lineTo(66, 20);
  g.lineTo(68, 10);
  g.lineTo(64, 20);
  g.fill();
  for (const lado of [-1, 1]) {          // un ala a cada lado
    g.beginPath();
    g.moveTo(64, 22);
    g.quadraticCurveTo(64 + lado * 26, 2, 64 + lado * 60, 16);
    g.quadraticCurveTo(64 + lado * 50, 24, 64 + lado * 47, 40);
    g.quadraticCurveTo(64 + lado * 38, 30, 64 + lado * 30, 44);
    g.quadraticCurveTo(64 + lado * 22, 34, 64 + lado * 12, 46);
    g.quadraticCurveTo(64 + lado * 8, 40, 64, 46);
    g.closePath();
    g.fill();
  }
  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

// La luna con su fase real y con relieve: mares, cráteres con borde iluminado,
// rayos de impacto y el borde más oscuro, como una esfera de verdad.
// edad: 0 = nueva, 0.5 = llena.
function texturaLuna(edad) {
  const T = 512;
  const c = document.createElement('canvas');
  c.width = c.height = T;
  const g = c.getContext('2d');
  const M = T / 2;
  const R = T * 0.46;
  const dentro = (x, y, r) => Math.hypot(x - M, y - M) + r < R;
  g.beginPath();
  g.arc(M, M, R, 0, Math.PI * 2);
  g.save();
  g.clip();
  const disco = g.createRadialGradient(M - R * 0.25, M - R * 0.3, R * 0.1, M, M, R);
  disco.addColorStop(0, '#f1f5f3');
  disco.addColorStop(1, '#c2cdca');
  g.fillStyle = disco;
  g.fillRect(0, 0, T, T);

  // mares: manchas grandes hechas de muchas chicas, para que no se vean redondas
  for (const [mx, my, mr] of [[0.36, 0.34, 0.2], [0.56, 0.3, 0.13], [0.5, 0.52, 0.17], [0.68, 0.56, 0.11], [0.32, 0.62, 0.1], [0.58, 0.74, 0.09], [0.76, 0.4, 0.07]]) {
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * 6.28;
      const d = Math.random() * mr * T * 0.8;
      const x = mx * T + Math.cos(a) * d;
      const y = my * T + Math.sin(a) * d;
      const r = mr * T * (0.25 + Math.random() * 0.45);
      const mar = g.createRadialGradient(x, y, 0, x, y, r);
      mar.addColorStop(0, 'rgba(88,104,108,0.13)');
      mar.addColorStop(1, 'rgba(88,104,108,0)');
      g.fillStyle = mar;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  // grano fino de la superficie
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(70,86,90,0.10)';
    g.fillRect(Math.random() * T, Math.random() * T, 1.6, 1.6);
  }
  // cráteres: fondo en sombra, borde claro del lado de la luz y oscuro del otro
  for (let i = 0; i < 170; i++) {
    const r = 2 + Math.pow(Math.random(), 3) * 26;
    const x = Math.random() * T;
    const y = Math.random() * T;
    if (!dentro(x, y, r)) continue;
    const hoyo = g.createRadialGradient(x - r * 0.25, y - r * 0.25, 0, x, y, r);
    hoyo.addColorStop(0, 'rgba(60,76,80,0.34)');
    hoyo.addColorStop(0.8, 'rgba(60,76,80,0.12)');
    hoyo.addColorStop(1, 'rgba(60,76,80,0)');
    g.fillStyle = hoyo;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = Math.max(1, r * 0.14);
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.beginPath();
    g.arc(x, y, r, -0.6, 1.5);
    g.stroke();
    g.strokeStyle = 'rgba(40,54,58,0.5)';
    g.beginPath();
    g.arc(x, y, r, 2.3, 4.6);
    g.stroke();
  }
  // dos cráteres jóvenes con sus rayos
  for (const [x, y] of [[T * 0.44, T * 0.78], [T * 0.3, T * 0.46]]) {
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.28;
      const largo = T * (0.06 + Math.random() * 0.22);
      g.lineWidth = 0.6 + Math.random() * 1.6;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * largo, y + Math.sin(a) * largo);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.arc(x, y, 5, 0, Math.PI * 2);
    g.fill();
  }
  // el borde se oscurece: eso la hace esfera y no disco
  const borde = g.createRadialGradient(M, M, R * 0.55, M, M, R);
  borde.addColorStop(0, 'rgba(40,56,60,0)');
  borde.addColorStop(1, 'rgba(40,56,60,0.62)');
  g.fillStyle = borde;
  g.fillRect(0, 0, T, T);

  // sombra de la fase (creciente: lo oscuro queda a la izquierda)
  const k = Math.cos(edad * 2 * Math.PI);                      // 1 = nueva, -1 = llena
  const creciente = edad < 0.5;
  g.beginPath();
  g.moveTo(M, M - R);
  g.arc(M, M, R, -Math.PI / 2, Math.PI / 2, creciente);        // medio disco
  g.ellipse(M, M, Math.abs(k) * R, R, 0, Math.PI / 2, -Math.PI / 2, creciente ? k > 0 : k < 0);
  g.closePath();
  // la parte oscura se vuelve casi transparente: se ve el cielo a través
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = 'rgba(0,0,0,0.93)';
  g.filter = 'blur(12px)';
  g.fill();
  g.restore();
  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

// Carátula del reloj de la catedral.
function texturaReloj() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#d9f1ec';
  g.beginPath();
  g.arc(64, 64, 64, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#0a0d0e';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(64, 64, 58, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.lineWidth = i % 3 === 0 ? 6 : 3;
    g.beginPath();
    g.moveTo(64 + Math.sin(a) * 52, 64 - Math.cos(a) * 52);
    g.lineTo(64 + Math.sin(a) * 40, 64 - Math.cos(a) * 40);
    g.stroke();
  }
  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

// ── Suelo ───────────────────────────────────────────────────────────────────
// Tierra de panteón después de la lluvia: lodo, musgo, piedritas, hojas secas,
// pétalos caídos y charcos lisos donde brilla la luna.
function materialSuelo() {
  const T = 1024;
  const lienzo = () => { const c = document.createElement('canvas'); c.width = c.height = T; return c; };
  const color = lienzo();
  const altura = lienzo();
  const brillo = lienzo();
  const gc = color.getContext('2d');
  const ga = altura.getContext('2d');
  const gb = brillo.getContext('2d');
  const azar = (a, b) => a + Math.random() * (b - a);
  const gris = (v) => `rgb(${v},${v},${v})`;
  // todo se dibuja también corrido una baldosa, para que la textura se repita sin costura
  const repetido = (x, y, r, dibujar) => {
    for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) {
      if (x + dx + r < 0 || x + dx - r > T || y + dy + r < 0 || y + dy - r > T) continue;
      dibujar(x + dx, y + dy);
    }
  };
  const mancha = (g, x, y, r, c0) => {
    const m = g.createRadialGradient(x, y, 0, x, y, r);
    m.addColorStop(0, c0);
    m.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = m;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };

  gc.fillStyle = '#191d1c';
  gc.fillRect(0, 0, T, T);
  ga.fillStyle = gris(128);
  ga.fillRect(0, 0, T, T);
  gb.fillStyle = gris(232);
  gb.fillRect(0, 0, T, T);

  for (let i = 0; i < 260; i++) {                 // lodo claro y oscuro, lomas y hoyos
    const x = Math.random() * T;
    const y = Math.random() * T;
    const r = azar(40, 150);
    const sube = Math.random() < 0.5;
    repetido(x, y, r, (px, py) => {
      mancha(gc, px, py, r, sube ? 'rgba(70,66,56,0.20)' : 'rgba(4,6,6,0.30)');
      mancha(ga, px, py, r, sube ? 'rgba(255,255,255,0.20)' : 'rgba(0,0,0,0.22)');
    });
  }
  for (let i = 0; i < 150; i++) {                 // musgo
    const x = Math.random() * T;
    const y = Math.random() * T;
    const r = azar(14, 70);
    repetido(x, y, r, (px, py) => {
      mancha(gc, px, py, r, 'rgba(46,78,58,0.42)');
      mancha(ga, px, py, r, 'rgba(255,255,255,0.14)');
    });
  }
  for (let i = 0; i < 16000; i++) {               // grano de tierra
    const x = Math.random() * T;
    const y = Math.random() * T;
    const v = Math.round(azar(60, 210));
    ga.fillStyle = gris(v);
    ga.fillRect(x, y, 2, 2);
    gc.fillStyle = v > 150 ? 'rgba(120,118,104,0.16)' : 'rgba(0,0,0,0.2)';
    gc.fillRect(x, y, 2, 2);
  }
  for (let i = 0; i < 520; i++) {                 // piedritas
    const x = Math.random() * T;
    const y = Math.random() * T;
    const r = azar(2, 8);
    repetido(x, y, r, (px, py) => {
      gc.fillStyle = ['#5c6466', '#474e50', '#737b7c'][i % 3];
      gc.beginPath();
      gc.ellipse(px, py, r, r * 0.75, azar(0, 3), 0, Math.PI * 2);
      gc.fill();
      mancha(ga, px, py, r * 1.3, 'rgba(255,255,255,0.9)');
    });
  }
  for (let i = 0; i < 26; i++) {                  // charcos: varias gotas juntas, de orilla irregular
    const x = Math.random() * T;
    const y = Math.random() * T;
    for (let k = 0; k < 7; k++) {
      const px0 = x + azar(-46, 46);
      const py0 = y + azar(-26, 26);
      const r = azar(18, 52);
      repetido(px0, py0, r, (px, py) => {
        for (const [g, relleno] of [[gc, 'rgba(34,52,56,0.55)'], [ga, gris(104)], [gb, gris(36)]]) {
          g.filter = 'blur(5px)';
          g.fillStyle = relleno;
          g.beginPath();
          g.ellipse(px, py, r, r * 0.62, 0, 0, Math.PI * 2);
          g.fill();
          g.filter = 'none';
        }
      });
    }
  }
  for (let i = 0; i < 300; i++) {                 // hojas secas y pétalos de lycoris
    const x = Math.random() * T;
    const y = Math.random() * T;
    const petalo = i % 5 === 0;
    const largo = petalo ? azar(5, 9) : azar(7, 14);
    const giro = azar(0, 6.28);
    repetido(x, y, largo, (px, py) => {
      gc.fillStyle = petalo ? '#9c1226' : ['#2a2622', '#352c22', '#1f2420'][i % 3];
      gc.beginPath();
      gc.ellipse(px, py, largo, largo * (petalo ? 0.28 : 0.42), giro, 0, Math.PI * 2);
      gc.fill();
      ga.fillStyle = gris(190);
      ga.beginPath();
      ga.ellipse(px, py, largo, largo * 0.4, giro, 0, Math.PI * 2);
      ga.fill();
    });
  }

  const preparar = (textura, esColor) => {
    textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
    textura.repeat.set(8, 8);
    textura.anisotropy = 8;
    if (esColor) textura.colorSpace = THREE.SRGBColorSpace;
    return textura;
  };
  return new THREE.MeshStandardMaterial({
    map: preparar(new THREE.CanvasTexture(color), true),
    normalMap: preparar(normalDesdeAltura(altura, 2.6), false),
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: preparar(new THREE.CanvasTexture(brillo), false),
    roughness: 1,
    metalness: 0,
  });
}

// Camino de piedra bola, con las orillas comidas por la tierra.
function materialEmpedrado() {
  const W = 2048;
  const H = 224;
  const lienzo = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const color = lienzo();
  const altura = lienzo();
  const gc = color.getContext('2d');
  const ga = altura.getContext('2d');
  ga.fillStyle = '#000';
  ga.fillRect(0, 0, W, H);
  for (let fila = 0; fila < 6; fila++) {
    for (let x = fila % 2 ? -20 : 0; x < W; x += 40) {
      const cx = x + 20 + (Math.random() - 0.5) * 8;
      const cy = 28 + fila * 34 + (Math.random() - 0.5) * 8;
      if ((fila === 0 || fila === 5) && Math.random() < 0.45) continue;   // orilla incompleta
      const rx = 15 + Math.random() * 5;
      const ry = 12 + Math.random() * 4;
      const tono = 62 + Math.round(Math.random() * 46);
      gc.fillStyle = `rgb(${tono},${tono + 7},${tono + 8})`;
      gc.beginPath();
      gc.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      gc.fill();
      if (Math.random() < 0.3) {                      // musgo entre piedras
        gc.fillStyle = 'rgba(52,88,64,0.5)';
        gc.beginPath();
        gc.ellipse(cx + rx * 0.5, cy + ry * 0.5, rx * 0.5, ry * 0.4, 0, 0, Math.PI * 2);
        gc.fill();
      }
      const domo = ga.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, rx);
      domo.addColorStop(0, '#fff');
      domo.addColorStop(1, '#222');
      ga.fillStyle = domo;
      ga.beginPath();
      ga.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ga.fill();
    }
  }
  const map = new THREE.CanvasTexture(color);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({
    map, normalMap: normalDesdeAltura(altura, 4), normalScale: new THREE.Vector2(1.6, 1.6),
    transparent: true, alphaTest: 0.5, roughness: 0.62, metalness: 0,
    polygonOffset: true, polygonOffsetFactor: -2 });
}

// Piezas que reusan las escenas de las demás zonas (js/mundos.js).
export {
  THREE, texturaResplandor, texturaRuido, texturaInscripcion, conViento, geometriaLycoris, geometriaPasto,
  materialPiedra, materialSuelo, materialEmpedrado, texturaLuna, texturaMurcielago, texturaSillares, texturaCobre,
  texturaPluma, texturaLycoris, ventanal, roseton, ojiva, mosaico, normalDesdeAltura, crearLlama, relojLlamas,
};
