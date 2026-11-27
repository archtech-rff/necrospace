// Mensajes: la conversación se actualiza sola (pregunta cada 4 s si hay nuevos),
// enviar es instantáneo: la burbuja aparece al momento y se confirma en segundo plano;
// Enter envía y Mayús+Enter hace salto de línea. Los textos entran como texto, nunca como HTML.
import { el } from './dom.js';
import { zumbar, ZUMBIDO } from './msn.js';

let reloj = 0;

// En el celular el chat es una ventana fija: mide la cabecera y la barra de abajo.
function medir() {
  const friso = document.getElementById('friso');
  const barra = document.querySelector('.barra-movil');
  const raiz = document.documentElement.style;
  if (friso) raiz.setProperty('--alto-friso', Math.round(friso.getBoundingClientRect().bottom) + 'px');
  if (barra) raiz.setProperty('--alto-barra', (getComputedStyle(barra).display === 'none' ? 0 : Math.round(barra.offsetHeight)) + 'px');
}
addEventListener('resize', medir);

function iniciar() {
  clearInterval(reloj);
  scrollTo(0, 0);
  medir();
  const lista = document.getElementById('burbujas');
  if (!lista) return;
  lista.scrollTop = lista.scrollHeight;
  const campo = document.getElementById('msj');
  campo?.focus({ preventScroll: true });
  reloj = setInterval(() => traer(lista), 4000);
}

// Escribe una línea de texto; los :emojis: conocidos se vuelven imagen (nunca HTML).
function conEmojis(p, linea, lista) {
  const conocidos = (lista.dataset.emojis || '').split(',');
  linea.split(/(:[a-z]+:)/).forEach((trozo) => {
    const nombre = trozo.slice(1, -1);
    if (/^:[a-z]+:$/.test(trozo) && conocidos.includes(nombre)) {
      p.append(el('img', { class: 'emoji', src: `assets/emojis/${nombre}.webp`, alt: trozo, title: trozo, width: 64, height: 64 }));
    } else if (trozo) {
      p.append(trozo);
    }
  });
}

async function traer(lista) {
  if (document.hidden || !lista.isConnected) return;
  try {
    const r = await fetch(`mensajes-nuevos.php?con=${lista.dataset.con}&desde=${lista.dataset.ultimo}`, { credentials: 'same-origin' });
    if (!r.ok) return;
    const { mensajes = [] } = await r.json();
    const abajo = lista.scrollHeight - lista.scrollTop - lista.clientHeight < 80;
    for (const m of mensajes) {
      if (lista.querySelector(`[data-id="${m.id}"]`)) continue;
      // si es mío y ya está su burbuja provisional, solo se confirma
      const provisional = m.mio && [...lista.querySelectorAll('.burbuja.enviando, .burbuja.enviada:not([data-id])')].find((b) => b.dataset.texto.trim() === m.contenido.trim());
      if (provisional) { provisional.dataset.id = m.id; provisional.classList.remove('enviando'); lista.dataset.ultimo = Math.max(+lista.dataset.ultimo, m.id); continue; }
      lista.querySelector('.burbujas-vacio')?.remove();
      const esZumbido = m.contenido === ZUMBIDO;
      const p = el('p');
      if (esZumbido) p.append(m.mio ? '📳 Mandaste un zumbido' : '📳 ¡Te mandó un zumbido!');
      else m.contenido.split('\n').forEach((linea, i) => { if (i) p.append(el('br')); conEmojis(p, linea, lista); });
      lista.append(el('li', { class: 'burbuja nueva' + (m.mio ? ' mia' : '') + (esZumbido ? ' zumbido' : ''), 'data-id': m.id }, p, el('time', { datetime: m.creado_en }, 'ahora')));
      if (esZumbido && !m.mio) zumbar(lista.closest('.conversacion') || document.body);
      lista.dataset.ultimo = Math.max(+lista.dataset.ultimo, m.id);
    }
    if (mensajes.length && abajo) lista.scrollTop = lista.scrollHeight;
  } catch { /* sin red: se intenta en el siguiente turno */ }
}

// Enter envía
document.addEventListener('keydown', (e) => {
  if (e.target.id !== 'msj' || e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
  e.preventDefault();
  if (e.target.value.trim()) e.target.form.requestSubmit();
});
// el área de texto crece con lo que escribes
document.addEventListener('input', (e) => {
  if (e.target.id !== 'msj') return;
  e.target.style.height = 'auto';
  e.target.style.height = Math.min(e.target.scrollHeight, 180) + 'px';
});

iniciar();
document.addEventListener('necropolis:actualizado', iniciar);

// Elegir un emoji: se escribe :nombre: donde está el cursor.
document.addEventListener('click', (e) => {
  const b = e.target.closest('.emoji-boton');
  if (!b) return;
  const campo = document.getElementById('msj');
  if (!campo) return;
  const ini = campo.selectionStart ?? campo.value.length;
  const fin = campo.selectionEnd ?? ini;
  const texto = b.dataset.emoji;
  campo.value = campo.value.slice(0, ini) + texto + campo.value.slice(fin);
  campo.focus();
  campo.setSelectionRange(ini + texto.length, ini + texto.length);
  b.closest('details')?.removeAttribute('open');
});

// Enviar sin esperar: la burbuja sale ya y el servidor la confirma después.
function burbuja(lista, texto, clase) {
  lista.querySelector('.burbujas-vacio')?.remove();
  const p = el('p');
  if (texto === ZUMBIDO) { p.append('📳 Mandaste un zumbido'); clase += ' zumbido'; }
  else texto.split('\n').forEach((linea, i) => { if (i) p.append(el('br')); conEmojis(p, linea, lista); });
  const t = el('time', {}, 'enviando…');
  const b = el('li', { class: 'burbuja mia nueva ' + clase }, p, t);
  b.dataset.texto = texto;
  lista.append(b);
  lista.scrollTop = lista.scrollHeight;
  return b;
}

addEventListener('submit', async (e) => {
  const form = e.target;
  if (form.id !== 'escribir' || !window.fetch) return;
  const lista = document.getElementById('burbujas');
  const campo = form.querySelector('#msj');
  const texto = campo.value.replace(/\s+$/, '');
  e.preventDefault();
  e.stopPropagation();          // que js/pagina.js no recargue la página entera
  if (!texto.trim() || !lista) return;
  const datos = new FormData(form);
  campo.value = '';
  campo.style.height = 'auto';
  campo.focus();
  const b = burbuja(lista, texto, 'enviando');
  try {
    const r = await fetch(form.action, { method: 'POST', body: datos, credentials: 'same-origin', headers: { 'X-Necro': 'mensaje' } });
    const res = await r.json().catch(() => ({}));
    if (!r.ok || !res.id) throw new Error(res.error || 'No se pudo enviar.');
    if (!lista.querySelector(`[data-id="${res.id}"]`)) b.dataset.id = res.id;
    b.classList.remove('enviando');
    b.classList.add('enviada');
    b.querySelector('time').textContent = 'ahora';
    lista.dataset.ultimo = Math.max(+lista.dataset.ultimo, res.id);
  } catch (err) {
    b.classList.remove('enviando');
    b.classList.add('fallida');
    b.querySelector('time').textContent = '✕ ' + err.message + ' Toca para reintentar.';
    b.addEventListener('click', () => { b.remove(); campo.value = texto; form.requestSubmit(); }, { once: true });
  }
}, true);

// Zumbido: se manda como un mensaje especial; a la otra persona le tiembla la ventana.
let ultimoZumbido = 0;
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-zumbido]');
  if (!b) return;
  const form = document.getElementById('escribir');
  const campo = document.getElementById('msj');
  if (!form || !campo) return;
  if (Date.now() - ultimoZumbido < 10000) { b.title = 'Espera unos segundos para otro zumbido'; return; }
  ultimoZumbido = Date.now();
  const antes = campo.value;
  campo.value = ZUMBIDO;
  form.requestSubmit();
  campo.value = antes;
  zumbar(document.querySelector('.conversacion') || document.body);
});
