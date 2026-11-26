// Pruebas de js/dom.js: el ayudante que arma elementos. Los textos de usuario
// deben entrar SIEMPRE como texto, nunca como HTML.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navegador } from './entorno.mjs';

navegador();
const { el } = await import('../../js/dom.js');

test('arma un elemento con clase, atributos e hijos', () => {
  const a = el('a', { class: 'boton', href: 'eventos.php' }, 'Eventos');
  assert.equal(a.outerHTML, '<a class="boton" href="eventos.php">Eventos</a>');
});

test('un texto con etiquetas se muestra como texto, no se interpreta', () => {
  const p = el('p', {}, '<img src=x onerror=alert(1)>');
  assert.equal(p.children.length, 0);
  assert.equal(p.textContent, '<img src=x onerror=alert(1)>');
});

test('los atributos falsos o vacíos no se ponen', () => {
  const input = el('input', { type: 'radio', checked: false, required: true, title: null });
  assert.ok(!input.hasAttribute('checked'));
  assert.ok(!input.hasAttribute('title'));
  assert.equal(input.getAttribute('required'), '');
});

test('on* registra eventos en vez de escribir atributos', () => {
  let tocado = false;
  const b = el('button', { onclick: () => { tocado = true; } }, 'ok');
  assert.ok(!b.hasAttribute('onclick'));
  b.click();
  assert.ok(tocado);
});
