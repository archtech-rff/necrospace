// Código propio del perfil (HTML y CSS escritos por el usuario, como en MySpace).
// TODO lo que escribe un usuario pasa por aquí antes de mostrarse: se limpia en el
// navegador de quien mira, así nadie puede meter scripts ni salirse de su perfil.

export const STICKERS = [
  'lycoris', 'ramo-lycoris', 'lycoris-blanca', 'lycoris-azul', 'rosa', 'pluma', 'ala-izquierda', 'ala-derecha',
  'cruz', 'corazon', 'cadena', 'murcielago', 'mariposa', 'luna', 'estrella', 'cd', 'encaje',
];

const RUTA_STICKERS = 'assets/stickers/';
const MAX_REGLAS = 400;
const MAX_LARGO = 20000; // igual que el tope de la base
const MAX_NODOS = 400;

// "sticker:lycoris" es el atajo para usar un sticker del sitio.
const atajos = (texto) => String(texto ?? '').replace(/sticker:([a-z-]+)/g, (todo, nombre) =>
  STICKERS.includes(nombre) ? `${RUTA_STICKERS}${nombre}.svg` : 'about:blank');

// Imágenes: stickers del sitio, fotos subidas a NecroSpace o direcciones https.
// Nada de data:, javascript: ni http sin candado.
function urlPermitida(url) {
  const limpia = String(url).trim();
  if (/^(\.\/)?assets\/stickers\/[a-z-]+\.svg$/.test(limpia)) return true;
  // Fotos subidas a NecroSpace: la dirección base la escribe PHP en la cabecera de la página.
  const base = document.querySelector('meta[name="media-base"]')?.content;
  if (base && limpia.startsWith(base) && !limpia.includes('..')) return true;
  return /^https:\/\/[^\s"'()<>\\]+$/i.test(limpia);
}

// ¿Esta declaración CSS es inofensiva?
function declaracionSegura(propiedad, valor) {
  const p = propiedad.toLowerCase();
  const v = valor.toLowerCase();
  if (/expression|javascript:|vbscript:|@import|behavior|-moz-binding|image-set|\\/.test(v)) return false;
  if (p === 'position' && /fixed|sticky/.test(v)) return false;   // nada que flote sobre el sitio
  if (p === 'behavior' || p === '-moz-binding') return false;
  const urls = [...valor.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gi)];
  if ((v.match(/url\(/g) ?? []).length !== urls.length) return false;
  return urls.every((u) => urlPermitida(u[2]));
}

function declaraciones(estilo) {
  const partes = [];
  for (let i = 0; i < estilo.length; i++) {
    const propiedad = estilo[i];
    const valor = estilo.getPropertyValue(propiedad);
    if (!declaracionSegura(propiedad, valor)) continue;
    partes.push(`${propiedad}:${valor}${estilo.getPropertyPriority(propiedad) ? ' !important' : ''}`);
  }
  return partes.join(';');
}

// Mete cada selector dentro del perfil: ".marco" → "#cripta .marco".
function encerrar(selector, ambito) {
  return selector.split(',').map((parte) => {
    let s = parte.trim().replace(/^(html|body|:root)\b\s*/gi, '').trim();
    if (s === '' || /^([#.]cripta|\*)$/i.test(s)) return s === '*' ? `${ambito} *` : ambito;
    s = s.replace(/^[#.]cripta\s+/i, '');
    return `${ambito} ${s}`;
  }).join(',');
}

// CSS del usuario → CSS seguro, que solo afecta a lo que está dentro de `ambito`.
export function cssSeguro(css, ambito = '#cripta') {
  const fuente = atajos(css).slice(0, MAX_LARGO);
  if (!fuente.trim()) return '';
  // El navegador lo interpreta en un documento aparte; de ahí se lee ya normalizado.
  const aparte = document.implementation.createHTMLDocument('');
  const etiqueta = aparte.createElement('style');
  etiqueta.textContent = fuente;
  aparte.head.append(etiqueta);
  const reglas = etiqueta.sheet ? [...etiqueta.sheet.cssRules] : [];

  let cuenta = 0;
  const convertir = (lista) => lista.map((regla) => {
    if (++cuenta > MAX_REGLAS) return '';
    const tipo = regla.constructor.name;
    if (tipo === 'CSSStyleRule') {
      const cuerpo = declaraciones(regla.style);
      return cuerpo ? `${encerrar(regla.selectorText, ambito)}{${cuerpo}}` : '';
    }
    if (tipo === 'CSSMediaRule') {
      return `@media ${regla.conditionText}{${convertir([...regla.cssRules])}}`;
    }
    // Animaciones propias: su nombre debe empezar con "mia-" para no pisar las del sitio.
    if (tipo === 'CSSKeyframesRule' && /^mia-[a-z0-9-]+$/i.test(regla.name)) {
      const pasos = [...regla.cssRules].map((paso) => `${paso.keyText}{${declaraciones(paso.style)}}`).join('');
      return `@keyframes ${regla.name}{${pasos}}`;
    }
    return ''; // @import, @font-face y lo demás no pasan
  }).join('\n');

  const salida = convertir(reglas);
  // Candado: pase lo que pase, el perfil no se sale de su caja ni tapa el resto del sitio.
  const candado = `html body ${ambito}${ambito}{position:relative !important;overflow:clip !important;contain:paint !important;isolation:isolate !important}`;
  return `${salida}\n${candado}`;
}

// ── HTML ────────────────────────────────────────────────────────────────────
const ETIQUETAS = new Set(['div', 'span', 'p', 'br', 'hr', 'b', 'strong', 'i', 'em', 'u', 's', 'small', 'big', 'center',
  'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'marquee', 'font', 'img', 'a']);
const PROHIBIDAS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'link', 'meta',
  'base', 'form', 'input', 'button', 'textarea', 'select', 'video', 'audio', 'noscript', 'title', 'head']);
const ATRIBUTOS = {
  '*': ['class', 'title'],
  img: ['alt', 'width', 'height'],
  font: ['color', 'size'],
  marquee: ['direction', 'scrollamount', 'behavior'],
};

// HTML del usuario → nodos limpios, listos para insertarse.
export function limpiarHtml(html) {
  const origen = new DOMParser().parseFromString(atajos(html).slice(0, MAX_LARGO), 'text/html');
  const salida = document.createDocumentFragment();
  let cuenta = 0;

  const copiar = (nodo, destino) => {
    for (const hijo of nodo.childNodes) {
      if (++cuenta > MAX_NODOS) return;
      if (hijo.nodeType === Node.TEXT_NODE) {
        destino.append(document.createTextNode(hijo.textContent));
        continue;
      }
      if (hijo.nodeType !== Node.ELEMENT_NODE) continue;
      const etiqueta = hijo.tagName.toLowerCase();
      if (PROHIBIDAS.has(etiqueta)) continue;                 // fuera, con todo y contenido
      if (!ETIQUETAS.has(etiqueta)) { copiar(hijo, destino); continue; } // desconocida: solo su texto

      const limpio = document.createElement(etiqueta);
      for (const nombre of [...ATRIBUTOS['*'], ...(ATRIBUTOS[etiqueta] ?? [])]) {
        const valor = hijo.getAttribute(nombre);
        if (valor !== null && valor.length <= 200) limpio.setAttribute(nombre, valor);
      }
      if (hijo.hasAttribute('style')) {
        const cuerpo = declaraciones(hijo.style);
        if (cuerpo) limpio.setAttribute('style', cuerpo);
      }
      if (etiqueta === 'img') {
        const src = hijo.getAttribute('src') ?? '';
        if (!urlPermitida(src)) continue;                     // imagen de fuera: no entra
        limpio.setAttribute('src', src);
        limpio.setAttribute('loading', 'lazy');
        if (!limpio.hasAttribute('alt')) limpio.setAttribute('alt', '');
      }
      if (etiqueta === 'a') {
        const href = hijo.getAttribute('href') ?? '';
        if (/^https?:\/\//i.test(href)) {
          limpio.setAttribute('href', href);
          limpio.setAttribute('rel', 'noopener noreferrer nofollow');
          limpio.setAttribute('target', '_blank');
        }
      }
      copiar(hijo, limpio);
      destino.append(limpio);
    }
  };
  copiar(origen.body, salida);
  return salida;
}

// Aplica el CSS propio a la página, encerrado en `ambito` (reemplaza el anterior).
//   aplicarCss(texto, '#cripta')         en el perfil
//   aplicarCss(texto, '.vista-codigo')   en la vista previa del editor
export function aplicarCss(css, ambito) {
  const id = 'css-propio-' + ambito.replace(/[^a-z0-9]/gi, '');
  document.getElementById(id)?.remove();
  const seguro = cssSeguro(css, ambito);
  if (!seguro) return;
  const etiqueta = document.createElement('style');
  etiqueta.id = id;
  etiqueta.textContent = seguro;
  document.head.append(etiqueta);
}
