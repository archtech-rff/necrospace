// Timbre: llamadas de voz y video entre dos personas que se escriben.
// En cualquier página (con sesión) pregunta cada pocos segundos si alguien te llama y
// muestra la ventana para contestar. Desde Mensajes, los botones 📞 / 🎥 llaman.
// El audio va directo entre los dos navegadores (js/voz.js).
import { el } from './dom.js';
import { activarFlotante, desactivarFlotante } from './flotante.js';
import './msn.js';   // avisos de mensajes nuevos, como MSN

// Dentro del marco de navegación (cuando ya hay una llamada abierta) no se llama ni se contesta aquí.
const enMarco = window.top !== window;

const ESPERA_MS = 10000;
const sello = () => document.querySelector('input[name="sello"]')?.value || document.querySelector('meta[name="sello"]')?.content || '';
let enLlamada = false;
let ignoradas = new Set();

async function post(datos) {
  const f = new FormData();
  for (const [k, v] of Object.entries({ ...datos, sello: sello() })) f.append(k, v);
  const r = await fetch('llamada.php', { method: 'POST', body: f, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'No se pudo completar la llamada.');
  return j;
}

// ── El tono: dos pitidos cada 2 s, hecho con WebAudio (sin archivos) ──
let tono = null;
function sonar() {
  callar();
  try {
    const ctx = new AudioContext();
    const pitido = (t) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = 660; o.type = 'sine';
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.02); g.gain.linearRampToValueAtTime(0, t + 0.35);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.4);
    };
    const ciclo = () => { const t = ctx.currentTime; pitido(t); pitido(t + 0.5); navigator.vibrate?.([300, 200, 300]); };
    ciclo();
    tono = { ctx, reloj: setInterval(ciclo, 2000) };
  } catch { /* sin audio: solo se ve */ }
}
function callar() {
  if (!tono) return;
  clearInterval(tono.reloj);
  tono.ctx.close().catch(() => {});
  tono = null;
}

// ── La ventana de llamada ──
function ventana({ nombre, avatar, video }) {
  document.querySelector('.llamada')?.remove();
  const retrato = avatar ? el('img', { src: avatar, alt: '', width: 96, height: 96 }) : el('span', { 'aria-hidden': 'true' }, (nombre || '?').slice(0, 1));
  const v = {
    raiz: el('div', { class: 'llamada' + (video ? ' llamada-video' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Llamada con ' + nombre }),
    remoto: el('video', { class: 'llamada-remoto', autoplay: true, playsinline: true }),
    local: el('video', { class: 'llamada-local', autoplay: true, playsinline: true, muted: true }),
    retrato: el('div', { class: 'llamada-retrato' }, retrato),
    nombre: el('p', { class: 'llamada-nombre' }, nombre),
    estado: el('p', { class: 'llamada-estado', role: 'status' }, ''),
    botones: el('div', { class: 'llamada-botones' }),
  };
  v.local.muted = true;
  v.raiz.append(el('div', { class: 'llamada-caja' },
    el('p', { class: 'llamada-jp', 'aria-hidden': 'true' }, video ? '映像通話' : '通話'),
    v.remoto, v.local, v.retrato, v.nombre, v.estado, v.botones));
  document.body.append(v.raiz);
  return v;
}
function boton(texto, clase, accion, etiqueta) {
  return el('button', { type: 'button', class: 'llamada-boton ' + clase, 'aria-label': etiqueta || texto, onclick: accion }, texto);
}
const reloj = (seg) => String(Math.floor(seg / 60)).padStart(2, '0') + ':' + String(seg % 60).padStart(2, '0');

// Une la ventana con una Reunion de voz.js: video/audio remoto, tiempo, botones.
async function conectar(v, { clave, video, alColgar }) {
  const { Reunion } = await import('./voz.js');
  let inicio = 0;
  let silencio = false;
  let camara = true;
  const reunion = new Reunion({
    clave, video, nombre: document.querySelector('.friso-cuenta a[href^="cripta.php"]')?.textContent?.trim() || 'Alma',
    alCambiar: (r) => {
      const par = [...r.pares.values()][0];
      if (par?.flujo && v.remoto.srcObject !== par.flujo) { v.remoto.srcObject = par.flujo; v.remoto.play().catch(() => {}); }
      if (r.local && v.local.srcObject !== r.local && video) v.local.srcObject = r.local;
      v.raiz.classList.toggle('con-imagen', !!(video && par?.flujo));
      if (par?.estado === 'connected' && !inicio) inicio = Date.now();
      if (!r.activa) {
        clearInterval(cuenta);
        if (!v.raiz.classList.contains('terminando')) cerrar(v, r.colgaron ? 'La otra persona colgó.' : 'La llamada terminó.');
        return;
      }
      if (!inicio) v.estado.textContent = par ? 'Conectando…' : (r.error || 'Esperando a que conteste…');
    },
  });
  const cuenta = setInterval(() => { if (inicio) v.estado.textContent = reloj(Math.round((Date.now() - inicio) / 1000)); }, 1000);
  v.botones.replaceChildren(
    boton('🎙', 'llamada-mic', (e) => { silencio = !silencio; reunion.silenciar(silencio); e.currentTarget.classList.toggle('apagado', silencio); e.currentTarget.setAttribute('aria-pressed', String(silencio)); }, 'Silenciar mi micrófono'),
    ...(video ? [boton('📷', 'llamada-cam', (e) => { camara = !camara; reunion.camara(camara); e.currentTarget.classList.toggle('apagado', !camara); }, 'Apagar mi cámara')] : []),
    boton('✕', 'llamada-colgar', () => { clearInterval(cuenta); reunion.salir({ colgarATodos: true }); alColgar?.(); cerrar(v, 'Llamada terminada.'); }, 'Colgar'),
    // achicar la llamada a una ventanita para seguir navegando sin colgar
    boton('⤡', 'llamada-achicar', () => v.raiz.classList.toggle('llamada-mini'), 'Achicar o agrandar la llamada'),
  );
  try {
    await reunion.entrar();
  } catch (e) {
    clearInterval(cuenta);
    alColgar?.();
    cerrar(v, e.message, 4000);
    return null;
  }
  activarFlotante({
    tipo: 'llamada', etiqueta: v.nombre.textContent,
    minimizar: (si) => v.raiz.classList.toggle('llamada-mini', si),
    colgar: () => v.raiz.querySelector('.llamada-colgar')?.click(),
  });
  return reunion;
}

function cerrar(v, mensaje, ms = 1800) {
  callar();
  v.estado.textContent = mensaje;
  v.botones.replaceChildren();
  v.raiz.classList.add('terminando');
  desactivarFlotante();
  setTimeout(() => { v.raiz.remove(); enLlamada = false; }, ms);
}

// ── Llamar (desde Mensajes) ──
async function llamar(con, video, nombre, avatar) {
  if (enLlamada) return;
  enLlamada = true;
  const v = ventana({ nombre, avatar, video });
  v.estado.textContent = 'Llamando…';
  let llamada;
  try {
    llamada = await post({ accion: 'llamar', con, video: video ? '1' : '0' });
  } catch (e) { cerrar(v, e.message, 3500); return; }
  let terminado = false;
  const colgar = () => { terminado = true; post({ accion: 'estado', id: llamada.id, estado: 'terminada' }).catch(() => {}); };
  const reunion = await conectar(v, { clave: llamada.clave, video, alColgar: colgar });
  if (!reunion) { colgar(); return; }
  // ¿contestó?
  const vigilar = setInterval(async () => {
    if (terminado || !reunion.activa) return clearInterval(vigilar);
    try {
      const r = await fetch('llamada.php?ver=' + encodeURIComponent(llamada.id), { credentials: 'same-origin' }).then((x) => x.json());
      if (r.estado === 'en_curso') clearInterval(vigilar);
      else if (r.estado === 'rechazada' || r.estado === 'perdida' || r.estado === 'terminada') {
        clearInterval(vigilar);
        reunion.salir();
        cerrar(v, r.estado === 'rechazada' ? 'No pudo contestar.' : r.estado === 'perdida' ? 'No contestó.' : 'Llamada terminada.', 2600);
      }
    } catch { /* se reintenta */ }
  }, 2000);
}

// ── Me llaman ──
function entrante(ll) {
  if (enLlamada || ignoradas.has(ll.id)) return;
  enLlamada = true;
  const base = document.querySelector('meta[name="media-base"]')?.content || '';
  const avatar = ll.avatar_path && base ? base + '/' + ll.avatar_path.split('/').map(encodeURIComponent).join('/') : null;
  const v = ventana({ nombre: ll.nombre, avatar, video: ll.video });
  v.raiz.classList.add('sonando');
  v.estado.textContent = ll.video ? 'Te está haciendo una videollamada' : 'Te está llamando';
  sonar();
  const tiempo = setTimeout(() => { ignoradas.add(ll.id); cerrar(v, 'Llamada perdida.'); }, 40000);
  v.botones.replaceChildren(
    boton('Contestar', 'llamada-contestar', async () => {
      clearTimeout(tiempo); callar(); v.raiz.classList.remove('sonando');
      v.estado.textContent = 'Conectando…';
      try {
        const r = await post({ accion: 'estado', id: ll.id, estado: 'en_curso' });
        if (!r.clave) { cerrar(v, 'La llamada ya terminó.'); return; }
        await conectar(v, { clave: r.clave, video: ll.video, alColgar: () => post({ accion: 'estado', id: ll.id, estado: 'terminada' }).catch(() => {}) });
      } catch (e) { cerrar(v, e.message, 3500); }
    }),
    boton('Rechazar', 'llamada-rechazar', () => {
      clearTimeout(tiempo); ignoradas.add(ll.id);
      post({ accion: 'estado', id: ll.id, estado: 'rechazada' }).catch(() => {});
      cerrar(v, 'Rechazaste la llamada.', 900);
    }),
  );
}

async function preguntar() {
  if (enLlamada || document.hidden) return;
  try {
    const r = await fetch('llamada.php?entrante=1', { credentials: 'same-origin' });
    if (!r.ok) return;
    const { llamada } = await r.json();
    if (llamada) entrante(llamada);
  } catch { /* sin red */ }
}

if (document.body.hasAttribute('data-sesion') && !enMarco) {
  setTimeout(preguntar, 1500);
  setInterval(preguntar, ESPERA_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) preguntar(); });
}

// Botones de Mensajes: <button data-llamar="<conversación>" data-video="0|1" data-nombre="…">
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-llamar]');
  if (!b) return;
  e.preventDefault();
  if (enMarco || window.__necroLlamada) { alert('Ya estás en una llamada. Cuélgala para empezar otra.'); return; }
  llamar(b.dataset.llamar, b.dataset.video === '1', b.dataset.nombre || '', b.dataset.avatar || null);
});
