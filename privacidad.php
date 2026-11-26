<?php
// Aviso de privacidad: qué datos se guardan, para qué y cómo ejercer los derechos ARCO.
require __DIR__ . '/inc/vista.php';
describir('Aviso de privacidad de NecroSpace: qué datos guardamos, para qué los usamos y cómo pedir que se borren.');
cabecera('Aviso de privacidad', '', ['portada', 'zonas']);
zona_cabeza('秘', 'Aviso de privacidad', 'Última actualización: 27 de noviembre de 2026.');
?>
<article class="marco legal" data-sombra>
<div class="marco-cuerpo">
<p><strong>NecroSpace</strong> es un proyecto escolar de la materia Portales Web (CECyT 3, IPN), hecho por Edward Reyes y Yoel Moreno, que son los responsables de los datos que aquí se guardan. Este aviso sigue la Ley Federal de Protección de Datos Personales en Posesión de los Particulares.</p>

<h2>Qué datos guardamos</h2>
<ul>
<li><strong>De tu cuenta:</strong> correo, nombre de usuario, nombre visible y contraseña. La contraseña la guarda Supabase cifrada con bcrypt: nadie puede leerla, ni nosotros.</li>
<li><strong>De tu perfil:</strong> lo que tú decidas poner: foto, portada, bio, banda favorita, ciudad, canción y tu código HTML/CSS.</li>
<li><strong>De lo que haces:</strong> publicaciones, mensajes, canciones, fotos, grabaciones, a qué conciertos vas, a quién sigues y los reportes que mandas o recibes.</li>
<li><strong>De tu sesión:</strong> cuándo entraste, desde qué navegador y la última vez que estuviste activo (para mostrar "en línea" y para tu seguridad).</li>
</ul>
<p>No pedimos datos sensibles (salud, religión, datos bancarios). En la caja de pago de prueba no se guarda ningún número de tarjeta.</p>

<h2>Para qué los usamos</h2>
<ul>
<li>Para que funcione la red social: tu perfil, mensajes, llamadas, conciertos y mercado.</li>
<li>Para cuidar la comunidad: revisar reportes, evitar spam y sancionar a quien rompa las reglas.</li>
<li>No vendemos ni compartimos tus datos con nadie para publicidad.</li>
</ul>

<h2>Quién más los ve</h2>
<ul>
<li><strong>Supabase</strong> guarda la base de datos y los archivos. <strong>InfinityFree</strong> hospeda la página.</li>
<li>Las llamadas van directo entre los dos navegadores; si la red no lo permite, pasan cifradas por un servidor de <strong>Metered</strong> que no las guarda.</li>
<li>Lo que publicas en tu perfil, Comunidad o Galería lo ve cualquiera. Tus mensajes solo los ven las personas de la conversación.</li>
</ul>

<h2>Tus derechos (ARCO)</h2>
<ul>
<li><strong>Acceso y rectificación:</strong> ves y cambias tus datos en <a href="editar-cripta.php">Editar perfil</a> y <a href="cuenta.php">Mi cuenta</a>.</li>
<li><strong>Cancelación:</strong> en <a href="cuenta.php#borrar">Mi cuenta → Borrar mi cuenta</a> se borra todo al momento.</li>
<li><strong>Oposición:</strong> puedes dejar de usar el sitio y borrar tu cuenta cuando quieras.</li>
</ul>

<h2>Cookies</h2>
<p>Solo usamos una cookie para mantener tu sesión iniciada. No usamos cookies de publicidad ni de rastreo.</p>
</div>
</article>
<?php pie();
