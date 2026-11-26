// Una sala de voz: entrar (pide el micrófono), ver quién está, quién habla y salir.
// El audio va directo entre navegadores (js/voz.js).
import { el } from './dom.js';
import { Reunion, puedeLlamar } from './voz.js';
import { activarFlotante, desactivarFlotante } from './flotante.js';

let reunion = null;
let pintor = 0;

function iniciar() {
  const sala = document.getElementById('sala');
  if (!sala || sala.dataset.lista) return;
  sala.dataset.lista = '1';
  const entrar = document.getElementById('sala-entrar');
  const mic = document.getElementById('sala-mic');
  const salir = document.getElementById('sala-salir');
  const aviso = document.getElementById('sala-aviso');
  const gente = document.getElementById('sala-gente');
  const audios = new Map();
  if (!entrar) return;

  if (!puedeLlamar()) {
    aviso.textContent = 'Tu navegador no permite el micrófono aquí. Abre NecroSpace con https:// en Chrome, Firefox o Safari.';
    entrar.disabled = true;
    return;
  }

  // Una tarjeta por persona; solo se crea una vez y luego se le cambian las clases.
  const tarjetas = new Map();
  function tarjeta(clave, nombre, avatar, { yo = false, silencio = false, nivel = 0, estado = '' } = {}) {
    let t = tarjetas.get(clave);
    if (!t || t.avatar !== avatar || t.nombre !== nombre) {
      const cara = avatar ? el('img', { src: avatar, alt: '', width: 88, height: 88 }) : el('span', { 'aria-hidden': 'true' }, (nombre || '?').slice(0, 1));
      const est = el('span', { class: 'sala-alma-estado' });
      t = { avatar, nombre, est, li: el('li', { class: 'sala-alma' }, el('span', { class: 'sala-cara' }, cara), el('span', { class: 'sala-alma-nombre' }, nombre + (yo ? ' (tú)' : '')), est) };
      tarjetas.set(clave, t);
    }
    t.li.className = 'sala-alma' + (yo ? ' es-yo' : '') + (silencio ? ' callada' : '') + (nivel > 0.12 && !silencio ? ' hablando' : '');
    const texto = silencio ? 'silenciado' : estado;
    if (t.est.textContent !== texto) t.est.textContent = texto;
    return t.li;
  }

  function pintar(r) {
    const lista = [tarjeta('yo', r.nombre, r.avatar, { yo: true, silencio: r.silencio, nivel: r.nivel })];
    for (const [peer, par] of r.pares) {
      lista.push(tarjeta(peer, par.nombre, par.avatar, { silencio: par.silencio, nivel: par.nivel, estado: par.estado === 'connected' ? '' : 'conectando…' }));
      // un <audio> por persona
      if (par.flujo && !audios.has(peer)) {
        const a = el('audio', { autoplay: true });
        a.srcObject = par.flujo;
        a.play().catch(() => {});
        document.body.append(a);
        audios.set(peer, a);
      }
    }
    for (const [peer, a] of audios) if (!r.pares.has(peer)) { a.remove(); audios.delete(peer); }
    for (const k of [...tarjetas.keys()]) if (k !== 'yo' && !r.pares.has(k)) tarjetas.delete(k);
    // solo se reacomoda la lista si cambió quién está
    if (lista.length !== gente.children.length || lista.some((li, i) => gente.children[i] !== li)) gente.replaceChildren(...lista);
    const otros = r.pares.size;
    const msg = r.error ? r.error : otros ? '' : 'Estás en la sala. Espera a que llegue alguien más…';
    if (aviso.textContent !== msg) aviso.textContent = msg;
  }

  entrar.addEventListener('click', async () => {
    if (window.top !== window || window.__necroLlamada) { aviso.textContent = 'Ya estás en una llamada o en otra sala. Termínala para entrar a esta.'; return; }
    entrar.disabled = true;
    aviso.textContent = 'Entrando…';
    try {
      const datos = new FormData();
      datos.append('sala', sala.dataset.sala);
      datos.append('sello', document.querySelector('meta[name="sello"]')?.content || '');
      const r = await fetch('salas.php', { method: 'POST', body: datos, credentials: 'same-origin', headers: { 'X-Necro': 'entrar' } });
      const res = await r.json().catch(() => ({}));
      if (!r.ok || !res.clave) throw new Error(res.error || 'No se pudo entrar a la sala.');
      reunion = new Reunion({
        clave: res.clave,
        nombre: sala.dataset.nombre || 'Alma',
        avatar: sala.dataset.avatar || null,
        alCambiar: (re) => {
          if (!re.activa) {
            desactivarFlotante();
            clearInterval(pintor);
            gente.replaceChildren();
            tarjetas.clear();
            for (const a of audios.values()) a.remove();
            audios.clear();
            entrar.hidden = false; entrar.disabled = false; mic.hidden = true; salir.hidden = true;
            aviso.textContent = 'Saliste de la sala.';
            return;
          }
          pintar(re);
        },
      });
      await reunion.entrar();
      entrar.hidden = true; mic.hidden = false; salir.hidden = false;
      // se puede seguir navegando por el sitio sin salir de la sala
      activarFlotante({
        tipo: 'sala', etiqueta: document.querySelector('.sala-nombre, h1')?.textContent?.trim() || 'Sala de voz',
        silenciar: (si) => { reunion.silenciar(si); mic.textContent = si ? 'Activar mi micrófono' : 'Silenciarme'; mic.setAttribute('aria-pressed', String(si)); },
        colgar: () => reunion?.salir(),
      });
      aviso.textContent = 'Puedes seguir navegando: la sala se queda abierta en una ventanita.';
      // quién habla: se repinta seguido aunque no cambie nada más
      pintor = setInterval(() => reunion?.activa && pintar(reunion), 300);
    } catch (e) {
      aviso.textContent = e.message;
      entrar.disabled = false;
    }
  });

  mic.addEventListener('click', () => {
    if (!reunion) return;
    const si = !reunion.silencio;
    reunion.silenciar(si);
    mic.textContent = si ? 'Activar mi micrófono' : 'Silenciarme';
    mic.setAttribute('aria-pressed', String(si));
  });
  salir.addEventListener('click', () => reunion?.salir());
}

iniciar();
document.addEventListener('necropolis:actualizado', iniciar);
