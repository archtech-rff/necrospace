// Eventos: el planeta Tierra. Los continentes vienen de Natural Earth (dominio
// público), dibujados como fotocopia: costas de plata y puntos de semitono.
// Cada ciudad con conciertos tiene un pilar de luz, y desde Japón sale un arco
// hacia ella: "la banda viaja de allá a tu ciudad".
//   crear(canvas, { eventos: [{ id, banda, ciudad, pais, lat, lon, fecha }], foco: id })
import { escenario, quieto, azar, THREE, texturaResplandor } from '../mundos.js';

const R = 2;
const JAPON = { lat: 35.68, lon: 139.65 };

// lat/lon → punto sobre la esfera (igual que el UV de SphereGeometry)
function punto(lat, lon, radio = R) {
  const fi = ((lon + 180) / 360) * Math.PI * 2;
  const te = ((90 - lat) / 180) * Math.PI;
  return new THREE.Vector3(-radio * Math.cos(fi) * Math.sin(te), radio * Math.cos(te), radio * Math.sin(fi) * Math.sin(te));
}

export function crear(canvas, { eventos = [], foco = null }) {
  const mundo = escenario(canvas, { fondo: 0x03040a, densidad: 0, sombras: false });
  if (!mundo) return false;
  const { escena, camara, movil } = mundo;
  mundo.vista = movil
    ? { pos: new THREE.Vector3(0, 0, 8.6), mira: new THREE.Vector3(0, 0.25, 0), ancho: 5.6, paralaje: 0.2 }
    : { pos: new THREE.Vector3(0, 0, 8.2), mira: new THREE.Vector3(-1.5, 0, 0), ancho: 9.5, paralaje: 0.25 };
  mundo.renderer.toneMappingExposure = 1.1;

  // ── Fondo: estrellas y una nebulosa muy tenue ──
  {
    const pos = [];
    for (let i = 0; i < 2500; i++) {
      const v = new THREE.Vector3(azar(-1, 1), azar(-1, 1), azar(-1, 1)).normalize().multiplyScalar(azar(40, 80));
      if (v.z > 10) v.z *= -1;
      pos.push(v.x, v.y, v.z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    escena.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.16, map: texturaResplandor('rgba(225,232,255,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 })));
    for (const [x, y, z, s, c] of [[-14, 6, -40, 40, 'rgba(110,80,220,0.5)'], [18, -8, -45, 46, 'rgba(60,150,170,0.4)']]) {
      const n = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaResplandor(c), blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35 }));
      n.position.set(x, y, z); n.scale.setScalar(s); escena.add(n);
    }
  }

  escena.add(new THREE.AmbientLight(0x8890b0, 0.9));
  const sol = new THREE.DirectionalLight(0xdfe6ff, 1.6);
  sol.position.set(-6, 3, 7);
  escena.add(sol);

  const planeta = new THREE.Group();
  planeta.position.set(movil ? 0 : 1.2, movil ? -0.35 : 0, 0);
  escena.add(planeta);
  const giro = new THREE.Group();      // lo que gira con el arrastre
  planeta.add(giro);

  // ── El globo ──
  const cargador = new THREE.TextureLoader();
  const tex = cargador.load(`assets/tierra/tierra-${movil ? '2k' : '4k'}.jpg`, () => mundo.redibujar());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const globo = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 96), new THREE.MeshStandardMaterial({
    map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.85, metalness: 0.1,
  }));
  giro.add(globo);

  // atmósfera: un borde de luz fría y violeta
  const atmosfera = new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 96, 64), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.2); vec3 c = mix(vec3(0.45,0.85,0.95), vec3(0.6,0.45,1.0), f); gl_FragColor = vec4(c, f * 0.9); }',
  }));
  planeta.add(atmosfera);
  const borde = new THREE.Mesh(new THREE.SphereGeometry(R * 1.005, 96, 64), new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - dot(vN, vV), 3.0); gl_FragColor = vec4(vec3(0.55,0.8,1.0) * f, f); }',
  }));
  planeta.add(borde);

  // anillo de órbita con kanji, como de carta astral
  {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 64;
    const g = c.getContext('2d');
    g.font = '800 40px "Shippori Mincho B1", serif'; g.fillStyle = '#dfe6ff'; g.textBaseline = 'middle';
    const t = '公演 · 東京 · 世界 · 旅 · 夜 · 音 · 魂 · 歌 · ';
    g.fillText(t + t + t, 0, 34);
    const tx = new THREE.CanvasTexture(c); tx.wrapS = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace;
    const anillo = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.32, R * 1.32, 0.09, 160, 1, true),
      new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.45, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    anillo.rotation.set(0.42, 0, 0.18);
    planeta.add(anillo);
    mundo.cuadros.push((tt) => { anillo.rotation.y = tt * 0.05; });
  }

  // ── Ciudades con eventos (agrupadas) ──
  const ciudades = new Map();
  for (const ev of eventos) {
    const clave = ev.ciudad + '|' + ev.pais;
    if (!ciudades.has(clave)) ciudades.set(clave, { ciudad: ev.ciudad, pais: ev.pais, lat: ev.lat, lon: ev.lon, eventos: [] });
    ciudades.get(clave).eventos.push(ev);
  }
  const marcas = [];
  const rotulo = (texto, sub) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(4,6,12,0.82)'; g.fillRect(8, 20, 496, 120);
    g.strokeStyle = 'rgba(200,215,240,0.9)'; g.lineWidth = 3; g.strokeRect(8, 20, 496, 120);
    g.textAlign = 'center';
    g.font = '400 50px "UnifrakturMaguntia", serif'; g.fillStyle = '#f0f4ff';
    let f = 50; while (g.measureText(texto).width > 470 && f > 20) { f -= 4; g.font = `400 ${f}px "UnifrakturMaguntia", serif`; }
    g.fillText(texto, 256, 76);
    g.font = '400 34px "IM Fell English", serif'; g.fillStyle = '#9ff3ee';
    g.fillText(sub, 256, 124);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    s.scale.set(0.95, 0.3, 1).multiplyScalar(movil ? 1.35 : 1);
    return s;
  };
  for (const c of ciudades.values()) {
    const enfocada = foco && c.eventos.some((e) => e.id === foco);
    const base = punto(c.lat, c.lon);
    const normal = base.clone().normalize();
    const grupo = new THREE.Group();
    grupo.position.copy(base);
    grupo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    const alto = 0.35 + Math.min(c.eventos.length, 5) * 0.08 + (enfocada ? 0.25 : 0);
    const pilar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.02, alto, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: enfocada ? 0xfff1f4 : 0x9ff3ee, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    pilar.position.y = alto / 2;
    grupo.add(pilar);
    const luz = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaResplandor(enfocada ? 'rgba(255,90,110,1)' : 'rgba(160,245,238,1)'), blending: THREE.AdditiveBlending, depthWrite: false }));
    luz.scale.setScalar(enfocada ? 0.38 : 0.26);
    luz.position.y = alto;
    grupo.add(luz);
    const onda = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.06, 40), new THREE.MeshBasicMaterial({ color: enfocada ? 0xff6b7d : 0x9ff3ee, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    onda.rotation.x = -Math.PI / 2;
    onda.position.y = 0.005;
    grupo.add(onda);
    const etiqueta = rotulo(c.ciudad, c.eventos.length === 1 ? c.eventos[0].banda : `${c.eventos.length} eventos`);
    etiqueta.position.y = alto + 0.24;
    grupo.add(etiqueta);
    // tocar: ir a la lista de esa ciudad (o al evento si solo hay uno)
    const destino = c.eventos.length === 1 ? `evento.php?id=${c.eventos[0].id}` : `eventos.php?pais=${encodeURIComponent(c.pais)}`;
    const tocable = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
    tocable.position.y = alto * 0.6;
    grupo.add(tocable);
    grupo.userData.accion = () => { if (!enfocada) location.href = destino; };
    mundo.tocables.push(grupo);
    giro.add(grupo);
    marcas.push({ grupo, onda, luz, etiqueta, fase: azar(0, 6.28), normal, enfocada, lat: c.lat, lon: c.lon });
  }

  // ── Arcos desde Japón ──
  const origen = punto(JAPON.lat, JAPON.lon);
  const arcos = [];
  {
    const tokio = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaResplandor('rgba(255,90,110,1)'), blending: THREE.AdditiveBlending, depthWrite: false }));
    tokio.position.copy(punto(JAPON.lat, JAPON.lon, R * 1.01));
    tokio.scale.setScalar(0.3);
    giro.add(tokio);
    const etiquetaJ = rotulo('Japón', 'de aquí salen');
    etiquetaJ.position.copy(punto(JAPON.lat, JAPON.lon, R * 1.18));
    giro.add(etiquetaJ);
  }
  for (const m of marcas) {
    if (Math.abs(m.lat - JAPON.lat) < 3 && Math.abs(m.lon - JAPON.lon) < 6) continue;
    const fin = punto(m.lat, m.lon);
    const n = 90;
    const pts = [];
    const distancia = origen.angleTo(fin);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      // interpolación sobre la esfera (slerp) y altura en forma de arco
      const v = new THREE.Vector3().copy(origen).normalize().lerp(fin.clone().normalize(), t).normalize();
      const sube = 1 + Math.sin(t * Math.PI) * (0.12 + distancia * 0.16);
      pts.push(v.multiplyScalar(R * sube));
    }
    const curva = new THREE.CatmullRomCurve3(pts);
    const linea = new THREE.Mesh(new THREE.TubeGeometry(curva, 120, 0.006, 6, false),
      new THREE.MeshBasicMaterial({ color: m.enfocada ? 0xff8a9a : 0xb9a8ff, transparent: true, opacity: m.enfocada ? 0.85 : 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
    giro.add(linea);
    // un cometa que viaja por el arco
    const cometa = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaResplandor('rgba(235,250,255,1)'), blending: THREE.AdditiveBlending, depthWrite: false }));
    cometa.scale.setScalar(0.12);
    giro.add(cometa);
    arcos.push({ curva, cometa, fase: Math.random(), vel: azar(0.08, 0.14) });
  }

  // ── Orientación inicial: el evento enfocado (o América Latina) de frente ──
  const objetivoGiro = new THREE.Euler();
  const mirar = (lat, lon) => {
    // el punto (lat, lon) mira a +z cuando lon = -90; giramos en y y luego inclinamos
    objetivoGiro.set(THREE.MathUtils.degToRad(lat) * 0.85, THREE.MathUtils.degToRad(-90 - lon), 0, 'XYZ');
  };
  const enfocada = marcas.find((m) => m.enfocada);
  if (enfocada) mirar(enfocada.lat, enfocada.lon); else mirar(5, -80);
  giro.rotation.copy(objetivoGiro);

  // ── Arrastrar para girar (y un giro lento cuando nadie toca) ──
  let arrastrando = false;
  let ultimo = null;
  let quieta = 0;
  let movido = 0;
  canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('pointerdown', (e) => { arrastrando = true; movido = 0; ultimo = [e.clientX, e.clientY]; canvas.setPointerCapture?.(e.pointerId); });
  addEventListener('pointerup', () => { arrastrando = false; });
  canvas.addEventListener('pointermove', (e) => {
    if (!arrastrando) return;
    const dx = e.clientX - ultimo[0], dy = e.clientY - ultimo[1];
    ultimo = [e.clientX, e.clientY];
    movido += Math.abs(dx) + Math.abs(dy);
    objetivoGiro.y += dx * 0.006;
    objetivoGiro.x = THREE.MathUtils.clamp(objetivoGiro.x + dy * 0.004, -1.1, 1.1);
    quieta = 0;
    if (quieto) { giro.rotation.copy(objetivoGiro); mundo.redibujar(); }
  });
  // si arrastró, que el clic no cuente como "tocar un punto"
  canvas.addEventListener('click', (e) => { if (movido > 6) e.stopImmediatePropagation(); }, true);

  const cam = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  mundo.cuadros.push((t, dt) => {
    quieta += dt;
    if (!arrastrando && quieta > 3 && !enfocada) objetivoGiro.y += dt * 0.04;
    giro.rotation.x += (objetivoGiro.x - giro.rotation.x) * Math.min(1, dt * 4);
    giro.rotation.y += (objetivoGiro.y - giro.rotation.y) * Math.min(1, dt * 4);
    camara.getWorldPosition(cam);
    for (const m of marcas) {
      const k = (t * 0.6 + m.fase) % 1;
      m.onda.scale.setScalar(1 + k * 4);
      m.onda.material.opacity = (1 - k) * 0.8;
      m.luz.material.opacity = 0.75 + Math.sin(t * 3 + m.fase) * 0.25;
      // la etiqueta solo se ve si su ciudad está de frente
      m.grupo.getWorldPosition(tmp);
      const frente = tmp.clone().sub(planeta.position).normalize().dot(cam.clone().sub(tmp).normalize());
      const sobre = mundo.sobre === m.grupo;
      m.etiqueta.material.opacity = THREE.MathUtils.clamp((frente - 0.15) * 3, 0, 1) * (sobre || m.enfocada ? 1 : 0.85);
      m.etiqueta.scale.set(sobre ? 1.15 : 0.95, sobre ? 0.36 : 0.3, 1).multiplyScalar(movil ? 1.35 : 1);
    }
    for (const a of arcos) {
      const k = (a.fase + t * a.vel) % 1;
      a.curva.getPointAt(k, a.cometa.position);
      a.cometa.material.opacity = Math.sin(k * Math.PI);
    }
  });
  return mundo.arrancar();
}
