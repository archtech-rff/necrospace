// Como en MSN Messenger:
//  · zumbar(): hace temblar la ventana con el sonido del zumbido
//  · avisos: cuando te escriben y estás en otra página, sale el recuadrito en la esquina
//    ("Mahito dice: …"); al tocarlo abre la conversación.
import { el } from './dom.js';

export const ZUMBIDO = '[zumbido]';
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Sonidos hechos con WebAudio (sin archivos).
function sonido(tipo) {
  try {
    const ctx = new AudioContext();
    const t = ctx.currentTime;
    const nota = (f, ini, dur, forma = 'sine', vol = 0.12) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = forma; o.frequency.setValueAtTime(f, t + ini);
      g.gain.setValueAtTime(0, t + ini); g.gain.linearRampToValueAtTime(vol, t + ini + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + ini + dur);
      o.connect(g).connect(ctx.destination); o.start(t + ini); o.stop(t + ini + dur + 0.05);
    };
    if (tipo === 'zumbido') { for (let i = 0; i < 8; i++) nota(i % 2 ? 90 : 120, i * 0.07, 0.07, 'square', 0.08); }
    else { nota(988, 0, 0.18); nota(1319, 0.12, 0.35); }   // "ding" de mensaje nuevo
    setTimeout(() => ctx.close().catch(() => {}), 1500);
  } catch { /* sin audio */ }
}

export function zumbar(objetivo = document.body) {
  sonido('zumbido');
  navigator.vibrate?.([120, 60, 120, 60, 200]);
  if (quieto) return;
  objetivo.classList.remove('zumbando');
  void objetivo.offsetWidth;   // reinicia la animación
  objetivo.classList.add('zumbando');
  setTimeout(() => objetivo.classList.remove('zumbando'), 900);
}

// ── El recuadrito de la esquina ──
function aviso({ nombre, avatar, texto, con, zumbido }) {
  const pila = document.querySelector('.msn-avisos') || document.body.appendChild(el('div', { class: 'msn-avisos', 'aria-live': 'polite' }));
  const cara = avatar ? el('img', { src: avatar, alt: '', width: 48, height: 48 }) : el('span', { class: 'msn-sin-foto', 'aria-hidden': 'true' }, (nombre || '?').slice(0, 1));
  const caja = el('a', { class: 'msn-aviso', href: `mensajes.php?con=${con}#escribir` },
    el('span', { class: 'msn-barra' }, el('span', { class: 'msn-logo', 'aria-hidden': 'true' }, '✿'), ' NecroSpace Messenger'),
    el('span', { class: 'msn-cuerpo' }, cara,
      el('span', { class: 'msn-texto' }, el('strong', {}, nombre), zumbido ? ' te mandó un zumbido' : ' dice:', zumbido ? null : el('span', { class: 'msn-vista' }, texto))));
  pila.append(caja);
  requestAnimationFrame(() => caja.classList.add('visible'));
  setTimeout(() => { caja.classList.remove('visible'); setTimeout(() => caja.remove(), 600); }, 7000);
  if (zumbido) zumbar(); else sonido('ding');
}

// ── Preguntar si llegó algo (solo con sesión, y no dentro del marco de la llamada) ──
let ultimo = null;
async function revisar() {
  if (document.hidden) return;
  try {
    const r = await fetch('avisos.php?desde=' + (ultimo ?? 0) + (ultimo === null ? '&inicio=1' : ''), { credentials: 'same-origin' });
    if (!r.ok) return;
    const d = await r.json();
    if (ultimo === null) { ultimo = d.ultimo || 0; return; }   // al llegar: lo viejo no se anuncia
    const base = document.querySelector('meta[name="media-base"]')?.content || '';
    const aqui = new URLSearchParams(location.search).get('con');
    for (const m of d.mensajes || []) {
      ultimo = Math.max(ultimo, m.id);
      if (location.pathname.endsWith('mensajes.php') && String(m.con) === aqui) continue;   // ya lo está viendo
      aviso({
        nombre: m.nombre, con: m.con, zumbido: m.contenido === ZUMBIDO, texto: m.contenido.length > 70 ? m.contenido.slice(0, 70) + '…' : m.contenido,
        avatar: m.avatar_path && base ? base + '/' + m.avatar_path.split('/').map(encodeURIComponent).join('/') : null,
      });
    }
  } catch { /* sin red */ }
}

if (document.body.hasAttribute('data-sesion') && window.top === window && !window.__necroMsn) {
  window.__necroMsn = true;
  revisar();
  setInterval(revisar, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) revisar(); });
}
