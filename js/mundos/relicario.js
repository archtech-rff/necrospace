// Relicario: una sala cerrada con terciopelo, y al centro vitrinas de cristal.
// Sobre cada pedestal flota y gira una reliquia: los temas son esferas con sus
// colores, las insignias cruces de plata, las velas arden de verdad.
import { escenario, crearVela, particulas, columna, arcoOjival, materialRuido, irA, azar, THREE, texturaResplandor, materialPiedra, rayoDeLuz } from '../mundos.js';
import { texturaPluma } from '../escena.js';

export function crear(canvas, { reliquias = [], obolos = null }) {
  const mundo = escenario(canvas, { fondo: 0x050708, niebla: 0x0a1012, densidad: 0.03 });
  if (!mundo) return false;
  const { escena } = mundo;
  mundo.vista = { pos: new THREE.Vector3(0, 2.8, 9.5), mira: new THREE.Vector3(0, 3.0, -1.5), ancho: mundo.movil ? 6.5 : 11, paralaje: 1 };
  mundo.renderer.toneMappingExposure = 1.35;
  escena.add(new THREE.HemisphereLight(0x6a8a90, 0x08090a, 1.1));

  // terciopelo turquesa oscuro en los muros
  const terciopelo = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.fillStyle = '#0c2224'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '127,214,208' : '0,0,0'},${Math.random() * 0.08})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1, 4); }
    for (let x = 0; x < 256; x += 32) { const d = g.createLinearGradient(x, 0, x + 32, 0); d.addColorStop(0, 'rgba(0,0,0,0.5)'); d.addColorStop(0.5, 'rgba(127,214,208,0.06)'); d.addColorStop(1, 'rgba(0,0,0,0.5)'); g.fillStyle = d; g.fillRect(x, 0, 32, 256); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(8, 2);
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
  })();
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(34, 14), terciopelo);
  fondo.position.set(0, 7, -7);
  escena.add(fondo);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(34, 30), materialRuido(['#0f1313', '#161b1b', '#0a0d0d', '#1d2323'], [8, 8], { roughness: 0.18, metalness: 0.35 }));
  piso.rotation.x = -Math.PI / 2;
  piso.receiveShadow = true;
  escena.add(piso);
  const piedra = materialRuido(['#4e5859', '#434c4d', '#5c6667', '#323a3b'], [1, 3]);
  for (const x of [-7, -3.5, 3.5, 7]) { const c = columna(piedra, 6, 0.3); c.position.set(x, 0, -6.4); escena.add(c); }

  // ── Pedestales con reliquias ──────────────────────────────────────────────
  const marmol = materialPiedra('marmol', 1, 1.1).material;
  const plata = new THREE.MeshStandardMaterial({ color: 0xd5dbd9, metalness: 1, roughness: 0.22 });
  const vidrio = new THREE.MeshPhysicalMaterial({ color: 0xbfe8e6, transparent: true, opacity: 0.18, emissive: 0x0f2a2c, roughness: 0.05, metalness: 0, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const lista = reliquias.length ? reliquias.slice(0, 7) : [{ tipo: 'insignia' }, { tipo: 'tema', colores: ['#7FD6D0', '#ECEFED'] }, { tipo: 'vela' }];
  const n = lista.length;
  const giran = [];
  lista.forEach((r, i) => {
    const c = i - (n - 1) / 2;
    const x = c * 1.75;
    const z = -Math.abs(c) * 0.55 - 0.5;
    const ped = new THREE.Group();
    const columnaPed = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 1.1, 24), marmol);
    columnaPed.position.y = 0.55;
    const tapa = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 24), marmol);
    tapa.position.y = 1.14;
    const cojin = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.1, 24), terciopelo);
    cojin.position.y = 1.23;
    ped.add(columnaPed, tapa, cojin);
    // campana de cristal
    const campana = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.3, 32, 1, true), vidrio);
    campana.position.y = 1.88;
    const cupula = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), vidrio);
    cupula.position.y = 2.53;
    const remate = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 6), plata);
    remate.position.y = 3.12;
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), plata);
    bola.position.y = 2.92;
    ped.add(campana, cupula, remate, bola);
    // filigrana: aros de plata con cuentas, arriba y abajo de la campana
    for (const y of [1.26, 2.53]) {
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.022, 8, 48), plata);
      aro.rotation.x = Math.PI / 2; aro.position.y = y;
      ped.add(aro);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const cuenta = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), plata);
        cuenta.position.set(Math.cos(a) * 0.44, y + 0.04, Math.sin(a) * 0.44);
        ped.add(cuenta);
      }
    }

    // la reliquia
    let objeto;
    if (r.tipo === 'tema') {
      const colores = (r.colores ?? []).filter((h) => /^#[0-9a-f]{6}$/i.test(h));
      objeto = new THREE.Group();
      const esfera = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), new THREE.MeshStandardMaterial({ color: colores[2] ?? '#7FD6D0', metalness: 0.4, roughness: 0.15, flatShading: true, emissive: colores[3] ?? '#1d4a4f', emissiveIntensity: 0.35 }));
      objeto.add(esfera);
      (colores.length ? colores : ['#ECEFED']).slice(0, 3).forEach((h, k) => {
        const anillo = new THREE.Mesh(new THREE.TorusGeometry(0.3 + k * 0.05, 0.008, 6, 48), new THREE.MeshStandardMaterial({ color: h, emissive: h, emissiveIntensity: 0.6 }));
        anillo.rotation.set(azar(0, 3), azar(0, 3), 0);
        objeto.add(anillo);
      });
    } else if (r.tipo === 'vela') {
      objeto = crearVela(mundo, { vida: 0.8, color: /^#[0-9a-f]{6}$/i.test(r.color ?? '') ? new THREE.Color(r.color) : 0xe9e3d3, conLuz: i < 3, alto: 0.45, radio: 0.07 });
      objeto.position.y = -0.2;
    } else {
      // cruz patada de plata
      const forma = new THREE.Shape();
      const brazo = (a) => {
        const p = [[0.05, 0.05], [0.09, 0.26], [-0.09, 0.26], [-0.05, 0.05]].map(([u, v]) => [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)]);
        return p;
      };
      const puntos = [0, 1, 2, 3].flatMap((k) => brazo((k * Math.PI) / 2));
      forma.moveTo(...puntos[0]);
      puntos.slice(1).forEach((p) => forma.lineTo(...p));
      objeto = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), plata);
      objeto.geometry.center();
    }
    objeto.scale.multiplyScalar(r.tipo === 'vela' ? 1.3 : 1.6);
    objeto.position.y += 1.75;
    objeto.userData.fase = i;
    ped.add(objeto);
    if (r.tipo !== 'vela') giran.push(objeto);

    // foco desde el techo y su rayo visible
    if (i % 2 === 0 || n < 4 || i === n - 1) {
      const foco = new THREE.SpotLight(0xcfeef0, 90, 12, 0.36, 0.55, 1.3);
      foco.position.set(x, 7.5, z + 0.4);
      foco.target.position.set(x, 1.2, z);
      foco.castShadow = i === 0;
      escena.add(foco, foco.target);
    }
    const rayo = rayoDeLuz(0xbfe8e6, 6.5, 0.7, 0.06);
    rayo.position.set(x, 7.5, z);
    escena.add(rayo);

    const brillo = new THREE.PointLight(0xbfe8e6, 1.6, 2.4, 2);
    brillo.position.set(0, 2.3, 0.5);
    ped.add(brillo);
    ped.position.set(x, 0, z);
    ped.traverse((o) => { if (o.isMesh && o.material !== vidrio) { o.castShadow = true; o.receiveShadow = true; } });
    if (r.id) { ped.userData.accion = irA('#reliquia-' + r.id); mundo.tocables.push(ped); }
    escena.add(ped);
  });

  // ── Óbolos: monedas de plata que caen girando sobre una pila ──────────────
  const moneda = new THREE.CylinderGeometry(0.16, 0.16, 0.03, 32);
  const monedas = [];
  for (let k = 0; k < 14; k++) {
    const m = new THREE.Mesh(moneda, plata);
    m.position.set(azar(-0.12, 0.12) + (mundo.movil ? 0 : 4.8), 0.02 + k * 0.032, 2 + azar(-0.12, 0.12));
    m.castShadow = true;
    escena.add(m);
  }
  for (let k = 0; k < 4; k++) {
    const m = new THREE.Mesh(moneda, plata);
    m.userData = { f: k * 1.6 };
    escena.add(m);
    monedas.push(m);
  }
  const luzPila = new THREE.PointLight(0xcfeef0, 2.5, 4, 2);
  luzPila.position.set(mundo.movil ? 0 : 4.8, 1.6, 2.4);
  escena.add(luzPila);
  void obolos;

  // destellos que brillan en el aire
  const destellos = particulas(mundo, { cuantas: mundo.movil ? 90 : 200, caja: [14, 5, 6], centro: [0, 2.5, -1], color: 'rgba(220,250,248,1)', tam: 0.09, sube: 0.08, opacidad: 0.9 });


  // ── Cortinas de terciopelo entre arcos góticos ────────────────────────────
  {
    const pliegues = new THREE.PlaneGeometry(3.2, 6.5, 48, 1);
    const pos = pliegues.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 9) * 0.09 + Math.sin(pos.getX(i) * 3.1) * 0.05);
    pliegues.computeVertexNormals();
    const tela = new THREE.MeshStandardMaterial({ color: 0x0b2224, roughness: 0.75, metalness: 0.05, side: THREE.DoubleSide });
    for (const x of [-8.6, -5.2, 5.2, 8.6]) {
      const c = new THREE.Mesh(pliegues, tela);
      c.position.set(x, 3.6, -6.6);
      c.receiveShadow = true;
      escena.add(c);
      const arco = arcoOjival(piedra, 3.2, 6.8, 0.25, 0.4);
      arco.position.set(x, 0, -6.75);
      escena.add(arco);
    }
  }

  // ── La custodia: un sol de plata con calavera y cruz, girando al fondo ────
  const custodia = new THREE.Group();
  {
    const rayos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.035, 1, 6), plata, 72);
    const m = new THREE.Object3D();
    for (let k = 0; k < 72; k++) {
      const a = (k / 72) * Math.PI * 2;
      const largo = k % 2 ? 2.3 : k % 4 === 0 ? 3.1 : 1.6;
      m.position.set(Math.cos(a) * (1.25 + largo / 2), Math.sin(a) * (1.25 + largo / 2), 0);
      m.rotation.set(0, 0, a - Math.PI / 2);
      m.scale.set(1, largo, 1);
      m.updateMatrix();
      rayos.setMatrixAt(k, m.matrix);
    }
    custodia.add(rayos);
    for (const [r, g] of [[1.18, 0.07], [1.0, 0.03]]) custodia.add(new THREE.Mesh(new THREE.TorusGeometry(r, g, 12, 96), plata));
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const cuenta = new THREE.Mesh(new THREE.SphereGeometry(k % 2 ? 0.05 : 0.08, 12, 8), plata);
      cuenta.position.set(Math.cos(a) * 1.09, Math.sin(a) * 1.09, 0.05);
      custodia.add(cuenta);
    }
    // al centro, el sello de la calavera dibujado en fotocopia
    const disco = new THREE.Mesh(new THREE.CircleGeometry(0.98, 64), new THREE.MeshBasicMaterial({ color: 0x050708 }));
    custodia.add(disco);
    // el SVG no trae tamaño propio: se dibuja en un lienzo de 512 px y de ahí sale la textura
    const img = new Image();
    img.onload = () => {
      const lienzo = document.createElement('canvas');
      lienzo.width = lienzo.height = 512;
      lienzo.getContext('2d').drawImage(img, 0, 0, 512, 512);
      const tex = new THREE.CanvasTexture(lienzo);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sello = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
      sello.position.z = 0.02;
      custodia.add(sello);
      mundo.redibujar();
    };
    img.src = 'assets/adornos/sello.svg';
    // cruz larga que atraviesa el sol
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.4, 0.08), plata); v.position.z = -0.08;
    const h = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.08), plata); h.position.set(0, 1.0, -0.08);
    custodia.add(v, h);
    custodia.position.set(0, 5.3, -6.2);
    custodia.scale.setScalar(mundo.movil ? 0.7 : 0.9);
    escena.add(custodia);
    const resplandor = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaResplandor('rgba(127,214,208,0.55)'), blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6 }));
    resplandor.position.set(0, 5.3, -6.4);
    resplandor.scale.setScalar(9);
    escena.add(resplandor);
    custodia.userData.resplandor = resplandor;
    const luzCustodia = new THREE.PointLight(0x9fe0dc, 10, 9, 1.6);
    luzCustodia.position.set(0, 4.6, -4.8);
    escena.add(luzCustodia);
  }

  // ── Cadenas que cuelgan del techo con cruces de plata ─────────────────────
  const colgantes = [];
  {
    const eslabon = new THREE.TorusGeometry(0.05, 0.012, 6, 12);
    for (const [x, z, largo] of [[-6.4, -3, 3.4], [-3.4, -4.5, 2.4], [3.6, -4.2, 2.8], [6.6, -2.6, 3.8], [-1.6, -5.2, 1.6], [1.8, -5.6, 1.9]]) {
      const g = new THREE.Group();
      const n = Math.round(largo / 0.085);
      for (let k = 0; k < n; k++) {
        const e = new THREE.Mesh(eslabon, plata);
        e.position.y = -k * 0.085;
        e.rotation.y = k % 2 ? Math.PI / 2 : 0;
        g.add(e);
      }
      const cruz = new THREE.Group();
      const cv = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.04), plata); cv.position.y = -0.25;
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.04), plata); ch.position.y = -0.15;
      cruz.add(cv, ch);
      cruz.position.y = -n * 0.085;
      g.add(cruz);
      g.position.set(x, 8, z);
      g.userData = { f: Math.random() * 6, v: azar(0.6, 1.1) };
      escena.add(g);
      colgantes.push(g);
    }
  }

  // ── Candelabros con velas negras a los lados ──────────────────────────────
  for (const x of [-4.6, 4.6]) {
    const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.3, 1.6, 12), plata);
    pie.position.set(x, 0.8, 0.6);
    escena.add(pie);
    for (const [dx, dy] of [[0, 0], [-0.32, -0.18], [0.32, -0.18], [-0.6, -0.36], [0.6, -0.36]]) {
      const brazo = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, Math.abs(dx) + 0.01, 6), plata);
      brazo.rotation.z = Math.PI / 2; brazo.position.set(x + dx / 2, 1.6 + dy, 0.6);
      const vela = crearVela(mundo, { vida: azar(0.5, 1), color: 0x15191a, conLuz: dx === 0, alto: 0.5, radio: 0.05 });
      vela.position.set(x + dx, 1.6 + dy, 0.6);
      escena.add(brazo, vela);
    }
  }

  // ── Plumas negras que caen despacio ───────────────────────────────────────
  const P = mundo.movil ? 30 : 70;
  const plumas = Array.from({ length: P }, () => ({ x: azar(-9, 9), y: azar(0, 8), z: azar(-5, 3), v: azar(0.15, 0.35), f: azar(0, 6) }));
  const geoPlumas = new THREE.BufferGeometry();
  geoPlumas.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(P * 3), 3));
  escena.add(new THREE.Points(geoPlumas, new THREE.PointsMaterial({ map: texturaPluma(), size: 0.38, transparent: true, alphaTest: 0.2, depthWrite: false })));

  mundo.cuadros.push((t, dt) => {
    custodia.rotation.z = -t * 0.06;
    custodia.userData.resplandor.material.opacity = 0.45 + 0.2 * Math.sin(t * 1.1);
    for (const g of colgantes) { g.rotation.z = Math.sin(t * g.userData.v + g.userData.f) * 0.04; g.rotation.x = Math.cos(t * g.userData.v * 0.8 + g.userData.f) * 0.025; }
    const pos = geoPlumas.attributes.position;
    plumas.forEach((p, i) => {
      if (t > 0) { p.y -= p.v * (dt || 0); if (p.y < 0) p.y = 8; }
      pos.setXYZ(i, p.x + Math.sin(t * 0.7 + p.f) * 0.5, p.y, p.z + Math.cos(t * 0.5 + p.f) * 0.3);
    });
    pos.needsUpdate = true;
  });

  mundo.cuadros.push((t) => {
    for (const o of giran) {
      o.rotation.y = t * 0.8 + o.userData.fase + 0.5;
      o.position.y = 1.85 + Math.sin(t * 1.4 + o.userData.fase) * 0.06;
    }
    monedas.forEach((m) => {
      const ciclo = ((t * 0.35 + m.userData.f / 6.4) % 1);
      m.position.set((mundo.movil ? 0 : 4.8) + Math.sin(m.userData.f) * 0.1, 3.4 - ciclo * 2.9, 2);
      m.rotation.set(t * 4 + m.userData.f, 0, t * 2);
      m.visible = t === 0 ? false : true;
    });
    destellos.material.opacity = 0.6 + 0.3 * Math.sin(t * 2.1);
  });

  return mundo.arrancar();
}
