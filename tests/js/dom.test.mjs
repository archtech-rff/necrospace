// Pruebas de js/dom.js: el ayudante que arma elementos. Los textos de usuario
// deben entrar SIEMPRE como texto, nunca como HTML.
import { test, expect } from '@jest/globals';

// el sitio pone en la página de dónde salen las fotos de los usuarios
document.head.innerHTML = '<meta name="media-base" content="https://x.supabase.co/storage/v1/object/public/media/">';
const igual = (real, esperado) => expect(real).toBe(esperado);
const si = (valor) => expect(valor).toBeTruthy();
const { el } = await import('../../js/dom.js');

test('arma un elemento con clase, atributos e hijos', () => {
  const a = el('a', { class: 'boton', href: 'eventos.php' }, 'Eventos');
  igual(a.outerHTML, '<a class="boton" href="eventos.php">Eventos</a>');
});

test('un texto con etiquetas se muestra como texto, no se interpreta', () => {
  const p = el('p', {}, '<img src=x onerror=alert(1)>');
  igual(p.children.length, 0);
  igual(p.textContent, '<img src=x onerror=alert(1)>');
});

test('los atributos falsos o vacíos no se ponen', () => {
  const input = el('input', { type: 'radio', checked: false, required: true, title: null });
  si(!input.hasAttribute('checked'));
  si(!input.hasAttribute('title'));
  igual(input.getAttribute('required'), '');
});

test('on* registra eventos en vez de escribir atributos', () => {
  let tocado = false;
  const b = el('button', { onclick: () => { tocado = true; } }, 'ok');
  si(!b.hasAttribute('onclick'));
  b.click();
  si(tocado);
});
