// Cabina de purikura: todo se dibuja en un <canvas> de 600×800.
// Capas: foto (con filtro) → marco → stickers y letras → brillitos → fecha.
// Los stickers se arrastran con el dedo o el mouse; los botones los agrandan, giran o quitan.

const caja = document.getElementById('purikura');
if (caja) {
  const lienzo = document.getElementById('puri-lienzo');
  const ctx = lienzo.getContext('2d');
  const video = document.getElementById('puri-video');
  const cuenta = document.getElementById('puri-cuenta');
  const estado = document.getElementById('puri-estado');
  const edicion = document.getElementById('puri-edicion');
  const W = lienzo.width;
  const H = lienzo.height;
  const BORDE = 34;

  let foto = null;          // Image o canvas con la foto tomada
  let versionFoto = 0;
  let enVivo = false;       // cámara encendida mostrando en vivo
  let marco = 'lycoris';
  let filtro = 'bihada';
  let brillos = true;
  const pegados = [];       // { tipo: 'img'|'texto', img, texto, color, x, y, escala, giro }
  let elegido = null;
  const imagenes = new Map();
  const brillosFijos = Array.from({ length: 26 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 4 + Math.random() * 10, f: Math.random() }));

  const cargar = (src) => {
    if (imagenes.has(src)) return imagenes.get(src);
    const p = new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src; });
    imagenes.set(src, p);
    return p;
  };
  const fuentes = Promise.all(['48px "UnifrakturMaguntia"', '800 40px "Shippori Mincho B1"', '40px "Jacquard 24"']
    .map((f) => document.fonts.load(f).catch(() => null)));

  // ── Foto ──
  function dibujarFoto() {
    const fuente = enVivo ? video : foto;
    const area = marco === 'nada' ? { x: 0, y: 0, w: W, h: H } : { x: BORDE, y: BORDE, w: W - BORDE * 2, h: H - BORDE * 2 - 58 };
    ctx.fillStyle = '#16181b';
    ctx.fillRect(area.x, area.y, area.w, area.h);
    if (!fuente || (enVivo && !video.videoWidth)) {
      ctx.fillStyle = '#e8e2d2';
      ctx.font = '800 28px "Shippori Mincho B1", serif';
      ctx.textAlign = 'center';
      ctx.fillText('Prende la cámara o sube una foto', W / 2, H / 2 - 10);
      ctx.font = '22px serif';
      ctx.fillText('プリクラ ✧', W / 2, H / 2 + 26);
      return;
    }
    const fw = enVivo ? video.videoWidth : fuente.width;
    const fh = enVivo ? video.videoHeight : fuente.height;
    const k = Math.max(area.w / fw, area.h / fh);    // llenar el área (recorta lo que sobre)
    const dw = fw * k; const dh = fh * k;
    const dx = area.x + (area.w - dw) / 2; const dy = area.y + (area.h - dh) / 2;
    ctx.save();
    ctx.beginPath(); ctx.rect(area.x, area.y, area.w, area.h); ctx.clip();
    if (enVivo) { ctx.translate(area.x * 2 + area.w, 0); ctx.scale(-1, 1); }   // espejo, como selfie
    ctx.filter = { normal: 'none', bihada: 'brightness(1.08) contrast(0.96) saturate(1.1)', mono: 'grayscale(1) contrast(1.25)',
      sepia: 'sepia(0.85) contrast(1.05)', rosa: 'saturate(1.25) hue-rotate(-12deg) brightness(1.05)', xerox: 'grayscale(1) contrast(2.2) brightness(1.1)' }[filtro];
    ctx.drawImage(fuente, dx, dy, dw, dh);
    if (filtro === 'bihada') {   // piel de porcelana: la misma foto, borrosa y clara encima
      ctx.globalAlpha = 0.42; ctx.globalCompositeOperation = 'screen'; ctx.filter = 'blur(7px) brightness(1.15)';
      ctx.drawImage(fuente, dx, dy, dw, dh);
    }
    ctx.restore();
    if (filtro === 'rosa') { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = '#c2253a'; ctx.fillRect(area.x, area.y, area.w, area.h); ctx.restore(); }
  }

  // ── Marcos (dibujados, sin imágenes) ──
  const estrella = (x, y, r, color) => {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = color; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; const rr = i % 2 ? r * 0.28 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  };
  const corazon = (x, y, s, color) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = color; ctx.beginPath();
    ctx.moveTo(0, 4); ctx.bezierCurveTo(-10, -4, -6, -14, 0, -8); ctx.bezierCurveTo(6, -14, 10, -4, 0, 4); ctx.fill(); ctx.restore();
  };
  const cruz = (x, y, s, color) => { ctx.fillStyle = color; ctx.fillRect(x - s * 0.12, y - s * 0.5, s * 0.24, s); ctx.fillRect(x - s * 0.36, y - s * 0.22, s * 0.72, s * 0.2); };

  function dibujarMarco() {
    if (marco === 'nada') return;
    const estilos = {
      lycoris: { fondo: '#5e0b17', linea: '#f3d9d9', texto: '#ffe9ee', lema: 'NecroSpace  死者の都', fuente: '44px "UnifrakturMaguntia", serif' },
      kuro: { fondo: '#0a0a0c', linea: '#e8e2d2', texto: '#e8e2d2', lema: 'Memento mori', fuente: '46px "UnifrakturMaguntia", serif' },
      kawaii: { fondo: '#1b1417', linea: '#d8c4c9', texto: '#e9dade', lema: '✟ gothic lolita ✟', fuente: '40px "Grenze Gotisch", serif' },
      y2k: { fondo: '#131718', linea: '#9ed8de', texto: '#ffffff', lema: 'NECRO★SPACE 2026', fuente: 'italic 900 40px Impact, "Arial Black", sans-serif' },
    }[marco];
    ctx.save();
    ctx.fillStyle = estilos.fondo;
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(BORDE, BORDE, W - BORDE * 2, H - BORDE * 2 - 58); ctx.fill('evenodd');
    if (marco === 'y2k') {   // cromado
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#0a0c0d'); g.addColorStop(0.35, '#5d6a6e'); g.addColorStop(0.55, '#ecefed'); g.addColorStop(0.75, '#3a4346'); g.addColorStop(1, '#0a0c0d');
      ctx.fillStyle = g; ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(BORDE, BORDE, W - BORDE * 2, H - BORDE * 2 - 58); ctx.fill('evenodd');
      ctx.globalAlpha = 1;
    }
    // encaje: medios círculos alrededor de la foto
    ctx.fillStyle = estilos.linea;
    const x0 = BORDE; const y0 = BORDE; const x1 = W - BORDE; const y1 = H - BORDE - 58;
    if (marco === 'lycoris' || marco === 'kawaii') {
      for (let x = x0 + 9; x < x1; x += 18) { ctx.beginPath(); ctx.arc(x, y0, 6, 0, Math.PI); ctx.fill(); ctx.beginPath(); ctx.arc(x, y1, 6, Math.PI, 0); ctx.fill(); }
      for (let y = y0 + 9; y < y1; y += 18) { ctx.beginPath(); ctx.arc(x0, y, 6, -Math.PI / 2, Math.PI / 2); ctx.fill(); ctx.beginPath(); ctx.arc(x1, y, 6, Math.PI / 2, -Math.PI / 2); ctx.fill(); }
    } else {
      ctx.strokeStyle = estilos.linea; ctx.lineWidth = 2; ctx.strokeRect(x0 - 6, y0 - 6, x1 - x0 + 12, y1 - y0 + 12);
      ctx.lineWidth = 1; ctx.strokeRect(x0 - 12, y0 - 12, x1 - x0 + 24, y1 - y0 + 24);
    }
    // adornos de esquina
    for (const [x, y] of [[BORDE / 2, BORDE / 2], [W - BORDE / 2, BORDE / 2], [BORDE / 2, H - 76], [W - BORDE / 2, H - 76]]) {
      if (marco === 'kuro') cruz(x, y, 26, estilos.linea);
      else if (marco === 'kawaii') corazon(x, y, 1.5, '#c2253a');
      else estrella(x, y, 14, estilos.linea);
    }
    // lema abajo
    ctx.fillStyle = estilos.texto; ctx.font = estilos.fuente; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (marco === 'y2k') { ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.strokeText(estilos.lema, W / 2, H - 40); }
    ctx.fillText(estilos.lema, W / 2, H - 40);
    ctx.restore();
  }

  // ── Stickers y letras ──
  function medida(p) {
    if (p.tipo === 'texto') {
      ctx.font = `800 ${Math.round(44 * p.escala)}px "Shippori Mincho B1", serif`;
      return { w: ctx.measureText(p.texto).width + 16, h: 56 * p.escala };
    }
    const lado = 120 * p.escala;
    const r = p.img.width / p.img.height || 1;
    return r >= 1 ? { w: lado, h: lado / r } : { w: lado * r, h: lado };
  }
  function dibujarPegados(conSeleccion) {
    for (const p of pegados) {
      const m = medida(p);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.giro);
      if (p.tipo === 'texto') {
        ctx.font = `800 ${Math.round(44 * p.escala)}px "Shippori Mincho B1", serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 10 * p.escala; ctx.strokeText(p.texto, 0, 0);
        ctx.fillStyle = p.color; ctx.fillText(p.texto, 0, 0);
      } else {
        ctx.shadowColor = 'rgba(255,255,255,0.9)'; ctx.shadowBlur = 6;
        ctx.drawImage(p.img, -m.w / 2, -m.h / 2, m.w, m.h);
      }
      if (conSeleccion && p === elegido) { ctx.setLineDash([6, 4]); ctx.strokeStyle = '#7fd6d0'; ctx.lineWidth = 2; ctx.strokeRect(-m.w / 2 - 6, -m.h / 2 - 6, m.w + 12, m.h + 12); }
      ctx.restore();
    }
  }
  function dibujarBrillos() {
    if (!brillos) return;
    const t = performance.now() / 600;
    for (const b of brillosFijos) estrella(b.x, b.y, b.r * (0.6 + 0.4 * Math.abs(Math.sin(t + b.f * 6))), 'rgba(255,255,255,0.9)');
  }
  function dibujarFecha() {
    const d = new Date();
    const texto = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
    ctx.save(); ctx.font = '26px "Jacquard 24", monospace'; ctx.textAlign = 'right'; ctx.fillStyle = '#f4e7c0';
    ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.strokeText(texto, W - BORDE - 10, H - BORDE - 76); ctx.fillText(texto, W - BORDE - 10, H - BORDE - 76); ctx.restore();
  }

  // La foto con su filtro y el marco se dibujan una vez y se guardan (el filtro es lo pesado);
  // encima van stickers y brillitos, que sí cambian seguido.
  const fondo = document.createElement('canvas');
  fondo.width = W; fondo.height = H;
  let fondoListo = '';
  function pintar(conSeleccion = true) {
    const clave = enVivo ? 'vivo' : [marco, filtro, versionFoto].join('|');
    if (enVivo || clave !== fondoListo) {
      ctx.clearRect(0, 0, W, H);
      dibujarFoto(); dibujarMarco();
      if (!enVivo) { fondo.getContext('2d').clearRect(0, 0, W, H); fondo.getContext('2d').drawImage(lienzo, 0, 0); fondoListo = clave; }
    } else {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(fondo, 0, 0);
    }
    dibujarPegados(conSeleccion); dibujarBrillos(); if (foto || enVivo) dibujarFecha();
  }
  // en vivo se repinta cada cuadro; los brillitos titilan unas 12 veces por segundo
  let ultimoCuadro = 0;
  (function bucle(t) {
    if (enVivo || (brillos && t - ultimoCuadro > 80)) { pintar(); ultimoCuadro = t; }
    requestAnimationFrame(bucle);
  })(0);
  fuentes.then(() => { fondoListo = ''; pintar(); });

  // ── Cámara y foto ──
  document.getElementById('puri-camara').addEventListener('click', async (e) => {
    const boton = e.currentTarget;
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      video.srcObject = flujo; await video.play();
      enVivo = true; boton.hidden = true;
      document.getElementById('puri-foto').hidden = false;
      estado.textContent = '';
    } catch {
      estado.textContent = 'No se pudo usar la cámara. Revisa el permiso, o mejor sube una foto.';
    }
  });
  document.getElementById('puri-foto').addEventListener('click', async (e) => {
    const boton = e.currentTarget;
    boton.disabled = true;
    for (const n of ['3', '2', '1']) { cuenta.textContent = n; await new Promise((r) => setTimeout(r, 800)); }
    cuenta.textContent = '';
    // congela el cuadro (en espejo, como se veía)
    const c = document.createElement('canvas');
    c.width = video.videoWidth; c.height = video.videoHeight;
    const cc = c.getContext('2d'); cc.translate(c.width, 0); cc.scale(-1, 1); cc.drawImage(video, 0, 0);
    foto = c; versionFoto++; enVivo = false;
    caja.classList.add('flash'); setTimeout(() => caja.classList.remove('flash'), 450);
    video.srcObject?.getTracks().forEach((t) => t.stop());
    boton.disabled = false; boton.hidden = true;
    document.getElementById('puri-camara').hidden = false;
    document.getElementById('puri-camara').textContent = '📷 Otra foto';
    pintar();
  });
  document.getElementById('puri-archivo').addEventListener('change', (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    const url = URL.createObjectURL(archivo);
    const i = new Image();
    i.onload = () => { foto = i; versionFoto++; enVivo = false; pintar(); };
    i.src = url;
  });

  // ── Opciones ──
  const grupo = (id, cb) => document.getElementById(id).addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    for (const o of e.currentTarget.querySelectorAll('button')) o.setAttribute('aria-pressed', String(o === b));
    cb(b); pintar();
  });
  grupo('puri-marcos', (b) => { marco = b.dataset.marco; });
  grupo('puri-filtros', (b) => { filtro = b.dataset.filtro; });
  document.getElementById('puri-brillos').addEventListener('change', (e) => { brillos = e.target.checked; pintar(); });

  const pegar = (p) => { pegados.push({ x: W / 2 + (Math.random() - 0.5) * 120, y: H / 2 + (Math.random() - 0.5) * 160, escala: 1, giro: (Math.random() - 0.5) * 0.5, ...p }); elegido = pegados.at(-1); edicion.hidden = false; pintar(); };
  caja.querySelector('.puri-stickers').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-sticker]'); if (!b) return;
    try { pegar({ tipo: 'img', img: await cargar(b.dataset.sticker) }); } catch { /* no cargó */ }
  });
  caja.querySelector('.puri-sellos').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sello]'); if (!b) return;
    pegar({ tipo: 'texto', texto: b.dataset.sello, color: ['#ecefed', '#7fd6d0', '#c2253a', '#f4e7c0'][pegados.length % 4] });
  });
  document.getElementById('puri-agregar-texto').addEventListener('click', () => {
    const t = document.getElementById('puri-texto').value.trim();
    if (t) pegar({ tipo: 'texto', texto: t, color: document.getElementById('puri-color').value });
  });
  edicion.addEventListener('click', (e) => {
    const b = e.target.closest('[data-editar]'); if (!b || !elegido) return;
    if (b.dataset.editar === 'mas') elegido.escala = Math.min(elegido.escala * 1.2, 4);
    if (b.dataset.editar === 'menos') elegido.escala = Math.max(elegido.escala / 1.2, 0.3);
    if (b.dataset.editar === 'girar') elegido.giro += Math.PI / 12;
    if (b.dataset.editar === 'borrar') { pegados.splice(pegados.indexOf(elegido), 1); elegido = null; edicion.hidden = true; }
    pintar();
  });

  // ── Arrastrar stickers ──
  const punto = (ev) => { const r = lienzo.getBoundingClientRect(); return { x: (ev.clientX - r.left) * (W / r.width), y: (ev.clientY - r.top) * (H / r.height) }; };
  let arrastre = null;
  lienzo.addEventListener('pointerdown', (ev) => {
    const p = punto(ev);
    elegido = [...pegados].reverse().find((s) => { const m = medida(s); return Math.abs(p.x - s.x) < m.w / 2 + 8 && Math.abs(p.y - s.y) < m.h / 2 + 8; }) || null;
    edicion.hidden = !elegido;
    if (elegido) { arrastre = { dx: p.x - elegido.x, dy: p.y - elegido.y }; lienzo.setPointerCapture(ev.pointerId); ev.preventDefault(); }
    pintar();
  });
  lienzo.addEventListener('pointermove', (ev) => { if (!arrastre || !elegido) return; const p = punto(ev); elegido.x = p.x - arrastre.dx; elegido.y = p.y - arrastre.dy; pintar(); });
  lienzo.addEventListener('pointerup', () => { arrastre = null; });

  // ── Guardar ──
  const imagenFinal = () => { const antes = elegido; elegido = null; pintar(false); elegido = antes; return new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.9)); };
  document.getElementById('puri-descargar').addEventListener('click', async () => {
    const blob = await imagenFinal();
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'purikura-necrospace.jpg' });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  caja.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-guardar]'); if (!b) return;
    if (!foto) { estado.textContent = 'Primero toma o sube una foto.'; return; }
    b.disabled = true; estado.textContent = 'Guardando…';
    try {
      const datos = new FormData();
      datos.append('accion', b.dataset.guardar);
      datos.append('sello', document.querySelector('meta[name="sello"]')?.content || '');
      datos.append('contenido', document.getElementById('puri-pie')?.value || '');
      datos.append('imagen', await imagenFinal(), 'purikura.jpg');
      const r = await fetch('purikura.php', { method: 'POST', body: datos, credentials: 'same-origin' });
      const res = await r.json().catch(() => ({}));
      if (!r.ok || !res.ok) throw new Error(res.error || 'No se pudo guardar.');
      estado.textContent = res.texto + ' Llevándote ahí…';
      setTimeout(() => { location.href = res.ir; }, 1200);
    } catch (err) {
      estado.textContent = err.message;
      b.disabled = false;
    }
  });
}
