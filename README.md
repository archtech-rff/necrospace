# NecroSpace 死者の都

Red social para fans del visual kei en Latinoamérica, con estética MySpace + vkei + Y2K fotocopiada.
Proyecto de Portales Web de **Edward Reyes** y **Yoel Moreno**.

**En línea:** https://necrospace.42web.io · **Stack:** PHP 8 + Supabase (PostgreSQL, Auth JWT, Storage) + JavaScript ES6 (módulos) · hosting en InfinityFree.

## Zonas
| Zona | Qué se hace ahí |
|---|---|
| **Inicio** | Escritorio Y2K con íconos a cada zona y ventanas con lo nuevo. |
| **Comunidad** 集会 | Feed: publicaciones con imagen, flores (likes), respuestas y actividad de toda la ciudad o de quien sigues. |
| **Perfiles** 名鑑 | Directorio en collage (chekis) con búsqueda por nombre, banda, honmei y ciudad. Cada perfil se edita fácil o **con HTML/CSS propio, como MySpace** (filtrado por seguridad), con muro, Top 8 y canción. |
| **Conciertos** 公演 | Planeta 3D con más de 100 fechas reales, botones por banda, filtros por región y país, **buscador en internet** (Ticketmaster y MusicBrainz) que agrega fechas nuevas al mapa, "Voy / Me interesa" y charla por evento. |
| **Música** 音楽 | Explorar: listas de éxitos, artistas de la escena y **página de cada artista** (lo más escuchado con muestra, discografía, parecidos y sus conciertos). Invoca canciones con una reseña y déjales flores. **Ranking semanal estilo Oricon** con flechas ↑↓ y NEW. |
| **Escenario** 舞台 | Artistas de la comunidad suben sus propias grabaciones (subida directa a Supabase Storage con URL firmada) y cualquiera las escucha. |
| **Foro** 掲示板 | Libro que se hojea sin recargar, por capítulos, con hilos y respuestas. |
| **Mercado** 市場 | Calle de puestos que cada vendedor decora; productos por categoría. Bazar de fans gratis (vendo / cambio / busco). Suscripción de vendedor y paquetes de óbolos con **pago de prueba**. |
| **Galería** 写真 | Muro de fotos: outfits, cheki, lives y fanart, y **cabina de purikura** (cámara o foto, marcos vkei, filtros, stickers y letras) que cuelga la foto aquí o la pone de perfil. |
| **Temas** 装飾 | Temas, insignias y velas con óbolos, y **stickers creados por la comunidad** (gratis). |
| **Biblioteca** 書庫 | Busca libros (Open Library), arma tu estante (quiero / leyendo / leído) y mira qué lee la escena. |
| **Susurros** 囁き | Frases de la gente flotando por la pantalla; se agarran para leerlas y se avientan. |
| **Mensajes** 手紙 | Chat privado en vivo con emojis propios, **llamadas de voz y videollamadas** (WebRTC) que siguen en una ventanita mientras navegas. Como MSN: **zumbido**, avisos de mensajes nuevos en cualquier página, kaomoji y **estado** ("♪ Escuchando…"). |
| **Salas de voz** 声 | Salas creadas por usuarios para platicar, escuchar música, jugar o estudiar juntos (hasta 8 personas). |
| **Mi cuenta** 鍵 | Sesión activa, último acceso, cambio de contraseña, **recuperar contraseña por correo**, cerrar sesión en todos lados, avisos de moderación y **borrar mi cuenta**. Captcha propio al entrar y registrarse. **Aviso de privacidad** y **términos de uso**. |
| **Administración** 番人 | Usuarios con quién está en línea y cuántos reportes tiene; **mini perfil** para editar, dar óbolos, avisar, silenciar, banear o borrar; reportes, eventos, puestos, bitácora **gráficas de actividad** y pestaña **Base de datos** (tablas y consola SQL de solo lectura). |

## Cómo correrlo
Pasos completos en `docs/PASOS.md`. En corto:
1. Instala la base en Supabase (archivos de `supabase/`).
2. Copia `inc/config.ejemplo.php` como `inc/config.php` y pega ahí tu Project URL y tu Publishable key (ese archivo no se sube a Git).
3. En Windows con XAMPP, en la terminal dentro de la carpeta: `C:\xampp\php\php.exe -S localhost:8000` y abre http://localhost:8000.

## Dónde está cada cosa
- `*.php`: una página por archivo. Cada una lee la base, atiende sus formularios y arma su HTML.
- `inc/config.php` datos de Supabase · `inc/supabase.php` llamadas a la base, cuentas e imágenes con cURL · `inc/sesion.php` sesión, avisos y sello de formularios · `inc/vista.php` cabecera, pie y piezas que se repiten.
- `inc/musica.php` Deezer, iTunes y MusicBrainz · `inc/libros.php` Open Library · `inc/eventos.php` ciudades del mapa, fechas y boletos · `inc/social.php` feed, bazar y notificaciones · `inc/mercado.php` e `inc/reportes.php` piezas de esas zonas.
- Endpoints JSON: `buscar-cancion.php` (búsqueda en vivo), `mensajes-nuevos.php` (chat en vivo), `cancion-extra.php` (datos de otras APIs), `llamada.php` (llamadas).
- `js/voz.js` llamadas y salas de voz (WebRTC) · `js/timbre.js` llamadas entrantes · `js/flotante.js` la llamada en ventanita mientras navegas · `js/conciertos.js` buscador de conciertos en internet · `js/musica.js` muestras de 30 s · `js/salas.js`, `js/susurros.js`, `js/biblioteca.js`, `js/escenario.js` sus zonas.
- `css/base.css` colores y letras · `css/componentes.css` piezas · `css/luz.css` luz y sombras · `css/ambiente.css` materiales y movimiento de todo el sitio · `css/zonas/` lo de cada zona.
- `assets/texturas/` piedra, papel, cuero, madera y terciopelo (generadas, sin fotos).
- `js/escena.js` el cementerio 3D de la portada · `js/mundos.js` piezas 3D compartidas · `js/mundos/<zona>.js` la escena de cada zona · `js/luz.js` motor de luz · `js/extras.js` pétalos y fase de la luna · `js/codigo.js` filtro del HTML y CSS que escriben los usuarios · `js/pagina.js` detalles de todas las páginas · `js/ambiente.js` partículas de cada zona · `js/grimorio.js` pasar las hojas del libro.
- `supabase/`: los SQL de la base, del `01` al `19` en orden (`16` panel de admin, `17` más conciertos, `18` gráficas y borrar mi cuenta, `19` estado MSN y ranking) (tablas con RLS, funciones y contenido demo).
- `tests/`: pruebas automáticas (ver abajo) · `.github/workflows/pruebas.yml`: GitHub las corre solas en cada push.

## Cómo se reparte el trabajo
- **PHP** hace todo lo importante: cuentas, sesiones, consultas, formularios y el HTML de cada página.
- **PostgreSQL (Supabase)** guarda los datos y decide los permisos: cada tabla tiene reglas (RLS) y los saldos, precios y estados solo cambian dentro de funciones de la base.
- **JavaScript** hace lo visual (escenas 3D, luz, partículas) y la experiencia sin recargas: manda los formularios con `fetch`, busca canciones en vivo y trae los mensajes nuevos cada pocos segundos. Si JavaScript falla, todo sigue funcionando con formularios normales.

## APIs y servicios externos (gratuitos)
- **Supabase**: base de datos por API REST, cuentas con tokens JWT, imágenes y audios (Storage).
- **Deezer**: búsqueda de canciones, portadas y muestras de 30 s.
- **Ticketmaster Discovery** (llave gratis) y **MusicBrainz**: conciertos de cualquier banda · **Open-Meteo**: coordenadas de ciudades.
- **iTunes Search** y **MusicBrainz**: año, género, país del artista y enlaces para escuchar completo.
- **Open Library**: búsqueda de libros, portadas y estantes por tema.
- **MET Norway**: fase de la luna · **Natural Earth**: mapa del mundo (dominio público).
- **WebRTC** con servidores STUN/TURN (Metered) para llamadas y salas de voz.

## Pruebas
| Qué | Cómo se corre | Qué revisa |
|---|---|---|
| PHP (16 pruebas) | `php tests/php/correr.php` | escape de HTML, redirecciones seguras, sello CSRF, colores, datos de Deezer, fechas, ciudades del mapa, sintaxis de todos los PHP |
| JavaScript con **Jest** (16 pruebas) | `npm install` y luego `npm test` | el filtro del HTML de los perfiles, el ayudante que arma elementos y el medidor de contraseñas (con jsdom) |
| En el navegador (12 pruebas) | abre `tests/navegador.html` con el sitio corriendo | el filtro de CSS y HTML con el motor real del navegador |
| De humo (15 páginas) | `php tests/php/humo.php http://localhost:8000` | que cada página responda bien y sin errores de PHP; sirve también con el sitio ya publicado |

En Windows con XAMPP, en lugar de `php` usa `C:\xampp\php\php.exe`. GitHub corre las de PHP y JavaScript solas en cada push (pestaña **Actions**).

## Seguridad
- La Secret key de Supabase no está en ningún archivo del proyecto.
- Todo texto escrito por usuarios se escapa con `htmlspecialchars` antes de mostrarse.
- Todos los formularios llevan un sello contra envíos falsos (CSRF).
- Captcha propio (imagen generada con GD en `captcha.php`, de un solo uso) y trampa para bots al crear cuenta y al entrar; 5 intentos fallidos bloquean 5 minutos.
- Contraseñas de 8+ caracteres con letras y números; **Mi cuenta** (`cuenta.php`) muestra la sesión activa, último acceso y dispositivo, y permite cambiar la contraseña (pide la actual) o cerrar sesión en todos los dispositivos.
- El token de la sesión vive en el servidor; al navegador solo le llega una cookie que JavaScript no puede leer.
- El CSS y HTML propios de los perfiles se filtran antes de mostrarse: sin scripts, formularios ni páginas incrustadas.
- Los mensajes directos solo los ven las dos personas de la conversación (lo decide la base con RLS), y hay freno contra spam (20 por minuto).
- Subidas revisadas por tipo real de archivo y tamaño; cada quien solo escribe en su carpeta de Storage. Límites diarios para susurros, salas, grabaciones y stickers.
- Las llamadas usan una clave secreta por sala o llamada que solo reparte el servidor a quien tiene permiso.
- `.htaccess` esconde `inc/`, `supabase/`, `docs/`, `tests/php` y los archivos de Git.

## Tecnologías y créditos
PHP 8, PostgreSQL en Supabase, HTML5 semántico, CSS (Grid y Flexbox, responsive) y JavaScript sin frameworks (módulos ES6, fetch, WebRTC); three.js para las escenas 3D; Git y GitHub Actions; Jest y jsdom para las pruebas de JS.
Imágenes decorativas (marcos, calaveras, cuervos, tramas y figuras de `assets/recortes/` y `assets/marcos/`): tomadas de Pinterest, sin fondo y pasadas a efecto fotocopia; los derechos son de sus autores.
Tipografías de Google Fonts: UnifrakturMaguntia, Grenze Gotisch, EB Garamond, IM Fell English, Jacquard 24 y Shippori Mincho B1.
