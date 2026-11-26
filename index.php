<?php
// Portada: un escritorio de los 2000. Cada sección es un ícono y lo importante
// (bienvenida, próximos lives, lo último de la Comunidad, perfiles nuevos) va en ventanas.
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/eventos.php';
require __DIR__ . '/inc/social.php';

$yo = yo();
$proximos = sb_leer('eventos', ['select' => 'id,banda,titulo,fecha,hora,lugar,ciudad,pais,asistentes_count', 'estado' => 'eq.aprobado', 'fecha' => 'gte.' . hoy_mx(), 'order' => 'fecha.asc', 'limit' => 3]);
$ultimo = array_slice(array_values(array_filter(sb_rpc('actividad', ['p_limite' => 20]) ?? [], fn($a) => true)), 0, 10);
$criptas = array_map('persona', sb_leer('usuarios', [
    'select' => 'username,perfiles(nombre_visible,avatar_path,epitafio)',
    'order' => 'creado_en.desc',
    'limit' => 8,
]));

// Íconos del escritorio: [archivo, nombre, japonés, imagen de assets/recortes/hueso/].
$iconos = [
    ['aquelarre.php', 'Comunidad', '集会', 'cuervos-volando'],
    ['perfiles.php', 'Perfiles', '名鑑', 'calavera-sol'],
    ['eventos.php', 'Conciertos', '公演', 'alas'],
    ['cementerio.php', 'Música', '音楽', 'notas-tinta'],
    ['grimorio.php', 'Foro', '掲示板', 'plumas'],
    ['mercado.php', 'Mercado', '市場', 'relicario-llave'],
    ['galeria.php', 'Galería', '写真', 'mariposas'],
    ['relicario.php', 'Temas', '装飾', 'corona-espinas'],
    ['biblioteca.php', 'Biblioteca', '書庫', 'clave-alada'],
    ['susurros.php', 'Susurros', '囁き', 'rama-cerezo'],
    ['salas.php', 'Salas de voz', '声', 'circulos-orbita'],
    [$yo ? 'mensajes.php' : 'entrar.php', $yo ? 'Mensajes' : 'Entrar', $yo ? '手紙' : '入口', 'telefonos'],
];

cabecera('', 'portada', ['portada', 'zonas', 'eventos', 'social', 'escritorio']);
?>
<section class="escritorio" aria-label="Escritorio de NecroSpace">

<nav class="iconos" aria-label="Secciones">
<?php foreach ($iconos as [$href, $nombre, $jp, $img]): ?>
<a class="icono" href="<?= e($href) ?>"><span class="icono-img"><img src="assets/recortes/hueso/<?= $img ?>.webp" alt="" width="56" height="56" loading="lazy"></span><span class="icono-nombre"><?= e($nombre) ?> <span lang="ja"><?= $jp ?></span></span></a>
<?php endforeach ?>
</nav>

<div class="ventanas">
<section class="ventana ventana-bienvenida" id="v-bienvenida" data-titulo="Bienvenida" aria-labelledby="titulo-sitio">
<div class="ventana-barra"><span class="ventana-nombre">necrospace.exe</span><span class="ventana-botones"><button type="button" data-ventana="minimizar" aria-label="Minimizar la bienvenida">_</button><button type="button" data-ventana="cerrar" aria-label="Cerrar la bienvenida">×</button></span></div>
<div class="ventana-cuerpo">
<span class="tategaki" aria-hidden="true">死者の都</span>
<div class="bienvenida-texto">
<span class="jp" aria-hidden="true">ネクロスペース</span>
<h1 id="titulo-sitio">NecroSpace</h1>
<p>La red social de los fans del visual kei en Latinoamérica: arma tu perfil, encuentra con quién ir al próximo live y cambia cheki con otros fans.</p>
<div id="acciones">
<?php if ($yo): ?>
<a class="boton" href="cripta.php?u=<?= rawurlencode($yo['username']) ?>">Ir a mi perfil</a>
<a class="boton boton-fantasma" href="editar-cripta.php">Decorarlo</a>
<?php else: ?>
<a class="boton" href="entrar.php">Crear mi perfil</a>
<a class="boton boton-fantasma" href="entrar.php#entrar">Entrar</a>
<?php endif ?>
</div>
<ol class="pasos">
<li><span class="paso-jp" aria-hidden="true">壱</span><strong>Arma tu perfil</strong><span>Tu perfil a la MySpace: tu banda, tu honmei, tu canción y tu propio CSS.</span></li>
<li><span class="paso-jp" aria-hidden="true">弐</span><strong>Encuentra tu live</strong><span>Mira qué banda viene a tu ciudad, márcalo y organízate con quien también va.</span></li>
<li><span class="paso-jp" aria-hidden="true">参</span><strong>Comparte y cambia</strong><span>Publica en la Comunidad, invoca canciones y vende o cambia cheki y discos en el bazar.</span></li>
</ol>
</div>
</div>
</section>

<section class="ventana ventana-lives" id="v-lives" data-titulo="Próximos lives" aria-labelledby="lives">
<div class="ventana-barra"><h2 id="lives" class="ventana-nombre">Próximos lives</h2><span class="ventana-botones"><button type="button" data-ventana="minimizar" aria-label="Minimizar próximos lives">_</button><button type="button" data-ventana="cerrar" aria-label="Cerrar próximos lives">×</button></span></div>
<div class="ventana-cuerpo">
<?php if ($proximos): ?>
<?php foreach ($proximos as $ev) echo boleto($ev, null, [], 'eventos.php'); ?>
<?php else: ?>
<p class="tenue">No hay lives anunciados todavía.</p>
<?php endif ?>
<p class="centro"><a class="boton boton-chico boton-fantasma" href="eventos.php">Ver todos los conciertos</a></p>
</div>
</section>

<section class="ventana ventana-comunidad" id="v-comunidad" data-titulo="Comunidad" aria-labelledby="ahora">
<div class="ventana-barra"><h2 id="ahora" class="ventana-nombre">Ahora en la Comunidad</h2><span class="ventana-botones"><button type="button" data-ventana="minimizar" aria-label="Minimizar la Comunidad">_</button><button type="button" data-ventana="cerrar" aria-label="Cerrar la Comunidad">×</button></span></div>
<div class="ventana-cuerpo feed feed-compacto">
<?php if ($ultimo): ?>
<?= pintar_actividad($ultimo, fn($a) => '<article class="entrada entrada-mini">' . quien_cuando($a, 'publicó') . '<a class="entrada-tarjeta" href="aquelarre.php#pub-' . (int) $a['id'] . '"><span>' . e(mb_strimwidth($a['texto'], 0, 140, '…')) . '</span></a></article>') ?>
<?php else: ?>
<p class="tenue">Todavía no hay nada. Publica lo primero.</p>
<?php endif ?>
<p class="centro"><a class="boton boton-chico boton-fantasma" href="aquelarre.php">Entrar a la Comunidad</a></p>
</div>
</section>

<section class="ventana ventana-perfiles" id="v-perfiles" data-titulo="Perfiles nuevos" aria-labelledby="nuevos">
<div class="ventana-barra"><h2 id="nuevos" class="ventana-nombre">Perfiles nuevos</h2><span class="ventana-botones"><button type="button" data-ventana="minimizar" aria-label="Minimizar perfiles nuevos">_</button><button type="button" data-ventana="cerrar" aria-label="Cerrar perfiles nuevos">×</button></span></div>
<div class="ventana-cuerpo"><div id="criptas">
<?php if (!$criptas): ?>
<?= estado('vacio', 'Todavía no vive nadie aquí. Sé la primera alma.', '<a class="boton" href="entrar.php">Crear mi perfil</a>') ?>
<?php endif ?>
<?php foreach ($criptas as $c): ?>
<a class="vecino" href="cripta.php?u=<?= rawurlencode($c['username']) ?>"><?= retrato($c, 'retrato-chico') ?><span class="vecino-nombre"><?= e($c['nombre_visible'] ?? $c['username']) ?></span></a>
<?php endforeach ?>
</div></div>
</section>
</div>

<div class="barra-tareas">
<button type="button" class="boton-inicio" aria-expanded="false" aria-controls="menu-inicio"><span lang="ja" aria-hidden="true">死</span> Inicio</button>
<ul class="menu-inicio" id="menu-inicio" hidden>
<?php foreach ($iconos as [$href, $nombre, $jp]): ?>
<li><a href="<?= e($href) ?>"><?= e($nombre) ?> <span lang="ja"><?= $jp ?></span></a></li>
<?php endforeach ?>
</ul>
<div class="tareas" aria-label="Ventanas abiertas"></div>
<time class="reloj" aria-hidden="true"></time>
</div>
</section>
<?php pie(['escritorio']);
