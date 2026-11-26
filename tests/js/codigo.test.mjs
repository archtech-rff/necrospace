// Pruebas del filtro de código propio (js/codigo.js): lo que escribe un usuario en su
// cripta NUNCA debe poder ejecutar scripts, cargar cosas raras ni salirse de su cripta.
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navegador } from './entorno.mjs';

navegador();
const { limpiarHtml } = await import('../../js/codigo.js');

// HTML limpio → texto, para revisar fácil
const html = (entrada) => {
  const div = document.createElement('div');
  div.append(limpiarHtml(entrada));
  return div.innerHTML;
};

test('quita <script> con todo y contenido', () => {
  assert.equal(html('hola<script>alert(1)</script>'), 'hola');
});

test('quita iframes, formularios y svg', () => {
  const salida = html('<iframe src="https://malo.com"></iframe><form><input></form><svg onload="x()"></svg>ok');
  assert.equal(salida, 'ok');
});

test('quita los atributos de eventos (onclick, onerror…)', () => {
  const salida = html('<div onclick="robar()" class="caja">x</div><img src="https://a.com/b.png" onerror="robar()">');
  assert.ok(!salida.includes('onclick'));
  assert.ok(!salida.includes('onerror'));
  assert.ok(salida.includes('class="caja"'));
});

test('enlaces javascript: no pasan; los https sí, y abren aparte', () => {
  assert.ok(!html('<a href="javascript:alert(1)">x</a>').includes('javascript'));
  const bueno = html('<a href="https://plastic-tree.com">PT</a>');
  assert.ok(bueno.includes('href="https://plastic-tree.com"'));
  assert.ok(bueno.includes('rel="noopener noreferrer nofollow"'));
});

test('imágenes: solo https, stickers del sitio o fotos de NecroSpace', () => {
  assert.equal(html('<img src="data:image/png;base64,AAAA">'), '');
  assert.equal(html('<img src="http://sin-candado.com/a.png">'), '');
  assert.ok(html('<img src="sticker:lycoris">').includes('assets/stickers/lycoris.svg'));
  assert.ok(html('<img src="https://x.supabase.co/storage/v1/object/public/media/u/a.png">').includes('media/u/a.png'));
});

test('un sticker que no existe no carga nada', () => {
  assert.equal(html('<img src="sticker:inventado">'), '');
});

test('etiquetas desconocidas dejan solo su texto', () => {
  assert.equal(html('<blink>viejo</blink>'), 'viejo');
});

// El CSS lo interpreta el navegador de verdad, así que esas pruebas viven en
// tests/navegador.html (ábrelo con XAMPP prendido).
