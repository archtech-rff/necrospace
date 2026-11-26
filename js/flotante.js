// Llamada flotante: mientras hay una llamada o una sala de voz abierta, se puede seguir
// navegando por NecroSpace sin colgar. La página de la llamada se queda viva (y con ella el
// audio) y las demás páginas se abren encima, en un marco a pantalla completa. La llamada
// queda en una ventanita en la esquina con silenciar, colgar y volver.
//
//   activarFlotante({ tipo: 'llamada' | 'sala', etiqueta, ventana?, colgar, silenciar? })
//   desactivarFlotante()   ← cuando la llamada termina
import { el } from './dom.js';

let info = null;         // la llamada activa
let marco = null;        // <iframe> con la página por la que se navega
let mini = null;         // ventanita de la sala (las llamadas usan su propia ventana)
let origen = location.href;

const mismaPagina = (url) => url.origin === location.origin && url.pathname === location.pathname && url.search === location.search;

// ¿Este clic o este formulario sacaría a la persona de la página? Entonces se abre en el marco.
function destino(evento) {
  if (!info) return null;
  if (evento.type === 'click') {
    if (evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return null;
    const a = evento.target.closest?.('a[href]');
    if (!a || a.target || a.hasAttribute('download') || a.closest('.llamada, .mini-sala')) return null;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return null;
    if (mismaPagina(url) && url.hash) return null;   // ancla en la misma página
    if (/\/(salir|caja|pasarela)\.php$/.test(url.pathname)) return null;
    return url.href;
  }
  if (evento.type === 'submit') {
    const f = evento.target;
    if (f.closest('.llamada, .mini-sala') || (f.method || 'get').toLowerCase() !== 'get') return null;
    const url = new URL(f.action || location.href, location.href);
    if (url.origin !== location.origin || mismaPagina(url)) return null;
    url.search = new URLSearchParams(new FormData(f)).toString();
    return url.href;
  }
  return null;
}

function abrirMarco(url) {
  if (!marco) {
    origen = location.href;
    marco = el('iframe', { class: 'navegacion-llamada', title: 'NecroSpace', allow: 'autoplay; microphone; camera' });
    marco.addEventListener('load', () => {
      try {
        const doc = marco.contentDocument;
        history.replaceState(null, '', marco.contentWindow.location.href);
        document.title = doc.title;
      } catch { /* otra página: se deja */ }
    });
    document.body.append(marco);
  }
  marco.src = url;
  document.body.classList.add('modo-llamada');
  info.minimizar?.(true);
  mostrarMini();
}

// Volver a la página de la llamada (o de la sala).
function volver() {
  if (marco) { marco.remove(); marco = null; }
  document.body.classList.remove('modo-llamada');
  history.replaceState(null, '', origen);
  mini?.remove(); mini = null;
  info?.minimizar?.(false);
}

function mostrarMini() {
  if (info.tipo !== 'sala' || mini) return;
  const mic = el('button', { type: 'button', class: 'mini-boton', 'aria-pressed': 'false', title: 'Silenciarme' }, '🎙');
  mic.addEventListener('click', () => {
    const si = mic.getAttribute('aria-pressed') !== 'true';
    info.silenciar?.(si);
    mic.setAttribute('aria-pressed', String(si));
    mic.classList.toggle('apagado', si);
  });
  mini = el('div', { class: 'mini-sala', role: 'region', 'aria-label': 'Sala de voz en curso' },
    el('span', { class: 'mini-luz', 'aria-hidden': 'true' }),
    el('span', { class: 'mini-texto' }, el('strong', {}, info.etiqueta), el('span', { class: 'mini-sub' }, 'Sigues en la sala')),
    mic,
    el('button', { type: 'button', class: 'mini-boton', title: 'Volver a la sala', onclick: volver }, '⤢'),
    el('button', { type: 'button', class: 'mini-boton mini-colgar', title: 'Salir de la sala', onclick: () => info?.colgar?.() }, '✕'));
  document.body.append(mini);
}

export function activarFlotante(datos) {
  info = datos;
  window.__necroLlamada = true;
}

export function desactivarFlotante() {
  const estaba = marco ? marco.contentWindow?.location?.href : null;
  info = null;
  window.__necroLlamada = false;
  mini?.remove(); mini = null;
  // se queda en la página por la que andaba
  if (estaba && estaba !== 'about:blank') setTimeout(() => location.replace(estaba), 1200);
  else if (marco) volver();
}

export { volver as volverALaLlamada };

// Primero que nadie (fase de captura en window): así ni pagina.js recarga la página.
for (const tipo of ['click', 'submit']) {
  window.addEventListener(tipo, (e) => {
    const url = destino(e);
    if (!url) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    abrirMarco(url);
  }, true);
}
