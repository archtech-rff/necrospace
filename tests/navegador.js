// Pruebas del filtro de código propio (js/codigo.js) en un navegador de verdad.
// Lo que una persona escribe en su cripta NO debe poder ejecutar scripts,
// cargar cosas de fuera ni salirse de su cripta. Cada prueba lo comprueba.
import { limpiarHtml, cssSeguro } from '../js/codigo.js';

const pruebas = [];
const prueba = (nombre, fn) => pruebas.push({ nombre, fn });
const igual = (a, b) => { if (a !== b) throw new Error(`esperaba ${JSON.stringify(b)} y salió ${JSON.stringify(a)}`); };
const cierto = (c, msg) => { if (!c) throw new Error(msg); };
// Se revisa en un documento aparte (inerte): así nada de lo probado llega a cargarse.
const inerte = document.implementation.createHTMLDocument('');
const html = (entrada) => { const d = inerte.createElement('div'); d.append(inerte.importNode(limpiarHtml(entrada), true)); return d.innerHTML; };
const S = 'scr' + 'ipt';

prueba('HTML: quita <script> con todo y contenido', () => igual(html(`hola<${S}>alert(1)</${S}>`), 'hola'));
prueba('HTML: quita iframes y formularios', () => igual(html('<iframe src="https://malo.com"></iframe><form><input></form>ok'), 'ok'));
prueba('HTML: quita onclick y onerror', () => { const s = html('<div onclick="x()">a</div><img src="https://a.com/b.png" onerror="x()">'); cierto(!/onclick|onerror/.test(s), s); });
prueba('HTML: enlaces javascript: no pasan', () => cierto(!html('<a href="javascript:alert(1)">x</a>').includes('javascript'), 'pasó un javascript:'));
prueba('HTML: imágenes data: no pasan', () => igual(html('<img src="data:image/png;base64,AA">'), ''));
prueba('HTML: el atajo sticker: funciona', () => cierto(html('<img src="sticker:lycoris">').includes('assets/stickers/lycoris.svg'), 'no se convirtió'));
prueba('CSS: todo queda dentro de #cripta', () => { const s = cssSeguro('.marco { color: red } body { background: black }', '#cripta'); cierto(/#cripta \.marco/.test(s), s); cierto(!/(^|\})\s*body/.test(s), 'body se salió: ' + s); });
prueba('CSS: position fixed no pasa', () => cierto(!cssSeguro('.a { position: fixed }', '#cripta').includes('fixed'), 'pasó fixed'));
prueba('CSS: @import no pasa', () => cierto(!cssSeguro('@import url(https://malo.com/x.css); .a{color:red}', '#cripta').includes('@import'), 'pasó @import'));
prueba('CSS: url(javascript:) no pasa', () => cierto(!cssSeguro('.b { background: url(javascript:alert(1)) }', '#cripta').includes('javascript'), 'pasó javascript:'));
prueba('CSS: lo normal sí pasa', () => cierto(/color:\s*red/.test(cssSeguro('.a { color: red }', '#cripta')), 'se perdió el color'));
prueba('CSS: el candado siempre va al final', () => cierto(cssSeguro('.a{color:red}', '#cripta').includes('contain:paint'), 'falta el candado'));

let bien = 0;
for (const { nombre, fn } of pruebas) {
  const li = document.createElement('li');
  try { fn(); li.className = 'ok'; li.textContent = '✔ ' + nombre; bien++; }
  catch (e) { li.className = 'mal'; li.textContent = '✘ ' + nombre + ' — ' + e.message; }
  document.getElementById('lista').append(li);
}
const r = document.getElementById('resumen');
r.textContent = `${bien} de ${pruebas.length} pruebas pasaron`;
r.className = bien === pruebas.length ? 'ok' : 'mal';
window.resultado = { bien, total: pruebas.length };
