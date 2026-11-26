// Foro: el cursor es una pluma de ave en 3D, con punta de plata manchada de tinta.
// Sigue al puntero con un poco de inercia, se inclina según hacia dónde va, se moja
// en el tintero (se ladea) sobre enlaces y botones, tiembla mientras escribes y,
// si mantienes presionado, deja un trazo de tinta que se seca y desaparece.
// Al hacer clic suelta una gota. Solo con ratón; en pantallas táctiles no aparece.

const fino = matchMedia('(pointer: fine)').matches;
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

// three.js se carga solo con ratón: en el celular ni se descarga (pesa mucho).
export async function iniciarPluma() {
  if (!fino) return;
  let THREE;
  try { ({ THREE } = await import('./escena.js')); } catch { return; }
  let renderer;
  const lienzo = document.createElement('canvas');
  lienzo.className = 'pluma-3d';
  lienzo.setAttribute('aria-hidden', 'true');
  try {
    renderer = new THREE.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true });
  } catch {
    return;
  }
  document.body.append(lienzo);
  document.documentElement.classList.add('con-pluma');
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  // Cámara ortográfica en pixeles: un punto de la pantalla es un punto de la escena.
  const escena = new THREE.Scene();
  const camara = new THREE.OrthographicCamera(0, 1, 0, 1, -500, 500);
  escena.add(new THREE.HemisphereLight(0xdff8f5, 0x101414, 1.4));
  const sol = new THREE.DirectionalLight(0xffffff, 2.2);
  sol.position.set(-1, 2, 3);
  escena.add(sol);

  // ── La pluma ──────────────────────────────────────────────────────────────
  // Todo se arma con la punta en el origen y la pluma hacia arriba (+y).
  const pluma = new THREE.Group();
  const LARGO = 150;   // px
  // cañón (cálamo): marfil, delgado hacia la punta
  const canon = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 1.3, LARGO * 0.98, 12), new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.4 }));
  canon.position.y = LARGO * 0.49 + 8;
  pluma.add(canon);
  // plumín de plata con su hendidura, y la tinta en la punta
  const plumin = new THREE.Mesh(new THREE.ConeGeometry(2.6, 16, 12, 1, false), new THREE.MeshStandardMaterial({ color: 0xc9d0ce, metalness: 1, roughness: 0.25 }));
  plumin.position.y = 8;
  plumin.rotation.x = Math.PI;
  pluma.add(plumin);
  const tinta = new THREE.Mesh(new THREE.ConeGeometry(1.5, 6, 10), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.15, metalness: 0.2 }));
  tinta.position.y = 3;
  tinta.rotation.x = Math.PI;
  pluma.add(tinta);
  // el ala: plumas negras con reflejo turquesa, una barba por línea
  const textura = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 1024;
    const g = c.getContext('2d');
    const forma = () => {
      g.beginPath();
      g.moveTo(128, 1010);
      g.bezierCurveTo(60, 900, 20, 560, 70, 180);
      g.quadraticCurveTo(100, 30, 136, 10);
      g.bezierCurveTo(196, 160, 236, 520, 196, 820);
      g.quadraticCurveTo(170, 960, 128, 1010);
      g.closePath();
    };
    g.save(); forma(); g.clip();
    const fondo = g.createLinearGradient(0, 0, 256, 0);
    fondo.addColorStop(0, '#050606'); fondo.addColorStop(0.45, '#151a1b'); fondo.addColorStop(0.55, '#1f2a2b'); fondo.addColorStop(1, '#060707');
    g.fillStyle = fondo; g.fillRect(0, 0, 256, 1024);
    // barbas: líneas finas en diagonal desde el raquis
    for (let y = 0; y < 1024; y += 3) {
      const brillo = Math.random() < 0.08;
      g.strokeStyle = brillo ? 'rgba(127,214,208,0.55)' : `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.18})`;
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(128, y); g.lineTo(0, y - 70); g.stroke();
      g.beginPath(); g.moveTo(128, y); g.lineTo(256, y - 60); g.stroke();
    }
    // hendiduras: barbas separadas aquí y allá, como pluma real
    g.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 14; k++) {
      const y = 140 + Math.random() * 780; const lado = Math.random() < 0.5 ? -1 : 1;
      g.lineWidth = 2 + Math.random() * 3;
      g.beginPath(); g.moveTo(128 + lado * 30, y); g.lineTo(128 + lado * 140, y - 64); g.stroke();
    }
    g.restore();
    // raquis: la línea clara del centro
    g.strokeStyle = 'rgba(232,226,210,0.9)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(128, 1010); g.quadraticCurveTo(122, 500, 134, 14); g.stroke();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const geoAla = new THREE.PlaneGeometry(44, 122, 6, 16);
  const pos = geoAla.attributes.position;
  for (let i = 0; i < pos.count; i++) {      // curvatura: la pluma se arquea un poco
    const x = pos.getX(i); const y = pos.getY(i);
    pos.setZ(i, Math.abs(x) * 0.25 - (y / 122) * (y / 122) * 10);
  }
  geoAla.computeVertexNormals();
  const ala = new THREE.Mesh(geoAla, new THREE.MeshStandardMaterial({ map: textura, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.25 }));
  ala.position.y = LARGO * 0.62 + 8;
  pluma.add(ala);
  pluma.rotation.set(0.35, -0.45, -0.55);   // inclinada como en la mano
  escena.add(pluma);

  // ── Tinta en la página ────────────────────────────────────────────────────
  // Una capa 2D aparte: los trazos se secan (se aclaran) y se borran solos.
  const capaTinta = document.createElement('canvas');
  capaTinta.className = 'pluma-tinta';
  capaTinta.setAttribute('aria-hidden', 'true');
  document.body.append(capaTinta);
  const g2 = capaTinta.getContext('2d');
  const trazos = [];   // { x, y, t, r }

  // ── Movimiento ────────────────────────────────────────────────────────────
  const meta = { x: innerWidth / 2, y: innerHeight / 2 };
  const punta = { x: meta.x, y: meta.y };
  let vx = 0, vy = 0;
  let sobreEnlace = 0, escribiendo = 0, apretado = false, visible = false;
  let ultimoTecleo = 0;

  const medir = () => {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camara.left = 0; camara.right = w; camara.top = 0; camara.bottom = -h;
    camara.updateProjectionMatrix();
    capaTinta.width = w * Math.min(devicePixelRatio || 1, 2);
    capaTinta.height = h * Math.min(devicePixelRatio || 1, 2);
    g2.setTransform(capaTinta.width / w, 0, 0, capaTinta.height / h, 0, 0);
  };
  medir();
  addEventListener('resize', medir);

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    meta.x = e.clientX; meta.y = e.clientY;
    visible = true;
    sobreEnlace = e.target.closest?.('a, button, summary, select, label, [role="tab"]') ? 1 : 0;
    if (apretado && !e.target.closest?.('input, textarea, select')) trazos.push({ x: e.clientX, y: e.clientY, t: performance.now(), r: 1.2 + Math.random() * 1.4, unir: true });
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    apretado = true;
    if (!e.target.closest('input, textarea, select')) {
      // una gota de tinta y salpicaduras chicas
      trazos.push({ x: e.clientX, y: e.clientY, t: performance.now(), r: 4 + Math.random() * 3 });
      for (let k = 0; k < 5; k++) trazos.push({ x: e.clientX + (Math.random() - 0.5) * 26, y: e.clientY + (Math.random() - 0.5) * 26, t: performance.now(), r: 0.8 + Math.random() * 1.6 });
    }
  });
  addEventListener('pointerup', () => { apretado = false; trazos.forEach((p) => { p.unir = false; }); });
  document.documentElement.addEventListener('mouseleave', () => { visible = false; });
  addEventListener('input', (e) => { if (e.target.matches('input, textarea')) { escribiendo = 1; ultimoTecleo = performance.now(); } });

  // ── Dibujo ────────────────────────────────────────────────────────────────
  const reloj = new THREE.Clock();
  const VIDA = 3200;   // ms que tarda en secarse un trazo
  function cuadro() {
    const dt = Math.min(reloj.getDelta(), 0.05);
    const t = reloj.elapsedTime;
    // la pluma sigue al puntero con algo de inercia (resorte amortiguado)
    const k = quieto ? 1 : 1 - Math.exp(-dt * 22);
    const nx = punta.x + (meta.x - punta.x) * k;
    const ny = punta.y + (meta.y - punta.y) * k;
    vx = vx * 0.85 + (nx - punta.x) * 0.15;
    vy = vy * 0.85 + (ny - punta.y) * 0.15;
    punta.x = nx; punta.y = ny;
    if (performance.now() - ultimoTecleo > 400) escribiendo += (0 - escribiendo) * Math.min(1, dt * 6);

    // escribiendo: la punta hace circulitos; sobre un enlace: se ladea como mojándose
    const garabato = quieto ? 0 : escribiendo * 3;
    pluma.position.set(punta.x + Math.sin(t * 22) * garabato, -(punta.y + Math.cos(t * 17) * garabato * 0.6), 0);
    const inclina = THREE.MathUtils.clamp(-vx * 0.02, -0.5, 0.5);
    pluma.rotation.set(0.35 + THREE.MathUtils.clamp(vy * 0.01, -0.3, 0.3), -0.45 + Math.sin(t * 0.8) * 0.05, -0.55 + inclina - sobreEnlace * 0.35);
    pluma.scale.setScalar(visible ? 1 - sobreEnlace * 0.06 : 0.0001);
    renderer.render(escena, camara);

    // tinta: une los puntos de cada trazo y aclara lo viejo
    const ahora = performance.now();
    g2.clearRect(0, 0, innerWidth, innerHeight);
    for (let i = trazos.length - 1; i >= 0; i--) if (ahora - trazos[i].t > VIDA) trazos.splice(i, 1);
    for (let i = 0; i < trazos.length; i++) {
      const p = trazos[i];
      const edad = (ahora - p.t) / VIDA;
      const a = Math.max(0, 1 - edad) * 0.85;
      g2.fillStyle = `rgba(10,8,8,${a})`;
      g2.strokeStyle = `rgba(10,8,8,${a})`;
      const prev = trazos[i - 1];
      if (p.unir && prev?.unir && Math.hypot(p.x - prev.x, p.y - prev.y) < 60) {
        g2.lineWidth = p.r * 2; g2.lineCap = 'round';
        g2.beginPath(); g2.moveTo(prev.x, prev.y); g2.lineTo(p.x, p.y); g2.stroke();
      } else {
        g2.beginPath(); g2.arc(p.x, p.y, p.r * (1 + edad * 0.4), 0, Math.PI * 2); g2.fill();
      }
    }
  }
  renderer.setAnimationLoop(cuadro);
}

iniciarPluma();
