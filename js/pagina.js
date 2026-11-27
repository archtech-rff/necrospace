// Lo que todas las páginas hacen en el navegador. Las páginas llegan armadas por PHP;
// aquí van la luz, los pétalos, los adornos y, sobre todo, que nada recargue la página:
// los formularios se mandan por debajo (fetch) y solo se cambia lo que cambió.
import { iniciarLuz, refrescarLuz } from './luz.js';
import { iniciarExtras } from './extras.js';
import { iniciarAmbiente } from './ambiente.js';
import { iniciarAdornos } from './adornos.js';

iniciarLuz();
iniciarExtras();
iniciarAmbiente();
iniciarAdornos();
activar(document);

// ── Detalles que hay que encender cada vez que llega contenido nuevo ────────
function activar(raiz) {
  // los avisos se quitan solos
  for (const aviso of raiz.querySelectorAll('#avisos .aviso:not([data-reloj])')) programarAviso(aviso);
  // pestañas: cualquier grupo con role="tablist"
  for (const grupo of raiz.querySelectorAll('[role="tablist"]')) {
    const pestanas = [...grupo.querySelectorAll('[role="tab"]')];
    const mostrar = (id) => pestanas.forEach((p) => {
      const activa = p.getAttribute('aria-controls') === id;
      p.setAttribute('aria-selected', String(activa));
      document.getElementById(p.getAttribute('aria-controls')).hidden = !activa;
    });
    pestanas.forEach((p) => p.addEventListener('click', () => mostrar(p.getAttribute('aria-controls'))));
    const pedida = pestanas.find((p) => '#' + p.dataset.ancla === location.hash);
    if (pedida) mostrar(pedida.getAttribute('aria-controls'));
  }
  // listas que se mandan solas al elegir (por ejemplo el Top 8)
  for (const lista of raiz.querySelectorAll('select[data-enviar]')) {
    lista.addEventListener('change', () => lista.form.requestSubmit());
  }
  // contador de letras
  for (const campo of raiz.querySelectorAll('textarea[data-contar]')) {
    const cuenta = document.getElementById(campo.dataset.contar);
    const pintar = () => { cuenta.textContent = `${campo.value.length} / ${campo.maxLength}`; };
    campo.addEventListener('input', pintar);
    pintar();
  }
}

function programarAviso(aviso) {
  aviso.dataset.reloj = '1';
  setTimeout(() => aviso.remove(), aviso.classList.contains('aviso-error') ? 8000 : 5000);
}

// "Agregar imagen": muestra el nombre del archivo elegido
document.addEventListener('change', (e) => {
  const campo = e.target.closest('.adjuntar input[type="file"]');
  if (!campo) return;
  const texto = campo.parentElement.querySelector('span');
  texto.dataset.original ??= texto.textContent;
  texto.textContent = campo.files[0] ? '✓ ' + campo.files[0].name : texto.dataset.original;
});

// ── Formularios sin recargar ────────────────────────────────────────────────
document.addEventListener('submit', async (evento) => {
  const form = evento.target;
  // formularios que borran algo: preguntan antes
  if (form.dataset.confirmar && !confirm(form.dataset.confirmar)) return evento.preventDefault();
  // dejar una flor: brota una lycoris donde estaba el botón
  if (form.dataset.efecto === 'flor' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const caja = form.querySelector('button').getBoundingClientRect();
    const flor = document.createElement('span');
    flor.className = 'flor-brota';
    flor.style.left = caja.left + caja.width / 2 - 30 + 'px';
    flor.style.top = caja.top - 80 + 'px';
    document.body.append(flor);
    setTimeout(() => flor.remove(), 1600);
  }
  // flores y seguir: el botón cambia al instante y se guarda por debajo
  if (form.hasAttribute('data-rapido') && form.method.toLowerCase() === 'post' && window.fetch) {
    evento.preventDefault();
    return enviarRapido(form);
  }
  const botones = [...form.querySelectorAll('button[type="submit"], button:not([type])')];
  // los GET (buscadores) y los que piden recargar siguen el camino normal
  if (form.method.toLowerCase() !== 'post' || form.hasAttribute('data-recargar') || !window.fetch) {
    setTimeout(() => botones.forEach((b) => { b.disabled = true; }));
    return;
  }
  evento.preventDefault();
  if (form.dataset.enviando) return;
  form.dataset.enviando = '1';
  form.classList.add('enviando');
  const datos = new FormData(form);
  if (evento.submitter?.name) datos.append(evento.submitter.name, evento.submitter.value);
  botones.forEach((b) => { b.disabled = true; });
  try {
    const respuesta = await fetch(form.action || location.href, { method: 'POST', body: datos, credentials: 'same-origin' });
    await recibir(respuesta);
  } catch {
    HTMLFormElement.prototype.submit.call(form);   // sin red: como antes
    return;
  } finally {
    delete form.dataset.enviando;
    form.classList.remove('enviando');
    botones.forEach((b) => { if (b.isConnected) b.disabled = false; });
  }
});

// ── Acciones rápidas, como el "me gusta" de YouTube ─────────────────────────
// El botón, el número y el texto cambian en cuanto se toca; la petición va por debajo
// y PHP contesta un JSON corto (sin armar la página). Si la base dice que no, se regresa.
function alternar(form) {
  const boton = form.querySelector('button');
  const activo = boton.getAttribute('aria-pressed') !== 'true';
  boton.setAttribute('aria-pressed', String(activo));
  form.querySelector('input[name="accion"]').value = activo ? form.dataset.no : form.dataset.si;
  if (boton.dataset.textoSi) boton.querySelector('.rapido-texto').textContent = activo ? boton.dataset.textoSi : boton.dataset.textoNo;
  if (boton.hasAttribute('data-signo')) boton.querySelector('.rapido-signo').textContent = activo ? '−' : '+';
  if (form.dataset.claseSi) boton.classList.toggle(form.dataset.claseSi, activo);
  if (form.dataset.conEfecto) { if (activo) delete form.dataset.efecto; else form.dataset.efecto = form.dataset.conEfecto; }
  if (form.dataset.cuenta) {
    for (const n of document.querySelectorAll(`[data-cuenta-de="${CSS.escape(form.dataset.cuenta)}"]`)) {
      n.textContent = String(Math.max(0, (parseInt(n.textContent, 10) || 0) + (activo ? 1 : -1)));
    }
  }
  boton.classList.remove('rapido-late');
  void boton.offsetWidth;
  boton.classList.add('rapido-late');
}

function mostrarAvisos(lista) {
  const caja = document.getElementById('avisos');
  for (const [texto, tipo] of lista || []) {
    const p = document.createElement('p');
    p.className = 'aviso aviso-' + tipo;
    if (tipo === 'error') p.setAttribute('role', 'alert');
    p.textContent = texto;
    caja?.append(p);
    programarAviso(p);
  }
}

async function enviarRapido(form) {
  if (form.dataset.enviando) return;
  form.dataset.enviando = '1';
  const datos = new FormData(form);          // con la acción de antes de cambiar el botón
  alternar(form);
  try {
    const r = await fetch(form.action || location.href, { method: 'POST', body: datos, credentials: 'same-origin', headers: { 'X-Necro': 'rapido' } });
    const json = (r.headers.get('content-type') || '').includes('json') ? await r.json() : null;
    if (!json) throw new Error('sin json');
    mostrarAvisos(json.avisos);
    if (!json.ok) alternar(form);
    else if (json.ir && json.ir.startsWith('entrar.php')) location.href = json.ir;
  } catch {
    alternar(form);
    mostrarAvisos([['No se pudo guardar. Revisa tu conexión e inténtalo otra vez.', 'error']]);
  } finally {
    delete form.dataset.enviando;
  }
}

// Enlaces dentro de la misma página (páginas del muro, orden, categorías): sin recargar.
document.addEventListener('click', async (evento) => {
  const enlace = evento.target.closest('a[data-suave]');
  if (!enlace || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.button !== 0) return;
  evento.preventDefault();
  try {
    await recibir(await fetch(enlace.href, { credentials: 'same-origin' }), { historial: true });
  } catch {
    location.href = enlace.href;
  }
});
// Para otros módulos (el Foro): cambiar de página sin recargar. Va en window y no como
// export porque pagina.js se carga con ?v= y un import lo cargaría dos veces.
window.necropolis = Object.assign(window.necropolis || {}, { recibir });

addEventListener('popstate', async () => {
  try { await recibir(await fetch(location.href, { credentials: 'same-origin' }), { volver: true }); } catch { location.reload(); }
});

// Cambia solo lo necesario: avisos, óbolos del friso y el contenido de la página
// (la escena 3D de arriba se queda como está, sin volver a arrancar).
// mismaZona: la página nueva es de la misma zona (p. ej. del índice del Foro a un hilo),
// así que se cambia el contenido sin recargar aunque sea otro archivo.
async function recibir(respuesta, { historial = false, volver = false, mismaZona = false } = {}) {
  const destino = new URL(respuesta.url);
  if (destino.pathname !== location.pathname && !mismaZona) { location.href = respuesta.url; return; }   // otra página: ir
  const doc = new DOMParser().parseFromString(await respuesta.text(), 'text/html');

  const avisos = document.getElementById('avisos');
  for (const aviso of doc.querySelectorAll('#avisos .aviso')) { avisos.append(aviso); programarAviso(aviso); }
  const cuenta = doc.querySelector('.friso-cuenta');
  if (cuenta) document.querySelector('.friso-cuenta')?.replaceChildren(...cuenta.childNodes);

  // si solo hubo un error, nada cambió: se queda lo que la persona escribió
  const soloError = doc.querySelector('.aviso-error') && !doc.querySelector('.aviso-exito, .aviso-info');
  if (soloError && !historial && !volver) { document.dispatchEvent(new CustomEvent('necropolis:error')); return; }

  const main = document.querySelector('main');
  const nuevo = doc.querySelector('main');
  if (!nuevo || (mismaZona && doc.body.dataset.zona !== document.body.dataset.zona)) { location.href = respuesta.url; return; }
  // la escena de arriba se queda (no se vuelve a armar), solo cambia su título
  const tituloNuevo = nuevo.querySelector('.escena-zona-titulo');
  if (tituloNuevo) main.querySelector('.escena-zona-titulo')?.replaceWith(document.adoptNode(tituloNuevo));
  const pestanasAbiertas = [...main.querySelectorAll('[role="tab"][aria-selected="true"]')].map((p) => p.id);
  const fijos = (n) => n.matches?.('.escena-zona, #mundo-datos');
  [...main.children].forEach((n) => { if (!fijos(n)) n.remove(); });
  for (const n of [...nuevo.children]) if (!fijos(n)) main.append(document.adoptNode(n));
  // los <script> que llegan como datos (código propio del perfil) se conservan tal cual
  document.title = doc.title;
  if (historial) history.pushState(null, '', respuesta.url);
  else if (!volver && destino.search !== location.search) history.replaceState(null, '', respuesta.url + location.hash);

  activar(main);
  for (const id of pestanasAbiertas) document.getElementById(id)?.click();
  refrescarLuz();
  document.dispatchEvent(new CustomEvent('necropolis:actualizado'));
}

// Un <select data-enviar> manda su formulario en cuanto cambia (filtros).
document.addEventListener('change', (e) => {
  if (e.target.matches?.('select[data-enviar]')) e.target.form?.requestSubmit();
});
