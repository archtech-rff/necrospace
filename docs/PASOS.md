# Pasos a mano

Lo que nadie puede hacer por ti: crear cuentas, copiar llaves y publicar. Va en el orden en que lo vas a necesitar.

## A. La base de datos en Supabase (unos 30 minutos)

1. Entra a https://supabase.com, crea una cuenta y un proyecto nuevo. Elige una región de Estados Unidos y guarda la contraseña de la base.
2. Abre **SQL Editor** y corre estos archivos de la carpeta `supabase/`, uno por uno y completos, en este orden:
   1. `01_esquema.sql`
   2. `02_semilla.sql`
   3. `04_codigo_propio.sql` (permite decorar el perfil con HTML y CSS)
   4. `06_social.sql` (mensajes, eventos con los conciertos reales ya anunciados, bazar de fans, Comunidad y notificaciones)
   5. `08_marcos.sql` (el marco que cada quien elige para su retrato)
   6. `10_puestos.sql` (cómo se ve cada local en la calle del Mercado)
   7. `11_pagos_prueba.sql` (la caja para pagar la suscripción y los óbolos con tarjeta de prueba)
   8. `03_verificar.sql` → deben salir 14 filas con ✔

   **Si ya tenías la base de antes** (con 01 a 06 corridos), solo corre `08_marcos.sql`, `10_puestos.sql` y `11_pagos_prueba.sql`. Si te faltaba el 06, corre `06_social.sql` y luego `08_marcos.sql`. No borra nada y se puede correr otra vez sin problema.
3. En **Authentication**, dentro de los proveedores de inicio de sesión, abre **Email** y apaga **Confirm email**. El correo integrado de Supabase solo manda 2 mensajes por hora, así que con la confirmación encendida casi nadie podría registrarse.
4. En **Settings → API Keys** copia dos datos: la **Project URL** y la **Publishable key** (empieza con `sb_publishable_`). La **Secret key** no se copia a ningún archivo del sitio.

Si algo sale mal y quieres empezar de cero: corre `00_reset.sql` y repite el paso 2.

## B. Correr el sitio en tu compu (Windows 10)

El sitio es PHP: necesita PHP 8.1 o más nuevo. Abrir los archivos con doble clic o con Live Server no funciona.

1. Instala XAMPP desde https://www.apachefriends.org (versión con PHP 8). Deja la carpeta por defecto: `C:\xampp`. No hace falta encender Apache ni MySQL.
2. Descomprime el zip y abre la carpeta `necropolis` en Visual Studio Code.
3. Abre `inc/config.php` y pega tu Project URL y tu Publishable key. (Si bajaste el proyecto de GitHub y no existe, copia `inc/config.ejemplo.php` con ese nombre.)
4. Abre `C:\xampp\php\php.ini` con el Bloc de notas y revisa que estas líneas NO empiecen con `;` (si lo tienen, bórralo y guarda):
   ```
   extension=curl
   extension=fileinfo
   extension=openssl
   ```
5. En VS Code abre la terminal (Ctrl + ñ, o menú Terminal → New Terminal) y escribe:
   ```
   C:\xampp\php\php.exe -S localhost:8000
   ```
6. Abre http://localhost:8000 en el navegador. Deja la terminal abierta mientras pruebas; se detiene con Ctrl+C.

Atajo opcional: agrega `C:\xampp\php` al PATH de Windows (Buscar → "variables de entorno" → Path → Nuevo) y desde entonces basta con `php -S localhost:8000`.

Si sale "No se pudo hablar con la base de datos": a PHP le faltan los certificados para HTTPS.
1. Descarga `cacert.pem` de https://curl.se/docs/caextract.html y guárdalo en `C:\xampp\php\extras\ssl\cacert.pem`.
2. En `php.ini` busca y deja así estas dos líneas (sin `;`):
   ```
   curl.cainfo="C:\xampp\php\extras\ssl\cacert.pem"
   openssl.cafile="C:\xampp\php\extras\ssl\cacert.pem"
   ```
3. Cierra la terminal con Ctrl+C y vuelve a arrancar el servidor.

## C. Contenido para la revisión

1. Crea tu cuenta en el sitio (y que Yoel cree la suya).
2. En el SQL Editor de Supabase corre `supabase/05_demo.sql`. Deja a la primera cuenta como admin con 500 óbolos y un puesto con productos, enciende velas y abre hilos en el Foro.
3. Corre también `supabase/07_demo_social.sql`: pone honmei y banda en las dos criptas, publicaciones en la Comunidad, anuncios en el bazar, que las dos cuentas van a Plastic Tree, la charla del evento y una conversación por mensaje.
4. En Música, invoca tres o cuatro canciones desde el buscador (los datos vienen de Deezer, por eso no van en el archivo demo).
5. Cierra sesión y vuelve a entrar para que se note que ya eres admin y vendedor. Arriba aparece un escudo que abre el panel de administrador.
6. ¿Otra cuenta necesita ser admin? Abre `supabase/09_hacer_admin.sql`, cambia `tu_usuario` por su nombre de usuario y córrelo; luego esa persona cierra sesión y vuelve a entrar.

## D. Publicarlo en internet (hosting gratis con PHP)

1. Crea una cuenta en https://www.infinityfree.com y un sitio nuevo con un subdominio gratis.
2. En su panel, elige la versión de PHP más nueva que ofrezca (8.1 o superior).
3. Abre el **File Manager** (o conéctate por FTP con FileZilla para Windows) y sube TODO el contenido de la carpeta `necropolis` dentro de la carpeta `htdocs`. Incluye los archivos `.htaccess` y `inc/config.php`. No hace falta subir `node_modules` ni la carpeta `.git`.
4. Activa el certificado SSL gratis desde el panel para que el sitio abra con https.
5. Entra a tu dirección y prueba: registro, cripta, Comunidad, Eventos, Mensajes y el Bazar.
6. Desde tu compu corre la prueba de humo contra el sitio publicado:
   ```
   C:\xampp\php\php.exe tests\php\humo.php https://TU-SITIO.infinityfreeapp.com
   ```
   Deben salir las 15 páginas con ✔.

Supabase se queda donde está: el hosting solo guarda los archivos PHP y ellos hablan con Supabase por internet.

## E. Antes de la revisión

- [ ] `03_verificar.sql` sale con 14 ✔
- [ ] El sitio abre en su dirección https desde el celular
- [ ] Hay contenido en todas las zonas (paso C)
- [ ] Un registro nuevo funciona de principio a fin
- [ ] Con dos cuentas (dos navegadores): un mensaje de una le llega a la otra sin recargar
- [ ] Propón un evento con una cuenta y apruébalo desde `admin.php` con la cuenta admin
- [ ] El código está en GitHub y la pestaña **Actions** sale en verde
- [ ] `php tests/php/correr.php` y `tests/navegador.html` salen todo en ✔
- [ ] Entra al sitio el día anterior: Supabase pausa los proyectos gratis tras una semana sin uso

## G. Subirlo a GitHub (unos 10 minutos)

El zip ya trae la carpeta `.git` con el historial. Solo falta mandarlo a GitHub:

1. Instala Git para Windows desde https://git-scm.com (todo con las opciones por defecto).
2. Crea una cuenta en https://github.com y un repositorio nuevo llamado `necropolis`, **vacío** (sin README ni .gitignore) y privado si quieren.
3. En la terminal de VS Code, dentro de la carpeta `necropolis`:
   ```
   git config --global user.name "Tu Nombre"
   git config --global user.email "el-correo-de-tu-github@ejemplo.com"
   git remote add origin https://github.com/TU-USUARIO/necropolis.git
   git push -u origin main
   ```
   La primera vez se abre una ventana para iniciar sesión en GitHub.
4. Agrega a Yoel: en el repositorio, **Settings → Collaborators → Add people**.
5. En la pestaña **Actions** verás correr las pruebas; deben salir en verde.

De aquí en adelante, cada cambio que hagan:
```
git add .
git commit -m "Qué cambiaste, en una línea"
git push
```
`inc/config.php` nunca se sube (está en `.gitignore`); cada quien tiene el suyo.

## F. Lo que queda para la entrega final

- Pedidos y cobro con Mercado Pago en modo prueba (suscripción de vendedor, paquetes de óbolos y compras en puestos). La base ya tiene todo listo; falta la parte de PHP que habla con Mercado Pago. Su token secreto irá en un archivo aparte que no se sube al repositorio.
- Elegir la canción de tu perfil desde el buscador de Deezer.
