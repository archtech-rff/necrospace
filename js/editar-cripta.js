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
  document.getElementById('stickers').replaceChildren(...STICKERS.map((nombre) =>
    el('button', { type: 'button', class: 'sticker-boton', 'aria-label': 'Agregar sticker ' + nombre, onclick: () => {
      const izquierda = 20 + Math.round(Math.random() * 200);
      const arriba = 120 + Math.round(Math.random() * 260);
      html.value += `${html.value && !html.value.endsWith('\n') ? '\n' : ''}<img class="sticker" src="sticker:${nombre}" style="left: ${izquierda}px; top: ${arriba}px; width: 90px">\n`;
      probar();
    } }, el('img', { src: `assets/stickers/${nombre}.svg`, alt: '' }))));
}
}
