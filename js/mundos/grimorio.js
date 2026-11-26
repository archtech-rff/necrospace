// Grimorio: un libro de magia que flota abierto sobre un círculo de invocación,
// en una biblioteca en penumbra. Sus hojas se pasan solas, las runas giran y suben
// chispas. Al tocarlo, bajas al libro de la página.
import { escenario, crearVela, particulas, materialMuro, materialRuido, columna, arcoOjival, irA, azar, THREE, texturaResplandor } from '../mundos.js';

export function crear(canvas, { capitulos = [] }) {
  const mundo = escenario(canvas, { fondo: 0x07080a, niebla: 0x0c1012, densidad: 0.03 });
  if (!mundo) return false;
  const { escena } = mundo;
  mundo.vista = { pos: new THREE.Vector3(0, 3, 8.5), mira: new THREE.Vector3(0, 2.7, 0), ancho: mundo.movil ? 6 : 11, paralaje: 1.2 };
  mundo.renderer.toneMappingExposure = 1.3;
  escena.add(new THREE.HemisphereLight(0x58707a, 0x0b0b0c, 0.7));

  // ── La biblioteca ─────────────────────────────────────────────────────────
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), materialRuido(['#24282a', '#1d2122', '#2e3334', '#141718'], [9, 9], { roughness: 0.6 }));
  piso.rotation.x = -Math.PI / 2;
  piso.receiveShadow = true;
  escena.add(piso);
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(36, 18), materialMuro([6, 3], 0x6f7b7c));
  fondo.position.set(0, 9, -9);
  escena.add(fondo);

  // Estantes llenos de libros viejos, en arcos
  const piedra = materialRuido(['#4e5859', '#434c4d', '#5c6667', '#323a3b'], [1, 3]);
  const madera = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.8 });
  const lomos = [0x2b1a17, 0x1d2a2a, 0x2a2622, 0x13201f, 0x3a2b1f, 0x1f1b26, 0x2f3a36, 0x40342a];
  const geoLibro = new THREE.BoxGeometry(1, 1, 1);
  const matLibro = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const cuantos = 900;
  const libros = new THREE.InstancedMesh(geoLibro, matLibro, cuantos);
  const m = new THREE.Object3D();
  const color = new THREE.Color();
  let n = 0;
  for (const x0 of [-8.4, -4.2, 4.2, 8.4]) {
    const arco = arcoOjival(piedra, 3.4, 6.2, 0.3, 0.6);
    arco.position.set(x0, 0, -8.4);
    escena.add(arco);
    for (let fila = 0; fila < 7; fila++) {
      const tabla = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.06, 0.6), madera);
      tabla.position.set(x0, 0.4 + fila * 0.78, -8.1);
      escena.add(tabla);
      let x = x0 - 1.6;
      while (x < x0 + 1.55 && n < cuantos) {
        const ancho = azar(0.07, 0.16);
        const alto = azar(0.45, 0.7);
        const caido = Math.random() < 0.05;
        m.position.set(x + ancho / 2, 0.43 + fila * 0.78 + alto / 2, -8.1 + azar(-0.05, 0.05));
        m.rotation.set(0, 0, caido ? 0.35 : azar(-0.03, 0.03));
        m.scale.set(ancho, alto, azar(0.38, 0.5));
        m.updateMatrix();
        libros.setMatrixAt(n, m.matrix);
        libros.setColorAt(n, color.setHex(lomos[n % lomos.length]).multiplyScalar(azar(0.7, 1.3)));
        n++;
        x += ancho + 0.006;
      }
    }
  }
  libros.count = n;
  escena.add(libros);
  for (const x of [-6.3, 6.3, -10.5, 10.5]) {
    const c = columna(piedra, 7, 0.34);
    c.position.set(x, 0, -7.6);
    escena.add(c);
  }

  // ── El círculo de invocación ──────────────────────────────────────────────
  const circulo = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const g = c.getContext('2d');
    g.translate(512, 512);
    g.strokeStyle = '#bff3ee'; g.fillStyle = '#bff3ee';
    g.shadowColor = '#7fd6d0'; g.shadowBlur = 18;
    for (const [r, w] of [[490, 6], [470, 2], [370, 4], [350, 2], [200, 3]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
    // estrella de siete puntas: una por cada zona de la ciudad
    g.lineWidth = 3; g.beginPath();
    for (let i = 0; i <= 7; i++) { const a = (i * 3 / 7) * Math.PI * 2 - Math.PI / 2; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 350, Math.sin(a) * 350); }
    g.stroke();
    // runas y nombres entre los anillos
    g.font = '400 44px "UnifrakturMaguntia", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const texto = ' MEMENTO MORI ✠ NECROPOLIS ✠ 死者の都 ✠ ';
    const letras = [...texto.repeat(2)];
    letras.forEach((l, i) => {
      const a = (i / letras.length) * Math.PI * 2;
      g.save(); g.rotate(a); g.translate(0, -420); g.fillText(l, 0, 0); g.restore();
    });
    g.font = '800 40px "Shippori Mincho B1", serif';
    ['音', '演', '装', '遊', '集', '月', '魂'].forEach((k, i) => {
      const a = (i / 7) * Math.PI * 2 - Math.PI / 2;
      g.fillText(k, Math.cos(a) * 275, Math.sin(a) * 275);
    });
    g.beginPath(); g.arc(0, 0, 60, 0, Math.PI * 2); g.lineWidth = 4; g.stroke();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const sello = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), new THREE.MeshBasicMaterial({ map: circulo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85, color: 0x9fe8e0 }));
  sello.rotation.x = -Math.PI / 2;
  sello.position.y = 0.02;
  escena.add(sello);
  const sello2 = sello.clone();
  sello2.material = sello.material.clone();
  sello2.material.opacity = 0.35;
  sello2.scale.setScalar(0.62);
  sello2.position.y = 1.05;
  escena.add(sello2);
  const luzSello = new THREE.PointLight(0x7fd6d0, 7, 9, 1.6);
  luzSello.position.set(0, 0.6, 0);
  escena.add(luzSello);

  // ── El libro ──────────────────────────────────────────────────────────────
  // Tapas de cuero negro con esquinas de plata y una lycoris grabada en relieve.
  const tapaTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 680;
    const g = c.getContext('2d');
    g.fillStyle = '#121615'; g.fillRect(0, 0, 512, 680);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.06})`; g.fillRect(Math.random() * 512, Math.random() * 680, 2, 2); }
    g.strokeStyle = '#aeb7b4'; g.lineWidth = 6; g.strokeRect(30, 30, 452, 620);
    g.lineWidth = 2; g.strokeRect(46, 46, 420, 588);
    for (const [x, y, sx, sy] of [[30, 30, 1, 1], [482, 30, -1, 1], [30, 650, 1, -1], [482, 650, -1, -1]]) {
      g.fillStyle = '#c9d0ce'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 90 * sx, y); g.quadraticCurveTo(x + 30 * sx, y + 30 * sy, x, y + 90 * sy); g.fill();
    }
    g.translate(256, 340);
    g.strokeStyle = '#c9d0ce'; g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, 130, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(0, 0, 118, 0, Math.PI * 2); g.stroke();
    // lycoris: pétalos que se enroscan y estambres largos
    g.fillStyle = '#c2253a'; g.strokeStyle = '#e04a5c';
    for (let i = 0; i < 6; i++) {
      g.save(); g.rotate((i / 6) * Math.PI * 2);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(26, -40, 6, -78); g.quadraticCurveTo(-6, -50, 0, 0); g.fill();
      g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(20, -70, 46, -104); g.stroke();
      g.restore();
    }
    g.fillStyle = '#f3cf7a'; g.beginPath(); g.arc(0, 0, 8, 0, Math.PI * 2); g.fill();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    return tex;
  })();
  const cuero = new THREE.MeshStandardMaterial({ map: tapaTex, roughness: 0.55, metalness: 0.15 });
  const canto = new THREE.MeshStandardMaterial({ color: 0x0d100f, roughness: 0.6 });
  // Papel viejo con renglones de tinta y una capitular roja.
  const hojaTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 680;
    const g = c.getContext('2d');
    g.fillStyle = '#d8d1bd'; g.fillRect(0, 0, 512, 680);
    for (let i = 0; i < 40; i++) { const r = azar(20, 120); const d = g.createRadialGradient(0, 0, 0, 0, 0, r); d.addColorStop(0, 'rgba(120,96,58,0.12)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(azar(0, 512), azar(0, 680)); g.fillStyle = d; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); }
    const orilla = g.createRadialGradient(256, 340, 200, 256, 340, 420); orilla.addColorStop(0, 'rgba(0,0,0,0)'); orilla.addColorStop(1, 'rgba(90,64,30,0.45)');
    g.fillStyle = orilla; g.fillRect(0, 0, 512, 680);
    g.fillStyle = '#8a1626'; g.font = '400 110px "UnifrakturMaguntia", serif'; g.fillText('N', 50, 160);
    g.fillStyle = 'rgba(26,22,19,0.75)';
    for (let y = 90; y < 620; y += 26) {
      let x = y < 180 ? 140 : 50;
      while (x < 460) { const w = azar(14, 60); g.fillRect(x, y, Math.min(w, 462 - x), 3); x += w + azar(6, 12); }
    }
    g.strokeStyle = 'rgba(138,22,38,0.7)'; g.lineWidth = 2; g.beginPath(); g.arc(380, 560, 40, 0, Math.PI * 2); g.stroke();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    return tex;
  })();
  const papel = new THREE.MeshStandardMaterial({ map: hojaTex, roughness: 0.9, side: THREE.DoubleSide });
  const bloque = new THREE.MeshStandardMaterial({ color: 0xcfc6ad, roughness: 1 });

  const libro = new THREE.Group();
  const W = 1.3;   // ancho de una página
  const H = 1.75;  // alto
  // cada mitad: tapa + bloque de hojas, abiertas en V ligera
  for (const lado of [-1, 1]) {
    const mitad = new THREE.Group();
    const tapa = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.06, H + 0.1), [canto, canto, cuero, canto, canto, canto]);
    tapa.position.set(lado * (W / 2 + 0.04), -0.08, 0);
    const hojas = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, H - 0.02), [bloque, bloque, papel, bloque, bloque, bloque]);
    hojas.position.set(lado * W / 2, 0.02, 0);
    mitad.add(tapa, hojas);
    mitad.rotation.z = lado * -0.1;
    libro.add(mitad);
  }
  // hojas que se pasan solas: planos curvos que giran sobre el lomo
  const geoHoja = new THREE.PlaneGeometry(W, H, 16, 1);
  geoHoja.rotateX(-Math.PI / 2);
  geoHoja.translate(W / 2, 0, 0);
  const base = geoHoja.attributes.position.array.slice();
  const vuelan = Array.from({ length: 3 }, (_, i) => {
    const hoja = new THREE.Mesh(geoHoja.clone(), papel);
    hoja.position.y = 0.09;
    hoja.userData.fase = i / 3;
    libro.add(hoja);
    return hoja;
  });
  libro.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  libro.rotation.x = 0.55;
  libro.position.set(0, 2.25, 0);
  libro.userData.accion = irA('.libro');
  escena.add(libro);
  mundo.tocables.push(libro);
  // luz que sale de entre las páginas
  const luzLibro = new THREE.PointLight(0xf4e7c0, 6, 6, 1.8);
  luzLibro.position.set(0, 2.9, 0.5);
  escena.add(luzLibro);
  const brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaResplandor('rgba(244,231,192,0.7)'), blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.45 }));
  brillo.position.set(0, 2.5, 0.2);
  brillo.scale.set(4.4, 2.6, 1);
  escena.add(brillo);

  // ── Runas que orbitan: los capítulos del foro ─────────────────────────────
  const runas = (capitulos.length ? capitulos : ['Música', 'Conciertos', 'Estilo', 'Videojuegos', 'Aquelarre']).map((nombre, i, todos) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.font = '400 84px "UnifrakturMaguntia", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#7fd6d0'; g.shadowBlur = 24; g.fillStyle = '#dff8f5'; g.fillText(nombre, 256, 64);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
    s.scale.set(1.9, 0.48, 1);
    s.userData.a = (i / todos.length) * Math.PI * 2;
    escena.add(s);
    return s;
  });

  // velas en el piso alrededor del círculo
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    const v = crearVela(mundo, { vida: azar(0.3, 1), conLuz: i % 3 === 0, alto: 0.6, radio: 0.07 });
    v.position.set(Math.cos(a) * 3.5, 0, Math.sin(a) * 3.5 - 0.3);
    escena.add(v);
  }

  particulas(mundo, { cuantas: mundo.movil ? 120 : 260, caja: [6, 5, 6], centro: [0, 2.5, 0], color: 'rgba(170,240,232,1)', tam: 0.07, sube: 0.35, opacidad: 0.85 });
  particulas(mundo, { cuantas: 160, caja: [16, 8, 10], centro: [0, 4, -3], color: 'rgba(244,231,192,1)', tam: 0.04, sube: 0.03, opacidad: 0.5 });

  // ── Animación ─────────────────────────────────────────────────────────────
  const curvar = (hoja, giro) => {
    // gira sobre el lomo y se arquea al medio de la vuelta, como papel de verdad
    const pos = hoja.geometry.attributes.position;
    const arco = Math.sin(giro) * 0.35;
    for (let i = 0; i < pos.count; i++) {
      const x0 = base[i * 3];
      const z0 = base[i * 3 + 2];
      const u = x0 / W;
      const a = giro + arco * u * u;
      pos.setXYZ(i, Math.cos(a) * x0, Math.sin(a) * x0 + 0.02 * u, z0);
    }
    pos.needsUpdate = true;
    hoja.geometry.computeVertexNormals();
  };
  mundo.cuadros.push((t) => {
    libro.position.y = 2.25 + Math.sin(t * 0.9) * 0.12;
    libro.rotation.y = Math.sin(t * 0.25) * 0.18;
    libro.rotation.z = Math.sin(t * 0.6) * 0.03;
    vuelan.forEach((hoja) => {
      const ciclo = ((t * 0.18 + hoja.userData.fase) % 1);
      const giro = ciclo < 0.6 ? 0.1 + (ciclo / 0.6) * (Math.PI - 0.2) : (ciclo < 0.8 ? Math.PI - 0.1 : 0.1);
      const v = ciclo < 0.6 ? 1 : 0;
      hoja.visible = v === 1 || t === 0;
      curvar(hoja, t === 0 ? 0.6 + hoja.userData.fase * 1.4 : giro);
    });
    sello.rotation.z = t * 0.08;
    sello2.rotation.z = -t * 0.15;
    sello2.position.y = 1.05 + Math.sin(t * 0.9) * 0.08;
    const pulso = 0.8 + 0.2 * Math.sin(t * 1.6);
    sello.material.opacity = 0.7 * pulso;
    luzSello.intensity = 6 * pulso;
    luzLibro.intensity = 5 + Math.sin(t * 2.3) * 0.8;
    runas.forEach((r, i) => {
      const a = r.userData.a + t * 0.22;
      r.position.set(Math.cos(a) * 2.9, 2.3 + Math.sin(t * 0.8 + i) * 0.35, Math.sin(a) * 1.6);
      r.material.opacity = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(a));   // más claras al frente
    });
  });

  return mundo.arrancar();
}
