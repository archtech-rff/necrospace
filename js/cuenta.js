// Captcha (pedir otro código), botón Ver/Ocultar contraseña y medidor de fuerza.

function otroCodigo(img) {
  if (!img) return;
  const url = new URL(img.getAttribute('src'), location.href);
  url.searchParams.set('n', String(Date.now()));
  img.src = url.pathname.split('/').pop() + url.search;
  const campo = document.getElementById(img.id + '-r');
  if (campo) campo.value = '';
}

document.addEventListener('click', (e) => {
  const otro = e.target.closest?.('[data-captcha-otro]');
  if (otro) { otroCodigo(document.getElementById(otro.dataset.captchaOtro)); return; }
  const ver = e.target.closest?.('[data-ver-clave]');
  if (ver) {
    const campo = document.getElementById(ver.dataset.verClave);
    if (!campo) return;
    const mostrar = campo.type === 'password';
    campo.type = mostrar ? 'text' : 'password';
    ver.textContent = mostrar ? 'Ocultar' : 'Ver';
    ver.setAttribute('aria-pressed', String(mostrar));
  }
});

// Cada código sirve una vez: si el servidor contestó con error (la página no cambia), se pide uno nuevo.
document.addEventListener('necropolis:error', () => {
  document.querySelectorAll('.captcha-imagen').forEach(otroCodigo);
});

const NIVELES = ['', 'Débil', 'Regular', 'Buena', 'Fuerte'];
export function fuerza(clave) {
  if (!clave) return 0;
  let puntos = 0;
  if (clave.length >= 8) puntos++;
  if (clave.length >= 12) puntos++;
  if (/[a-z]/.test(clave) && /[A-Z]/.test(clave)) puntos++;
  if (/\d/.test(clave)) puntos++;
  if (/[^A-Za-z0-9]/.test(clave)) puntos++;
  if (clave.length < 8 || !/[A-Za-z]/.test(clave) || !/\d/.test(clave)) return 1;   // no cumple la regla mínima
  return Math.max(2, Math.min(4, puntos - 1));
}

document.addEventListener('input', (e) => {
  const campo = e.target;
  if (!campo.matches?.('input[data-fuerza]')) return;
  const salida = document.getElementById(campo.dataset.fuerza);
  if (!salida) return;
  const nivel = fuerza(campo.value);
  salida.dataset.nivel = String(nivel);
  salida.textContent = nivel === 0 ? '' : nivel === 1 ? 'Débil: usa 8 o más caracteres con letras y números' : 'Seguridad: ' + NIVELES[nivel];
});
