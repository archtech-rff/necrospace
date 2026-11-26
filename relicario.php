<?php
// Tienda de temas: lo que se compra con óbolos. Temas para el perfil, insignias y stickers de la comunidad.
require __DIR__ . '/inc/vista.php';

$yo = yo();

if (es_post()) {
    if (!$yo) redirigir('entrar.php?volver=relicario.php#entrar');
    $id = (int) campo('reliquia');
    $sticker = (int) campo('sticker');
    switch (campo('accion')) {
        case 'crear-sticker':
            intentar(function () use ($yo) {
                $nombre = campo('nombre');
                if (mb_strlen($nombre) < 2 || mb_strlen($nombre) > 40) throw new ErrorSupabase('El nombre del sticker lleva entre 2 y 40 caracteres.');
                $ruta = sb_subir_imagen('imagen', 'sticker', $yo['id']);
                if (!$ruta) throw new ErrorSupabase('Elige la imagen de tu sticker (PNG o WEBP con fondo transparente se ven mejor; máximo 2 MB).');
                sb_insertar('stickers_comunidad', ['nombre' => $nombre, 'imagen_path' => $ruta], false);
            }, 'Tu sticker ya está en el catálogo. También está en la paleta de tu editor de perfil.');
            redirigir('relicario.php#comunidad');
        case 'conseguir-sticker':
            intentar(fn() => sb_insertar('stickers_mios', ['sticker_id' => $sticker], false), 'Sticker guardado. Úsalo desde Editar perfil → Con código.');
            redirigir('relicario.php#comunidad');
        case 'soltar-sticker':
            intentar(fn() => sb_borrar('stickers_mios', ['sticker_id' => 'eq.' . $sticker, 'usuario_id' => 'eq.' . $yo['id']]), 'Sticker quitado de tu paleta.');
            redirigir('relicario.php#comunidad');
        case 'borrar-sticker':
            intentar(fn() => sb_borrar('stickers_comunidad', ['id' => 'eq.' . $sticker]), 'Sticker borrado del catálogo.');
            redirigir('relicario.php#comunidad');
        case 'comprar':
            intentar(fn() => sb_rpc('comprar_reliquia', ['p_reliquia_id' => $id]), 'Reliquia conseguida. Ya es tuya.');
            break;
        case 'equipar':   // tipo: 'tema' o 'insignia'
            intentar(fn() => sb_rpc('equipar_reliquia', ['p_tipo' => campo('tipo'), 'p_reliquia_id' => $id]), 'Puesta en tu perfil.');
            break;
        case 'quitar':
            intentar(fn() => sb_rpc('equipar_reliquia', ['p_tipo' => campo('tipo'), 'p_reliquia_id' => null]), 'Quitada de tu perfil.');
            break;
    }
    redirigir('relicario.php');
}

$reliquias = sb_leer('reliquias', ['select' => 'id,slug,nombre,descripcion,tipo,precio_obolos,datos', 'activa' => 'eq.true', 'order' => 'precio_obolos.asc,id.asc']);
$mias = [];
$puesto = ['tema' => null, 'insignia' => null];
if ($yo) {
    $mias = array_column(sb_leer('inventario', ['select' => 'reliquia_id', 'usuario_id' => 'eq.' . $yo['id']]), 'reliquia_id');
    $perfil = sb_uno('perfiles', ['select' => 'tema_id,insignia_id', 'usuario_id' => 'eq.' . $yo['id']]);
    $puesto = ['tema' => $perfil['tema_id'] ?? null, 'insignia' => $perfil['insignia_id'] ?? null];
}

// Stickers creados por la comunidad (15_stickers_comunidad.sql)
$stickers = null;
$misStickers = [];
try {
    $stickers = sb_leer('stickers_comunidad', ['select' => 'id,nombre,imagen_path,usos,creado_en,autor_id,autor:usuarios!stickers_comunidad_autor_id_fkey(username,perfiles(nombre_visible))', 'order' => 'creado_en.desc', 'limit' => 120]);
    if ($yo) $misStickers = array_column(sb_leer('stickers_mios', ['select' => 'sticker_id', 'usuario_id' => 'eq.' . $yo['id']]), 'sticker_id');
} catch (ErrorSupabase) {
    $stickers = null;   // falta correr el SQL
}
$esAdmin = $yo && ($yo['rol'] ?? '') === 'admin';

$secciones = [
    'tema' => ['Temas de perfil', 'Cambian todos los colores de tu perfil.'],
    'insignia' => ['Insignias', 'Aparecen bajo tu nombre.'],
];

cabecera('Tienda de temas', 'relicario', ['portada', 'zonas', 'relicario']);
// La escena muestra hasta siete reliquias: primero las que ya tienes.
$enVitrina = array_values(array_filter($reliquias, fn($r) => $r['tipo'] !== 'vela'));   // las velas eran de Confesiones, que ya no está
usort($enVitrina, fn($a, $b) => (int) in_array($b['id'], $mias, true) <=> (int) in_array($a['id'], $mias, true));
$enVitrina = array_map(fn($r) => ['id' => $r['id'], 'tipo' => $r['tipo'], 'colores' => array_values(array_filter($r['datos']['vars'] ?? [], 'es_color')), 'color' => $r['datos']['color'] ?? null], array_slice($enVitrina, 0, 7));
escena_zona('relicario', '装飾', 'Tienda de temas', 'Cambia tus óbolos por reliquias: temas para tu perfil, insignias y stickers de la comunidad.', ['reliquias' => $enVitrina], 'Toca una vitrina para ver esa reliquia.');
?>
<section class="marco bolsa" data-sombra>
<h2 class="marco-titulo">Tu bolsa</h2>
<div class="marco-cuerpo">
<?php if ($yo): ?>
<div class="relicario-bolsa"><span class="monedas" aria-hidden="true"><i></i><i></i><i></i></span><div><p class="contador"><?= (int) $yo['obolos'] ?></p>
<p class="tenue">óbolos. <a href="pago.php">Conseguir más</a></p></div></div>
<?php else: ?>
<p>Al crear tu perfil recibes 50 óbolos de bienvenida.</p>
<p><a class="boton" href="entrar.php?volver=relicario.php">Crear mi perfil</a></p>
<?php endif ?>
</div>
</section>

<div class="relicario-sala">
<?php foreach ($secciones as $tipo => [$titulo, $texto]): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo"><?= $titulo ?></h2>
<div class="marco-cuerpo">
<p class="tenue"><?= $texto ?></p>
<div class="reliquias">
<?php foreach ($reliquias as $r): if ($r['tipo'] !== $tipo) continue;
    $gratis = (int) $r['precio_obolos'] === 0;
    $tengo = $gratis || in_array($r['id'], $mias, true);
    $esPuesta = $tipo !== 'vela' && $puesto[$tipo] === $r['id'];
    $vars = $r['datos']['vars'] ?? []; ?>
<article class="reliquia<?= $esPuesta ? ' reliquia-puesta' : '' ?>" id="reliquia-<?= (int) $r['id'] ?>">
<?php if ($tipo === 'tema'): ?>
<span class="muestra" aria-hidden="true"><?php foreach (['--fondo', '--superficie', '--acento', '--acento-vivo', '--texto'] as $v): ?><i style="background:<?= es_color($vars[$v] ?? null) ? $vars[$v] : 'var(' . $v . ')' ?>"></i><?php endforeach ?></span>
<?php elseif ($tipo === 'vela'): ?>
<span class="vela" aria-hidden="true" style="--alto:54px;<?= es_color($r['datos']['color'] ?? null) ? '--cera:' . $r['datos']['color'] . ';' : '' ?><?= es_color($r['datos']['llama'] ?? null) ? '--llama-color:' . $r['datos']['llama'] . ';' : '' ?>"><span class="llama" data-luz="0.5"></span><span class="mecha"></span><span class="cera"></span></span>
<?php else: ?>
<span class="sello" aria-hidden="true">✠</span>
<?php endif ?>
<h3><?= e($r['nombre']) ?></h3>
<p class="tenue"><?= e($r['descripcion']) ?></p>
<p class="reliquia-precio"><?= $gratis ? 'Gratis' : (int) $r['precio_obolos'] . ' óbolos' ?><?= $tengo && !$gratis ? ' · ya es tuya' : '' ?></p>
<?php if (!$yo): ?>
<?php elseif (!$tengo && $yo['obolos'] < $r['precio_obolos']): ?>
<p class="tenue">Te faltan <?= (int) $r['precio_obolos'] - (int) $yo['obolos'] ?> óbolos.</p>
<?php elseif (!$tengo): ?>
<form method="post" data-confirmar="¿Cambiar <?= (int) $r['precio_obolos'] ?> óbolos por <?= e($r['nombre']) ?>?"><?= campo_sello() ?><input type="hidden" name="accion" value="comprar"><input type="hidden" name="reliquia" value="<?= (int) $r['id'] ?>"><button type="submit" class="boton boton-chico">Conseguir</button></form>
<?php elseif ($tipo === 'vela'): ?>
<a class="boton boton-chico boton-fantasma" href="capilla.php">Usarla en Confesiones</a>
<?php elseif ($esPuesta): ?>
<form method="post"><?= campo_sello() ?><input type="hidden" name="accion" value="quitar"><input type="hidden" name="tipo" value="<?= $tipo ?>"><button type="submit" class="boton boton-chico boton-fantasma">Quitar de mi perfil</button></form>
<?php else: ?>
<form method="post"><?= campo_sello() ?><input type="hidden" name="accion" value="equipar"><input type="hidden" name="tipo" value="<?= $tipo ?>"><input type="hidden" name="reliquia" value="<?= (int) $r['id'] ?>"><button type="submit" class="boton boton-chico">Poner en mi perfil</button></form>
<?php endif ?>
</article>
<?php endforeach ?>
</div>
</div>
</section>
<?php endforeach ?>
</div>

<?php if ($stickers !== null): ?>
<section class="comunidad-stickers" id="comunidad" aria-labelledby="t-comunidad">
<header class="comunidad-cabeza">
<h2 id="t-comunidad" class="comunidad-titulo"><span class="jp" aria-hidden="true">手作り</span>Creados por la comunidad</h2>
<p class="tenue">Stickers que hizo la gente de NecroSpace. Son gratis: consíguelos y aparecen en la paleta de tu editor de perfil.</p>
</header>

<?php if ($yo): ?>
<details class="marco crear-sticker"<?= $stickers ? '' : ' open' ?>>
<summary class="marco-titulo">Crear un sticker</summary>
<div class="marco-cuerpo">
<form method="post" action="relicario.php" enctype="multipart/form-data" class="formulario crear-sticker-form">
<?= campo_sello() ?><input type="hidden" name="accion" value="crear-sticker">
<div class="campo"><label for="st-img">Imagen (PNG o WEBP con fondo transparente, máximo 2 MB)</label><input type="file" id="st-img" name="imagen" required accept="image/png,image/webp,image/gif,image/jpeg"></div>
<div class="campo"><label for="st-nombre">Nombre</label><input type="text" id="st-nombre" name="nombre" maxlength="40" required placeholder="Lentes pixel"></div>
<div><button type="submit" class="boton">Publicar sticker</button></div>
</form>
<p class="pista">Sube solo dibujos tuyos o imágenes que puedas compartir. Lo que no lo sea se borra.</p>
</div>
</details>
<?php else: ?>
<p><a href="entrar.php?volver=relicario.php#entrar">Entra</a> para crear y conseguir stickers.</p>
<?php endif ?>

<?php if (!$stickers): ?>
<?= estado('vacio', 'Todavía nadie crea stickers. Sube el primero.') ?>
<?php else: ?>
<ul class="stickers-catalogo">
<?php foreach ($stickers as $st):
    $autor = persona($st['autor']);
    $lo_tengo = in_array($st['id'], $misStickers, true);
    $puedoBorrar = $yo && ($st['autor_id'] === $yo['id'] || $esAdmin); ?>
<li class="sticker-carta<?= $lo_tengo ? ' tengo' : '' ?>">
<span class="sticker-carta-img"><img src="<?= e(url_publica($st['imagen_path'])) ?>" alt="" loading="lazy" width="120" height="120"></span>
<strong class="sticker-carta-nombre"><?= e($st['nombre']) ?></strong>
<span class="tenue sticker-carta-autor">de <?= enlace_cripta($autor) ?> · <?= (int) $st['usos'] ?> <?= (int) $st['usos'] === 1 ? 'lo tiene' : 'lo tienen' ?></span>
<?php if ($yo): ?>
<?php if ($lo_tengo): ?>
<form method="post" action="relicario.php"><?= campo_sello() ?><input type="hidden" name="accion" value="soltar-sticker"><input type="hidden" name="sticker" value="<?= (int) $st['id'] ?>"><button type="submit" class="boton boton-chico boton-fantasma">✓ Es tuyo · quitar</button></form>
<?php else: ?>
<form method="post" action="relicario.php"><?= campo_sello() ?><input type="hidden" name="accion" value="conseguir-sticker"><input type="hidden" name="sticker" value="<?= (int) $st['id'] ?>"><button type="submit" class="boton boton-chico">Conseguir gratis</button></form>
<?php endif ?>
<?php endif ?>
<?php if ($puedoBorrar): ?>
<form method="post" action="relicario.php" data-confirmar="¿Borrar este sticker del catálogo? Desaparece de la paleta de todos."><?= campo_sello() ?><input type="hidden" name="accion" value="borrar-sticker"><input type="hidden" name="sticker" value="<?= (int) $st['id'] ?>"><button type="submit" class="enlace">Borrar</button></form>
<?php endif ?>
</li>
<?php endforeach ?>
</ul>
<?php endif ?>
</section>
<?php endif ?>
<?php pie();
