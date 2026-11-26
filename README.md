# NecroSpace

El MySpace gótico: una red social de música con mercado.
Proyecto de Portales Web de Edward Reyes y Yoel Moreno.

## Qué hay hecho
- **Portada** en 3D: cementerio con lápidas (una por zona), catedral, lycoris y luna con su fase real.
- **Cuentas**: registro, inicio y cierre de sesión con sesiones de PHP.
- **Perfiles**: perfil, muro, seguir, Top 8, visitas, tema y color. Editor fácil y editor con código (CSS y HTML propios, con stickers), como en MySpace.
- **Comunidad**: el feed social. Publicaciones con imagen, flores (likes), respuestas y la actividad de la comunidad (canciones, lives, anuncios, hilos), de toda la ciudad o solo de quien sigues.
- **Eventos**: un planeta Tierra en 3D (mapa de Natural Earth) con los conciertos que vienen; arcos desde Japón a cada ciudad. Botón Voy / Me interesa, charla de cada evento para organizarse y propuestas de los fans que aprueba un admin. Trae fechas reales ya anunciadas (Plastic Tree en CDMX el 28/03/2027, D'espairsRay, Versailles, BABYMETAL).
- **Mensajes**: mensajes directos entre dos personas, que llegan solos sin recargar; se pueden abrir desde un perfil, un asistente a un evento o un anuncio del bazar.
- **Notificaciones**: te avisa cuando te siguen, firman tu muro, le dan flor a lo tuyo, te responden o aprueban tu evento.
- **Bazar de fans** (dentro del Mercado): vendo / cambio / busco cheki, CDs, merch, ropa y revistas, gratis y sin tienda; el trato se cierra por mensaje.
- **Perfil**: ahora con honmei (integrante favorito), banda favorita, ciudad y los lives a los que va.
- **Música** (música): buscar canciones de Deezer en vivo mientras escribes, oír la muestra, invocarlas con un conjuro (la reseña) y dejarles flores.
- **Confesiones**: confesiones anónimas en velas que se apagan solas y se pueden avivar.
- **Foro**: foro por capítulos, con hilos y respuestas.
- **Tienda de temas**: comprar temas, insignias y velas con óbolos, y ponerlos en el perfil.
- **Mercado negro**: puestos y productos; quien tiene suscripción administra su puesto.
- **Moderación**: reportes y panel de admin.

Falta para la entrega final: pedidos y cobro con Mercado Pago en modo prueba.

## Cada zona es un lugar
Cada página abre con su propia escena 3D (three.js), igual que la portada:
- **Música**: un hechicero encapuchado con los ojos encendidos al fondo y tu mano de mago sosteniendo un conjuro; las canciones flotan alrededor como cartas que giran y cambian de portada.
- **Confesiones**: la nave por dentro, con vitrales, rayos de luna y una vela en el altar por cada confesión viva.
- **Foro**: un libro que flota abierto sobre un círculo de invocación, pasando sus hojas solo, entre estantes de libros.
- **Mercado negro**: un callejón de noche con puestos de madera, toldos a rayas, faroles y el nombre de cada tienda.
- **Tienda de temas**: vitrinas de cristal con las reliquias girando bajo focos.
- **Eventos**: planeta Tierra con costas de plata y semitono de fotocopia, pilares de luz por ciudad y cometas que viajan desde Japón.
- **Perfiles, Entrar y 404**: un mausoleo con el nombre grabado y puertas que se abren.

Y debajo, el contenido de cada zona con sus materiales:
- **Foro**: libro antiguo abierto, hojas de pergamino que se pasan en 3D, índice, letra capitular y pluma al escribir.
- **Música**: cartas de magia flotando sobre un círculo de invocación, con la portada girando como disco encantado; chispas de hechizo; al dejar una flor brota una lycoris.
- **Sin recargas**: los formularios se mandan por debajo (fetch) y solo cambia lo que cambió; la escena 3D sigue corriendo.
- **Adornos al azar**: vkei (cruz alada, ataúd, rosa negra, calavera con moño, mariposa tribal) y y2k (corazones y estrellas de cromo, destellos que titilan, pegatinas).
- **Confesiones**: vitral ojival que respira, altar de piedra, velas con humo y confesiones en papelitos.
- **Mercado negro**: toldo a rayas, faroles que se mecen y productos colgados de pinzas.
- **Tienda de temas**: vitrinas de terciopelo con reflejo de cristal, reliquias que flotan y monedas que giran.
- **Entrar**: arco de piedra que se abre y libro de registro.
- En todas: materiales (piedra, papel, cuero, madera, terciopelo), partículas propias de cada zona que huyen del puntero, y entradas animadas. Con "reducir movimiento" activado en el sistema, todo queda quieto.

## Cómo correrlo
Pasos completos en `docs/PASOS.md`. En corto:
1. Instala la base en Supabase (archivos de `supabase/`).
2. Copia `inc/config.ejemplo.php` como `inc/config.php` y pega ahí tu Project URL y tu Publishable key (ese archivo no se sube a Git).
3. En Windows con XAMPP, en la terminal dentro de la carpeta: `C:\xampp\php\php.exe -S localhost:8000` y abre http://localhost:8000.

## Dónde está cada cosa
- `*.php`: una página por archivo. Cada una lee la base, atiende sus formularios y arma su HTML.
- `inc/config.php` datos de Supabase · `inc/supabase.php` llamadas a la base, cuentas e imágenes con cURL · `inc/sesion.php` sesión, avisos y sello de formularios · `inc/vista.php` cabecera, pie y piezas que se repiten.
- `inc/musica.php` API de Deezer · `inc/eventos.php` ciudades del mapa, fechas y boletos · `inc/social.php` feed, bazar y notificaciones · `inc/mercado.php` e `inc/reportes.php` piezas de esas zonas.
- `buscar-cancion.php` y `mensajes-nuevos.php`: pequeños endpoints que responden JSON (búsqueda en vivo y mensajes en vivo).
- `css/base.css` colores y letras · `css/componentes.css` piezas · `css/luz.css` luz y sombras · `css/ambiente.css` materiales y movimiento de todo el sitio · `css/zonas/` lo de cada zona.
- `assets/texturas/` piedra, papel, cuero, madera y terciopelo (SVG generados, sin fotos).
- `js/escena.js` el cementerio 3D de la portada · `js/mundos.js` piezas 3D compartidas · `js/mundos/<zona>.js` la escena de cada zona · `js/luz.js` motor de luz · `js/extras.js` pétalos y fase de la luna · `js/codigo.js` filtro del HTML y CSS que escriben los usuarios · `js/pagina.js` detalles de todas las páginas · `js/ambiente.js` partículas de cada zona · `js/grimorio.js` pasar las hojas del libro.
- `supabase/`: los SQL de la base (29 tablas con RLS, más de 40 funciones) y el contenido demo.
- `tests/`: pruebas automáticas (ver abajo) · `.github/workflows/pruebas.yml`: GitHub las corre solas en cada push.

## Cómo se reparte el trabajo
- **PHP** hace todo lo importante: cuentas, sesiones, consultas, formularios y el HTML de cada página.
- **PostgreSQL (Supabase)** guarda los datos y decide los permisos: cada tabla tiene reglas (RLS) y los saldos, precios y estados solo cambian dentro de funciones de la base.
- **JavaScript** hace lo visual (escenas 3D, luz, partículas) y la experiencia sin recargas: manda los formularios con `fetch`, busca canciones en vivo y trae los mensajes nuevos cada pocos segundos. Si JavaScript falla, todo sigue funcionando con formularios normales.

## APIs gratuitas
Supabase (base de datos por API REST, cuentas con tokens JWT e imágenes), Deezer (búsqueda de canciones y muestras de 30 s) y el mapa del mundo de Natural Earth (dominio público) para el planeta de Eventos.

## Pruebas
| Qué | Cómo se corre | Qué revisa |
|---|---|---|
| PHP (16 pruebas) | `php tests/php/correr.php` | escape de HTML, redirecciones seguras, sello CSRF, colores, datos de Deezer, fechas, ciudades del mapa, sintaxis de todos los PHP |
| JavaScript (11 pruebas) | `npm install` y luego `npm test` | el filtro del HTML de los perfiles y el ayudante que arma elementos |
| En el navegador (12 pruebas) | abre `tests/navegador.html` con el sitio corriendo | el filtro de CSS y HTML con el motor real del navegador |
| De humo (15 páginas) | `php tests/php/humo.php http://localhost:8000` | que cada página responda bien y sin errores de PHP; sirve también con el sitio ya publicado |

En Windows con XAMPP, en lugar de `php` usa `C:\xampp\php\php.exe`. GitHub corre las de PHP y JavaScript solas en cada push (pestaña **Actions**).

## Seguridad
- La Secret key de Supabase no está en ningún archivo del proyecto.
- Todo texto escrito por usuarios se escapa con `htmlspecialchars` antes de mostrarse.
- Todos los formularios llevan un sello contra envíos falsos (CSRF).
- El token de la sesión vive en el servidor; al navegador solo le llega una cookie que JavaScript no puede leer.
- El CSS y HTML propios de los perfiles se filtran antes de mostrarse: sin scripts, formularios ni páginas incrustadas.
- Los mensajes directos solo los ven las dos personas de la conversación (lo decide la base con RLS), y hay freno contra spam (20 por minuto).
- `.htaccess` esconde `inc/`, `supabase/`, `docs/`, `tests/php` y los archivos de Git.

## Tecnologías y créditos
PHP 8, PostgreSQL en Supabase, HTML, CSS y JavaScript sin frameworks (módulos ES6); three.js para las escenas 3D; Git y GitHub Actions; jsdom para las pruebas de JS.
Imágenes decorativas (marcos, calaveras, cuervos, tramas y figuras de `assets/recortes/` y `assets/marcos/`): tomadas de Pinterest, sin fondo y pasadas a efecto fotocopia; los derechos son de sus autores.
Tipografías de Google Fonts: UnifrakturMaguntia, Grenze Gotisch, EB Garamond, IM Fell English, Jacquard 24 y Shippori Mincho B1.
