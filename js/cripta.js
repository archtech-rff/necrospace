// Perfil: aplica el código que su dueño escribió (CSS y HTML).
// PHP lo manda como datos y aquí se filtra antes de mostrarse (js/codigo.js).
import { aplicarCss, limpiarHtml } from './codigo.js';
import { el } from './dom.js';
import { refrescarLuz } from './luz.js';

function aplicar() {
  const datos = document.getElementById('codigo-propio');
  if (!datos) return;
  const codigo = JSON.parse(datos.textContent);
  aplicarCss(codigo.css, '#cripta');
  const banner = document.querySelector('#cripta .cripta-banner');
  if (codigo.html && banner && !document.querySelector('#cripta .codigo-propio')) {
    const rincon = el('div', { class: 'codigo-propio' });
    rincon.append(limpiarHtml(codigo.html));
    // va debajo de la cabecera del perfil (o del banner, en la vista previa del editor)
    (document.querySelector('#cripta .perfil-cabeza') || banner).after(rincon);
  }
  refrescarLuz();
}
aplicar();
// después de firmar el muro o seguir (sin recargar), el perfil se vuelve a decorar
document.addEventListener('necropolis:actualizado', aplicar);
