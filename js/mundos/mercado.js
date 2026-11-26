// Mercado: un callejón empedrado de noche, con puestos de madera bajo toldos
// a rayas, faroles que se mecen, guirnaldas de luces y ropa colgada.
// Cada puesto lleva el nombre de una tienda de verdad; al tocarlo, entras.
import { escenario, crearVela, sembrarLycoris, particulas, nieblaBaja, cielo, materialMuro, materialRuido, letrero, navegar, azar, THREE, texturaResplandor, materialEmpedrado } from '../mundos.js';

export function crear(canvas, { tiendas = [] }) {
  const mundo = escenario(canvas, { fondo: 0x080a0b, niebla: 0x13191a, densidad: 0.035 });
  if (!mundo) return false;
  const { escena } = mundo;
  mundo.vista = { pos: new THREE.Vector3(0.6, 2.6, 6.5), mira: new THREE.Vector3(0, 1.9, -5), ancho: mundo.movil ? 5.2 : 7.4, paralaje: 1 };
  mundo.renderer.toneMappingExposure = 1.3;
  escena.add(new THREE.HemisphereLight(0x6a8288, 0x0a0a0b, 1.1));
  const luna = new THREE.DirectionalLight(0xb9d6de, 1.4);
  luna.position.set(6, 16, -10);
  escena.add(luna);
  cielo(mundo, { luna: [6, 16, -40], tamLuna: 3.4 });

  // ── Calle y edificios ─────────────────────────────────────────────────────
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(10, 60), materialRuido(['#2a2f30', '#323839', '#1e2324', '#3a4142'], [3, 18], { roughness: 0.4 }));
  piso.rotation.x = -Math.PI / 2;
  piso.position.z = -20;
  piso.receiveShadow = true;
  escena.add(piso);
  // empedrado al centro, mojado por la lluvia
  const camino = new THREE.Mesh(new THREE.PlaneGeometry(40, 3), materialEmpedrado());
  camino.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  camino.position.set(0, 0.02, -14);
  escena.add(camino);
  const muroIzq = materialMuro([6, 3], 0x6a7576);
  for (const lado of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const alto = azar(9, 14);
      const casa = new THREE.Mesh(new THREE.BoxGeometry(4, alto, 7), muroIzq);
      casa.position.set(lado * 6.6, alto / 2, -k * 7.5 - 1);
      casa.receiveShadow = true;
      escena.add(casa);
      // ventanas con luz cálida aquí y allá
      for (let v = 0; v < 6; v++) {
        if (Math.random() < 0.55) continue;
        const y = 3.4 + Math.floor(v / 2) * 2.2;
        if (y > alto - 1) continue;
        const ventana = new THREE.Group();
        const vidrio = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1), new THREE.MeshBasicMaterial({ color: Math.random() < 0.75 ? 0xd9a95e : 0x5fa8a4 }));
        vidrio.material.color.multiplyScalar(azar(0.45, 0.9));
        const marco = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.16, 0.08), new THREE.MeshStandardMaterial({ color: 0x15191a }));
        marco.position.z = -0.05;
        const cruz = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1, 0.03), marco.material);
        const travesano = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.03), marco.material);
        cruz.position.z = travesano.position.z = 0.01;
        ventana.add(marco, vidrio, cruz, travesano);
        ventana.position.set(lado * 4.58, y, -k * 7.5 - 1 + ((v % 2) * 3 - 1.5));
        ventana.rotation.y = -lado * Math.PI / 2;
        escena.add(ventana);
      }
    }
  }

  // ── Puestos ───────────────────────────────────────────────────────────────
  const toldoTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#0c0e0f' : '#e6e9e7'; g.fillRect(i * 64, 0, 64, 230); }
    // orilla con picos
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(i * 32, 256); g.lineTo(i * 32 + 16, 214); g.lineTo(i * 32 + 32, 256); g.fill(); }
    g.fillRect(0, 230, 512, 30);
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#e6e9e7' : '#0c0e0f'; g.beginPath(); g.moveTo(i * 32, 229); g.lineTo(i * 32 + 16, 250); g.lineTo(i * 32 + 32, 229); g.fill(); }
    const sombra = g.createLinearGradient(0, 0, 0, 256); sombra.addColorStop(0, 'rgba(0,0,0,0.35)'); sombra.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = sombra; g.fillRect(0, 0, 512, 256);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const matToldo = new THREE.MeshStandardMaterial({ map: toldoTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
  const faldonTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 80;
    const g = c.getContext('2d');
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? '#0c0e0f' : '#e6e9e7';
      g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 32, 0); g.lineTo(i * 32 + 32, 46); g.quadraticCurveTo(i * 32 + 16, 80, i * 32, 46); g.closePath(); g.fill();
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const matFaldon = new THREE.MeshStandardMaterial({ map: faldonTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
  const madera = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d'); g.fillStyle = '#2a211b'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '120,96,70'},${Math.random() * 0.25})`; g.fillRect(0, y, 256, 1 + Math.random() * 2); }
    for (let y = 0; y < 256; y += 42) { g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, y, 256, 3); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  })();
  const hierro = new THREE.MeshStandardMaterial({ color: 0x15191a, metalness: 0.7, roughness: 0.45 });
  const tela = [0x0b0c0d, 0x1d2a2a, 0xdfe3e1, 0x2b1d22, 0x101818];
  const nombres = tiendas.length ? tiendas : [{ nombre: 'Se renta' }, { nombre: 'Puesto vacío' }];
  // Cada puesto se arma mirando hacia +z (su frente) y luego se gira hacia la calle.
  const lugares = [[-2.9, -1.4, 1], [2.9, -3.8, -1], [-2.9, -7.2, 1], [2.9, -9.8, -1], [-2.9, -13.2, 1], [2.9, -16.2, -1]];
  const faroles = [];
  const mercancia = [0x0b0c0d, 0x1d2a2a, 0xdfe3e1, 0x2b1d22, 0x101818, 0x3a4142];
  lugares.forEach(([x, z, lado], i) => {
    const datos = nombres[i % nombres.length];
    const p = new THREE.Group();
    const caja = (w, h, d, px, py, pz, mat) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(px, py, pz); p.add(b); return b; };
    // mostrador, pared del fondo con repisas, postes
    caja(2.4, 0.95, 0.8, 0, 0.475, 0.45, madera);
    caja(2.5, 0.06, 0.9, 0, 0.98, 0.45, madera);                 // cubierta
    caja(2.4, 2.5, 0.08, 0, 1.25, -0.55, madera);
    for (const y of [1.45, 1.95]) caja(2.3, 0.05, 0.36, 0, y, -0.34, madera);
    for (const px of [-1.18, 1.18]) for (const pz of [-0.5, 0.82]) {
      const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.55, 6), hierro);
      poste.position.set(px, 1.27, pz);
      p.add(poste);
    }
    // toldo inclinado: alto atrás, bajo al frente, y faldón con picos
    const toldo = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.75), matToldo);
    toldo.rotation.x = -Math.PI / 2 + 0.3;
    toldo.position.set(0, 2.42, 0.18);
    const faldon = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.42), matFaldon);
    faldon.position.set(0, 1.97, 1.02);
    p.add(toldo, faldon);
    // mercancía: discos de pie, frascos, velas negras y cajitas en las repisas
    for (let k = 0; k < 5; k++) {
      const disco = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.012, 28), new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.25, metalness: 0.3 }));
      disco.rotation.set(Math.PI / 2, 0, azar(-0.2, 0.2));
      disco.position.set(-0.9 + k * 0.07, 1.17, 0.35);
      const etiqueta = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), new THREE.MeshStandardMaterial({ color: k % 2 ? 0xdfe3e1 : 0x7fd6d0 }));
      etiqueta.position.set(-0.9 + k * 0.07, 1.17, 0.358);
      etiqueta.rotation.z = disco.rotation.z;
      p.add(disco, etiqueta);
    }
    for (let k = 0; k < 4; k++) {
      const frasco = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.22, 12), new THREE.MeshStandardMaterial({ color: k % 2 ? 0x7fd6d0 : 0xdfe3e1, transparent: true, opacity: 0.6, roughness: 0.1 }));
      frasco.position.set(0.2 + k * 0.2, 1.12, 0.55 + azar(-0.1, 0.1));
      p.add(frasco);
    }
    for (const y of [1.45, 1.95]) {
      let px = -1.05;
      while (px < 1.05) {
        const w = azar(0.08, 0.2);
        const h = azar(0.14, 0.34);
        const cosa = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.22), new THREE.MeshStandardMaterial({ color: mercancia[Math.floor(Math.random() * mercancia.length)], roughness: 0.7 }));
        cosa.position.set(px + w / 2, y + 0.025 + h / 2, -0.34);
        p.add(cosa);
        px += w + azar(0.02, 0.08);
      }
    }
    // ropa colgada a los lados: vestidos y capas negras que se mecen
    for (const px of [-1.05, 1.05]) {
      const prenda = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.15, 2, 8), new THREE.MeshStandardMaterial({ color: mercancia[(i + (px > 0 ? 1 : 0)) % 3], side: THREE.DoubleSide, roughness: 0.9 }));
      prenda.geometry.translate(0, -0.575, 0);
      prenda.position.set(px, 2.18, 0.82);
      p.add(prenda);
      faroles.push({ prenda, f: Math.random() * 6 });
    }
    // brazo de hierro con letrero de bandera y farol
    const brazo = caja(0.04, 0.04, 1.0, lado > 0 ? 1.2 : -1.2, 2.7, 1.1, hierro);
    void brazo;
    const letreroTabla = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.42),
      new THREE.MeshStandardMaterial({ map: letrero(datos.nombre, { fuente: '400 130px "UnifrakturMaguntia", serif', fondo: '#120f0d', color: '#ECEFED', ancho: 1024, alto: 288 }), roughness: 0.8, side: THREE.DoubleSide }));
    letreroTabla.position.set(lado > 0 ? 1.2 : -1.2, 2.38, 1.35);
    p.add(letreroTabla);
    const marcoLetrero = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.48, 0.03), hierro);
    marcoLetrero.position.copy(letreroTabla.position);
    p.add(marcoLetrero);
    const farol = new THREE.Group();
    const vidrioFarol = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.28, 6, 1, true), new THREE.MeshStandardMaterial({ color: 0xf4e7c0, emissive: 0xf4d9a0, emissiveIntensity: 1.5, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    vidrioFarol.position.y = -0.3;
    const tapa = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.13, 6), hierro);
    tapa.position.y = -0.1;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: mundo.halo ??= texturaResplandor('rgba(244,220,170,0.6)'), blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
    halo.position.y = -0.3; halo.scale.setScalar(1.3);
    farol.add(vidrioFarol, tapa, halo);
    if (i < 4) {
      const luz = new THREE.PointLight(0xf4d9a0, 6, 8, 1.5);
      luz.position.y = -0.35;
      if (i < 2) { luz.castShadow = true; luz.shadow.mapSize.set(512, 512); }
      farol.add(luz);
    }
    farol.position.set(lado > 0 ? -1.2 : 1.2, 2.62, 1.0);
    p.add(farol);
    faroles.push({ farol, f: i * 1.3 });

    p.position.set(x, 0, z);
    p.rotation.y = lado * Math.PI / 2;             // el frente mira a la calle
    p.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    escena.add(p);
    // el letrero de bandera queda de cara a quien camina por la calle
    p.updateMatrixWorld(true);
    const dondeLetrero = new THREE.Vector3();
    letreroTabla.getWorldPosition(dondeLetrero);
    letreroTabla.lookAt(dondeLetrero.x, dondeLetrero.y, dondeLetrero.z + 10);
    marcoLetrero.lookAt(dondeLetrero.x, dondeLetrero.y, dondeLetrero.z + 10);
    marcoLetrero.translateZ(-0.02);
    if (datos.slug) {
      p.userData.accion = navegar('tienda.php?t=' + encodeURIComponent(datos.slug));
      mundo.tocables.push(p);
    }
  });

  // Guirnaldas de focos que cruzan el callejón
  const focos = [];
  for (let k = 0; k < 5; k++) {
    const z = -2 - k * 4;
    for (let j = 0; j <= 14; j++) {
      const u = j / 14;
      focos.push(-4.6 + u * 9.2, 5.6 - Math.sin(u * Math.PI) * 1.1, z + Math.sin(u * 9 + k) * 0.08);
    }
  }
  const geoFocos = new THREE.BufferGeometry();
  geoFocos.setAttribute('position', new THREE.Float32BufferAttribute(focos, 3));
  const matFocos = new THREE.PointsMaterial({ size: 0.26, map: texturaResplandor('rgba(250,232,190,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  escena.add(new THREE.Points(geoFocos, matFocos));

  // macetas con lycoris en las puertas
  const flores = [];
  for (let i = 0; i < (mundo.movil ? 18 : 40); i++) flores.push([azar(-4.4, -3.9) * (i % 2 ? 1 : -1), 0, azar(-20, 2), azar(0.6, 1)]);
  escena.add(sembrarLycoris(mundo, flores));
  for (let i = 0; i < 6; i++) {
    const v = crearVela(mundo, { vida: azar(0.3, 1), conLuz: false, alto: 0.45 });
    v.position.set((i % 2 ? 1 : -1) * azar(1.6, 2), 1.05, -1.2 - i * 2.6);
    escena.add(v);
  }

  nieblaBaja(mundo, { ancho: 10, fondo: 22, opacidad: 0.13 });
  particulas(mundo, { cuantas: 120, caja: [8, 6, 20], centro: [0, 3, -8], color: 'rgba(244,231,192,1)', tam: 0.05, sube: -0.25, opacidad: 0.4 });   // llovizna fina

  mundo.cuadros.push((t) => {
    for (const { farol, prenda, f } of faroles) {
      if (farol) farol.rotation.z = Math.sin(t * 1.3 + f) * 0.08;
      if (prenda) prenda.rotation.z = Math.sin(t * 1.1 + f) * 0.07;
    }
    matFocos.opacity = 0.85 + 0.15 * Math.sin(t * 3);
  });

  return mundo.arrancar();
}
