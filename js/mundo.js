// Arranca la escena 3D de la zona: <canvas data-mundo="capilla">.
// Cada escena vive en js/mundos/<zona>.js y recibe los datos de la página.
// En celular o equipos modestos no se arranca el 3D: se queda el fondo pintado (más fluido).
const ligero = matchMedia('(max-width: 900px), (pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 2;
const lienzo = ligero ? null : document.querySelector('canvas[data-mundo]');
if (ligero) document.body.classList.add('sin-mundo');
if (lienzo) {
  const datos = JSON.parse(document.getElementById('mundo-datos')?.textContent || '{}');
  // Las letras de la escena usan las fuentes del sitio: esperar a que carguen.
  const fuentes = Promise.all(['400 96px "UnifrakturMaguntia"', '800 40px "Shippori Mincho B1"', '400 40px "IM Fell English"']
    .map((f) => document.fonts.load(f).catch(() => null)));
  fuentes
    .then(() => import(`./mundos/${lienzo.dataset.mundo}.js`))
    .then(({ crear }) => crear(lienzo, datos))
    .then((listo) => { if (listo) document.body.classList.add('con-mundo'); })
    .catch((error) => console.warn('La escena 3D no arrancó:', error));
}
