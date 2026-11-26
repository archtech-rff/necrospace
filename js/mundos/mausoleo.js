// Mausoleo: la cripta de una persona (y la puerta de la ciudad en "Entrar").
// Planta clara: basamento con escalinata, cuerpo de sillares con contrafuertes y
// pináculos en las esquinas, techo a dos aguas de cobre viejo y frontón con rosetón.
// La fachada tiene el arco de la puerta hueco de verdad: adentro hay una cámara con
// luz, y las rejas de hierro giran hacia adentro sin tocar el marco.
import {
  escenario, crearVela, sembrarLycoris, particulas, nieblaBaja, cielo, murcielagos, letrero, irA, azar,
  THREE, texturaResplandor, materialSuelo, geometriaPasto, conViento, materialRuido, ventanal, roseton,
} from '../mundos.js';
import { texturaSillares, texturaCobre } from '../escena.js';

export function crear(canvas, { nombre = 'NecroSpace', sub = '', abrir = false, color = null, destino = null }) {
  const mundo = escenario(canvas, { fondo: 0x080a0b, niebla: 0x151b1c, densidad: 0.03 });
  if (!mundo) return false;
  const { escena } = mundo;
  mundo.vista = { pos: new THREE.Vector3(1.2, 2.4, 11), mira: new THREE.Vector3(0, 3.1, 0), ancho: mundo.movil ? 7 : 11.5, paralaje: 1 };
  mundo.renderer.toneMappingExposure = 1.3;
  escena.add(new THREE.HemisphereLight(0x8aa4ad, 0x0a0c0c, 0.7));
  const { iluminada } = cielo(mundo, { luna: [-12, 14, -36], tamLuna: 3.6 });
  const luzLuna = new THREE.DirectionalLight(0xc4dbe2, 1.8 + iluminada * 1.4);
  luzLuna.position.set(-9, 12, 8);
  luzLuna.castShadow = true;
  luzLuna.shadow.mapSize.set(1536, 1536);
  Object.assign(luzLuna.shadow.camera, { left: -9, right: 9, top: 10, bottom: -3, far: 40 });
  luzLuna.shadow.bias = -0.001;
  escena.add(luzLuna);
  murcielagos(mundo, mundo.movil ? 3 : 6);

  // ── Suelo y pasto ─────────────────────────────────────────────────────────
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), materialSuelo());
  suelo.rotation.x = -Math.PI / 2;
  suelo.receiveShadow = true;
  escena.add(suelo);
  const libre = (x, z) => !(Math.abs(x) < 3.8 && z > -4.6 && z < 3.2);
  {
    const mat = conViento(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 }), mundo.viento, 0.6);
    const cuantos = mundo.movil ? 2500 : 7000;
    const pasto = new THREE.InstancedMesh(geometriaPasto(), mat, cuantos);
    const m = new THREE.Object3D();
    for (let i = 0; i < cuantos; i++) {
      let x, z;
      do { x = azar(-16, 16); z = azar(-12, 7); } while (!libre(x, z));
      m.position.set(x, 0, z); m.rotation.y = azar(0, 6.28); m.scale.setScalar(azar(0.6, 1.5)); m.updateMatrix();
      pasto.setMatrixAt(i, m.matrix);
    }
    pasto.frustumCulled = false;
    escena.add(pasto);
  }

  // ── Materiales ────────────────────────────────────────────────────────────
  const sillar = (rx, ry, tono = 0xa3aeae) => {
    const map = texturaSillares();
    map.repeat.set(rx, ry);
    return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.8, color: tono, roughness: 0.93 });
  };
  const muroCaja = sillar(2.4, 2.2);
  const muroFachada = sillar(0.5, 0.48);           // la fachada usa coordenadas en metros
  const moldura = materialRuido(['#5f6a6b', '#535d5e', '#6c7778', '#3e4647'], [2, 1]);
  const cobre = (() => { const map = texturaCobre(); map.repeat.set(3, 2); return new THREE.MeshStandardMaterial({ map, roughness: 0.6, metalness: 0.35 }); })();
  const hierro = new THREE.MeshStandardMaterial({ color: 0x101415, metalness: 0.85, roughness: 0.4 });
  const plata = new THREE.MeshStandardMaterial({ color: 0xc9d0ce, metalness: 1, roughness: 0.3 });
  const colorLuz = new THREE.Color(color ?? 0x8fdcd6);

  const mau = new THREE.Group();
  const caja = (w, h, d, x, y, z, mat = moldura) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    b.position.set(x, y, z);
    mau.add(b);
    return b;
  };

  // Basamento y escalinata (tres escalones, de frente)
  const ALTO_BASE = 0.5;
  const FRENTE = 0.9;                       // z de la fachada
  caja(6.0, ALTO_BASE, 5.6, 0, ALTO_BASE / 2, -1.9, moldura);
  for (let k = 0; k < 3; k++) {
    const h = ALTO_BASE * (k + 1) / 3;
    const d = (3 - k) * 0.42;
    caja(4.2 - k * 0.3, h, d, 0, h / 2, FRENTE + 0.18 + d / 2, moldura);
  }

  // Cuerpo: muros laterales y trasero. El frente es la fachada (aparte), para que la puerta sea hueca.
  const ALTO = 4.3;
  const y0 = ALTO_BASE;
  const ocultar = new THREE.MeshBasicMaterial({ visible: false });
  const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(4.6, ALTO, 4.6), [muroCaja, muroCaja, moldura, moldura, ocultar, muroCaja]);
  cuerpo.position.set(0, y0 + ALTO / 2, FRENTE - 2.3);
  mau.add(cuerpo);

  // Fachada con hueco de puerta en arco apuntado y dos ventanas lanceoladas
  const W = 4.6;
  const arco = (x, y, w, h) => {
    const p = new THREE.Path();
    p.moveTo(x - w / 2, y);
    p.lineTo(x - w / 2, y + h - w * 0.62);
    p.quadraticCurveTo(x - w / 2, y + h - w * 0.12, x, y + h);
    p.quadraticCurveTo(x + w / 2, y + h - w * 0.12, x + w / 2, y + h - w * 0.62);
    p.lineTo(x + w / 2, y);
    p.closePath();
    return p;
  };
  const PUERTA = { w: 1.8, h: 3.05 };
  const forma = new THREE.Shape();
  forma.moveTo(-W / 2, 0); forma.lineTo(W / 2, 0); forma.lineTo(W / 2, ALTO); forma.lineTo(-W / 2, ALTO); forma.closePath();
  forma.holes.push(arco(0, 0.06, PUERTA.w, PUERTA.h), arco(-1.55, 1.5, 0.46, 1.5), arco(1.55, 1.5, 0.46, 1.5));
  const fachada = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: 0.36, bevelEnabled: false, curveSegments: 24 }), muroFachada);
  fachada.position.set(0, y0, FRENTE - 0.36);
  mau.add(fachada);
  // marco moldurado alrededor de la puerta (arco dentro de arco)
  {
    const f = new THREE.Shape();
    const ext = arco(0, 0, PUERTA.w + 0.44, PUERTA.h + 0.34);
    f.setFromPoints(ext.getPoints(40));
    f.holes.push(arco(0, 0, PUERTA.w, PUERTA.h + 0.02));
    const marco = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.16, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 24 }), moldura);
    marco.position.set(0, y0 + 0.06, FRENTE);
    mau.add(marco);
    // columnillas a los lados del portal
    for (const x of [-1.2, 1.2]) {
      const fuste = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.4, 12), moldura);
      fuste.position.set(x, y0 + 1.2, FRENTE + 0.12);
      const capitel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.18, 12), moldura);
      capitel.position.set(x, y0 + 2.45, FRENTE + 0.12);
      mau.add(fuste, capitel);
    }
  }

  // Cámara interior: un cuarto oscuro con luz del color de la cripta
  {
    const cuarto = new THREE.Mesh(new THREE.BoxGeometry(4.2, ALTO - 0.1, 4.2), new THREE.MeshStandardMaterial({ color: 0x1a2223, roughness: 1, side: THREE.BackSide }));
    cuarto.position.set(0, y0 + (ALTO - 0.1) / 2, FRENTE - 2.5);
    mau.add(cuarto);
    // al fondo, un sarcófago y un vitral que brilla
    const sarcofago = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 2.0), moldura);
    sarcofago.position.set(0, y0 + 0.35, FRENTE - 3.1);
    mau.add(sarcofago);
    const c = document.createElement('canvas'); c.width = 200; c.height = 420;
    ventanal(c.getContext('2d'), 10, 10, 180, 400, 2);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const vidrio = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.9), new THREE.MeshBasicMaterial({ map: tex, color: colorLuz.clone().lerp(new THREE.Color(0xffffff), 0.5) }));
    vidrio.position.set(0, y0 + 2.2, FRENTE - 4.55);
    mau.add(vidrio);
  }
  const luzAdentro = new THREE.PointLight(colorLuz, 6, 7, 1.6);
  luzAdentro.position.set(0, y0 + 2, FRENTE - 1.4);
  mau.add(luzAdentro);
  // vitrales de las ventanas de la fachada
  for (const x of [-1.55, 1.55]) {
    const c = document.createElement('canvas'); c.width = 100; c.height = 330;
    ventanal(c.getContext('2d'), 4, 4, 92, 322, 1);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const v = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 1.52), new THREE.MeshBasicMaterial({ map: tex, color: colorLuz.clone().lerp(new THREE.Color(0xffffff), 0.35) }));
    v.position.set(x, y0 + 2.25, FRENTE - 0.3);
    mau.add(v);
  }

  // Rejas de hierro: giran sobre las jambas hacia adentro
  const reja = (lado) => {
    const g = new THREE.Group();
    const ancho = PUERTA.w / 2 - 0.02;
    const alto = PUERTA.h - PUERTA.w * 0.62 - 0.08;
    const pieza = (w, h, x, y) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), hierro); b.position.set(x * lado, y, 0); g.add(b); };
    pieza(0.06, alto, 0.03, alto / 2);                          // bastidor junto a la bisagra
    pieza(0.06, alto, ancho - 0.03, alto / 2);                  // bastidor del centro
    pieza(ancho, 0.06, ancho / 2, 0.05);
    pieza(ancho, 0.06, ancho / 2, alto - 0.03);
    pieza(ancho, 0.05, ancho / 2, alto * 0.62);
    for (let k = 1; k < 5; k++) pieza(0.025, alto, (k / 5) * ancho, alto / 2);   // barrotes
    // remate: puntas de lanza
    for (let k = 1; k < 5; k++) {
      const punta = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 6), hierro);
      punta.position.set(((k / 5) * ancho) * lado, alto + 0.07, 0);
      g.add(punta);
    }
    // cruz calada al centro de cada hoja
    pieza(0.04, 0.42, ancho * 0.5, alto * 0.38);
    pieza(0.26, 0.04, ancho * 0.5, alto * 0.42);
    const aldaba = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 8, 20), plata);
    aldaba.position.set((ancho - 0.12) * lado, alto * 0.5, 0.04);
    g.add(aldaba);
    g.position.set(-PUERTA.w / 2 * lado, y0 + 0.08, FRENTE - 0.18);
    return g;
  };
  const izq = reja(1);
  const der = reja(-1);
  mau.add(izq, der);

  // Contrafuertes y pináculos en las esquinas
  for (const x of [-2.45, 2.45]) {
    for (const z of [FRENTE + 0.05, FRENTE - 4.55]) {
      caja(0.42, ALTO + 0.2, 0.42, x, y0 + (ALTO + 0.2) / 2, z, moldura);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), moldura);
      base.position.set(x, y0 + ALTO + 0.35, z);
      const aguja = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.1, 4), cobre);
      aguja.position.set(x, y0 + ALTO + 1.05, z);
      aguja.rotation.y = Math.PI / 4;
      const remate = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), plata);
      remate.position.set(x, y0 + ALTO + 1.63, z);
      mau.add(base, aguja, remate);
    }
  }

  // Cornisa y techo a dos aguas
  caja(5.1, 0.24, 5.1, 0, y0 + ALTO + 0.12, FRENTE - 2.3, moldura);
  const TECHO = 2.1;
  {
    const t = new THREE.Shape();
    t.moveTo(-2.65, 0); t.lineTo(0, TECHO); t.lineTo(2.65, 0); t.closePath();
    const techo = new THREE.Mesh(new THREE.ExtrudeGeometry(t, { depth: 5.0, bevelEnabled: false }), cobre);
    techo.position.set(0, y0 + ALTO + 0.24, FRENTE - 4.85);
    mau.add(techo);
    // frontón: marco triangular de piedra con rosetón al centro
    const f = new THREE.Shape();
    f.moveTo(-2.75, -0.05); f.lineTo(0, TECHO + 0.12); f.lineTo(2.75, -0.05); f.closePath();
    const hueco = new THREE.Path();
    hueco.moveTo(-2.25, 0.18); hueco.lineTo(0, TECHO - 0.28); hueco.lineTo(2.25, 0.18); hueco.closePath();
    f.holes.push(hueco);
    const frontonMarco = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.22, bevelEnabled: false }), moldura);
    frontonMarco.position.set(0, y0 + ALTO + 0.24, FRENTE + 0.15);
    const tri = new THREE.Shape();
    tri.moveTo(-2.25, 0.18); tri.lineTo(0, TECHO - 0.28); tri.lineTo(2.25, 0.18); tri.closePath();
    const tympano = new THREE.Mesh(new THREE.ShapeGeometry(tri), muroFachada);
    tympano.position.set(0, y0 + ALTO + 0.24, FRENTE + 0.16);
    mau.add(frontonMarco, tympano);
    const c = document.createElement('canvas'); c.width = c.height = 256;
    roseton(c.getContext('2d'), 128, 128, 112);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const rosa = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), new THREE.MeshBasicMaterial({ map: tex, color: colorLuz.clone().lerp(new THREE.Color(0xffffff), 0.4) }));
    rosa.position.set(0, y0 + ALTO + 0.95, FRENTE + 0.18);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.06, 8, 40), moldura);
    aro.position.copy(rosa.position);
    mau.add(rosa, aro);
    // cruz en la punta del frontón
    const cruz = new THREE.Group();
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), moldura); v.position.y = 0.45;
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.14), moldura); h.position.y = 0.6;
    cruz.add(v, h);
    cruz.position.set(0, y0 + ALTO + 0.24 + TECHO + 0.05, FRENTE + 0.1);
    mau.add(cruz);
  }

  // Nombre grabado en el friso, entre la puerta y la cornisa
  {
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.52), new THREE.MeshStandardMaterial({
      map: letrero(nombre, { fuente: '400 150px "UnifrakturMaguntia", serif', color: '#e2e9e7', sombra: '#050606' }), transparent: true, roughness: 0.55, metalness: 0.2 }));
    placa.position.set(0, y0 + 3.78, FRENTE + 0.01);
    mau.add(placa);
    if (sub) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.22), new THREE.MeshStandardMaterial({
        map: letrero(sub, { fuente: '800 90px "Shippori Mincho B1", serif', color: '#c5cfcc', sombra: '#050606' }), transparent: true }));
      s.position.set(0, y0 + 3.43, FRENTE + 0.01);
      mau.add(s);
    }
  }

  // Urnas sobre pedestales a los lados de la escalinata
  const urna = new THREE.LatheGeometry([[0, 0], [0.22, 0.02], [0.24, 0.1], [0.14, 0.18], [0.3, 0.42], [0.26, 0.62], [0.12, 0.7], [0.16, 0.76], [0, 0.8]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
  for (const x of [-2.7, 2.7]) {
    caja(0.7, 0.9, 0.7, x, 0.45, FRENTE + 1.1, moldura);
    const u = new THREE.Mesh(urna, moldura);
    u.position.set(x, 0.9, FRENTE + 1.1);
    mau.add(u);
  }

  mau.traverse((o) => { if (o.isMesh && o.material !== ocultar && !(o.material instanceof THREE.MeshBasicMaterial)) { o.castShadow = true; o.receiveShadow = true; } });
  if (destino) { mau.userData.accion = irA(destino); mundo.tocables.push(mau); }
  escena.add(mau);

  // luz que se derrama por la puerta y las gradas
  const derrame = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaResplandor('rgba(170,235,230,0.6)'), color: colorLuz, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.4 }));
  derrame.position.set(0, 1.8, FRENTE + 0.6);
  derrame.scale.set(3, 3.6, 1);
  escena.add(derrame);

  // Velas en la escalinata
  for (const [x, y, z] of [[-1.6, ALTO_BASE, FRENTE + 0.4], [1.6, ALTO_BASE, FRENTE + 0.4], [-1.9, ALTO_BASE / 3, FRENTE + 1.3], [1.9, ALTO_BASE / 3, FRENTE + 1.3], [-0.6, ALTO_BASE * 2 / 3, FRENTE + 0.85], [0.7, ALTO_BASE / 3, FRENTE + 1.35]]) {
    const v = crearVela(mundo, { vida: azar(0.4, 1), conLuz: Math.abs(x) > 1.5 && y > 0.4, alto: 0.55 });
    v.position.set(x, y, z);
    escena.add(v);
  }

  // Lycoris alrededor (pocas, en manchones)
  const flores = [];
  for (const [cx, cz] of [[-5, 1.5], [5.4, 0.5], [-6.5, -3], [7, -4], [-3.8, 3.6], [4.4, 3.4]]) {
    for (let i = 0; i < (mundo.movil ? 5 : 10); i++) {
      const x = cx + azar(-1, 1); const z = cz + azar(-0.8, 0.8);
      if (libre(x, z)) flores.push([x, 0, z, azar(0.8, 1.3)]);
    }
  }
  escena.add(sembrarLycoris(mundo, flores));

  // Árboles secos a los lados
  {
    const corteza = new THREE.MeshStandardMaterial({ color: 0x0c080e, roughness: 1 });
    const rama = (padre, largo, radio, nivel) => {
      const geo = new THREE.CylinderGeometry(radio * 0.55, radio, largo, 6);
      geo.translate(0, largo / 2, 0);
      const t = new THREE.Mesh(geo, corteza);
      t.castShadow = true;
      padre.add(t);
      if (!nivel) return;
      for (let k = 0; k < (nivel > 2 ? 3 : 2); k++) {
        const nudo = new THREE.Group();
        nudo.position.y = largo * azar(0.7, 1);
        nudo.rotation.set(0, k * 2.4 + Math.random(), azar(0.45, 1.05), 'YXZ');
        t.add(nudo);
        rama(nudo, largo * 0.7, radio * 0.58, nivel - 1);
      }
    };
    for (const [x, z, s] of [[-7.5, -3, 1.4], [8, -5, 1.6]]) {
      const arbol = new THREE.Group();
      rama(arbol, 2.7, 0.24, 4);
      arbol.position.set(x, 0, z);
      arbol.scale.setScalar(s);
      escena.add(arbol);
    }
  }

  nieblaBaja(mundo, { ancho: 30, fondo: 12, opacidad: 0.1 });
  particulas(mundo, { cuantas: 60, caja: [14, 3, 10], centro: [0, 1.6, 0], color: 'rgba(210,255,235,1)', tam: 0.1, sube: 0.02, opacidad: 0.8 });

  // Las rejas se abren hacia adentro: en "Entrar" de par en par, en una cripta entreabiertas
  const meta = abrir ? 1.25 : 0.32;
  let apertura = 0;
  mundo.cuadros.push((t, dt) => {
    apertura = t === 0 ? meta : apertura + (meta - apertura) * Math.min(1, (dt || 0) * 0.7);
    izq.rotation.y = apertura;
    der.rotation.y = -apertura;
    const pulso = 0.88 + 0.12 * Math.sin(t * 1.3);
    luzAdentro.intensity = (3 + apertura * 4) * pulso;
    derrame.material.opacity = (0.18 + apertura * 0.3) * pulso;
  });

  return mundo.arrancar();
}
