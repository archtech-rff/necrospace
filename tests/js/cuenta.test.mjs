import { test, expect, describe } from '@jest/globals';

// el sitio pone en la página de dónde salen las fotos de los usuarios
document.head.innerHTML = '<meta name="media-base" content="https://x.supabase.co/storage/v1/object/public/media/">';
const igual = (real, esperado) => expect(real).toBe(esperado);
const si = (valor) => expect(valor).toBeTruthy();

// js/cuenta.js: el medidor de fuerza de la contraseña (registro y Mi cuenta).
const { fuerza } = await import('../../js/cuenta.js');

describe('medidor de contraseña', () => {
  test('vacía no muestra nada', () => igual(fuerza(''), 0));
  test('menos de 8 caracteres es débil', () => igual(fuerza('abc12'), 1));
  test('sin números es débil aunque sea larga', () => igual(fuerza('solamenteletras'), 1));
  test('8 con letras y números ya pasa la regla', () => expect(fuerza('secreta1')).toBeGreaterThanOrEqual(2));
  test('larga, con mayúsculas, números y símbolos es fuerte', () => igual(fuerza('Plastic-Tree-1993!'), 4));
});
