// Editar mi perfil: vista previa de imágenes y del código propio, y la paleta de stickers.
import { aplicarCss, limpiarHtml, STICKERS } from './codigo.js';
import { el } from './dom.js';

// Todo va con delegación o dentro de iniciar(): así sigue funcionando cuando
// el contenido se cambia sin recargar (después de guardar).

// Vista previa de retrato y banner al elegir archivo.
document.addEventListener('change', (e) => {
  const campo = e.target.closest('input[type="file"][data-vista]');
  const archivo = campo?.files[0];
  if (archivo) document.getElementById(campo.dataset.vista).replaceChildren(el('img', { src: URL.createObjectURL(archivo), alt: '' }));
});
// Nombre de usuario siempre en minúsculas.
document.addEventListener('input', (e) => { if (e.target.id === 'ed-username') e.target.value = e.target.value.toLowerCase(); });

iniciar();
document.addEventListener('necropolis:actualizado', iniciar);

function iniciar() {
// Código propio: probar sin guardar.
const css = document.getElementById('cod-css');
const html = document.getElementById('cod-html');
if (css && html) {
  const vista = document.getElementById('vista-html');
  const probar = () => {
    aplicarCss(css.value, '.vista-codigo');
    vista.replaceChildren(limpiarHtml(html.value));
  };
  probar();
  document.getElementById('cod-probar').addEventListener('click', probar);

  // Paleta de stickers: cada botón agrega su etiqueta <img> al HTML.
  const agregar = (src) => {
    const izquierda = 20 + Math.round(Math.random() * 200);
    const arriba = 120 + Math.round(Math.random() * 260);
    html.value += `${html.value && !html.value.endsWith('\n') ? '\n' : ''}<img class="sticker" src="${src}" style="left: ${izquierda}px; top: ${arriba}px; width: 90px">\n`;
    probar();
  };
  const paleta = document.getElementById('stickers');
  paleta.replaceChildren(...STICKERS.map((nombre) =>
    el('button', { type: 'button', class: 'sticker-boton', 'aria-label': 'Agregar sticker ' + nombre, onclick: () => agregar(`sticker:${nombre}`) },
      el('img', { src: `assets/stickers/${nombre}.svg`, alt: '' }))));
  // los de la comunidad que conseguí (la dirección es de las fotos de NecroSpace)
  let comunidad = [];
  try { comunidad = JSON.parse(paleta.dataset.comunidad || '[]'); } catch { /* nada */ }
  const base = document.querySelector('meta[name="media-base"]')?.content || '';
  document.getElementById('stickers-comunidad')?.replaceChildren(...comunidad
    .filter((s) => base && typeof s.url === 'string' && s.url.startsWith(base))
    .map((s) => el('button', { type: 'button', class: 'sticker-boton', title: s.nombre, 'aria-label': 'Agregar sticker ' + s.nombre, onclick: () => agregar(s.url) },
      el('img', { src: s.url, alt: '' }))));
}
}

// Estado tipo MSN: "♪ Mi canción" llena el estado con la canción del perfil.
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-estado-cancion]');
  if (!b) return;
  const campo = document.getElementById('ed-estado');
  if (campo) { campo.value = b.dataset.estadoCancion.slice(0, 80); campo.focus(); }
});
