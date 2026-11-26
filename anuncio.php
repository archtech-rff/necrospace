<?php
// Un anuncio del bazar: foto, detalles, quién lo publicó y el botón para escribirle.
//   anuncio.php?id=<número>
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/social.php';
require __DIR__ . '/inc/reportes.php';

$yo = yo();
$id = (int) ($_GET['id'] ?? 0);
$aqui = 'anuncio.php?id=' . $id;

$n = $id > 0 ? sb_uno('anuncios', ['select' => '*,usuarios!anuncios_autor_id_fkey(username,perfiles(nombre_visible,avatar_path,ciudad))', 'id' => 'eq.' . $id]) : null;
if (!$n) {
    http_response_code(404);
    cabecera('Anuncio no encontrado', 'mercado', ['portada', 'zonas', 'mercado', 'social']);
    echo estado('vacio', 'Ese anuncio ya no está.', '<a class="boton boton-fantasma" href="bazar.php">Volver al bazar</a>');
    pie();
    exit;
}
$esMio = $yo && $n['autor_id'] === $yo['id'];

if (es_post() && $yo) {
    switch (campo('accion')) {
        case 'estado':
            intentar(fn() => sb_actualizar('anuncios', ['id' => 'eq.' . $id], ['estado' => campo('estado') === 'cerrado' ? 'cerrado' : 'activo']),
                campo('estado') === 'cerrado' ? 'Anuncio cerrado: ya no sale en el bazar.' : 'Anuncio abierto otra vez.');
            break;
        case 'borrar':
            if (intentar(fn() => sb_borrar('anuncios', ['id' => 'eq.' . $id]), 'Anuncio borrado.')) redirigir('bazar.php');
            break;
    }
    redirigir($aqui);
}

$autor = persona($n['usuarios']);
$otros = sb_leer('anuncios', ['select' => 'id,tipo,categoria,titulo,banda,precio,ciudad,imagen_path,estado', 'autor_id' => 'eq.' . $n['autor_id'], 'estado' => 'eq.activo', 'id' => 'neq.' . $id, 'order' => 'creado_en.desc', 'limit' => 4]);

describir(TIPOS_ANUNCIO[$n['tipo']] . ': ' . $n['titulo'] . ($n['banda'] !== '' ? ' (' . $n['banda'] . ')' : '') . ' — bazar de fans de NecroSpace.');
cabecera($n['titulo'], 'mercado', ['portada', 'zonas', 'mercado', 'social']);
?>
<p><a href="bazar.php">← Bazar de fans</a></p>
<article class="anuncio-solo">
<div class="anuncio-solo-foto"><img src="<?= e(url_publica($n['imagen_path']) ?: 'assets/sin-foto.svg') ?>" alt="Foto de <?= e($n['titulo']) ?>"><span class="tipo-anuncio tipo-<?= e($n['tipo']) ?>"><?= e(TIPOS_ANUNCIO[$n['tipo']]) ?></span></div>
<div class="anuncio-solo-info">
<p class="tenue"><?= e(CATEGORIAS_BAZAR[$n['categoria']]) ?><?= $n['banda'] !== '' ? ' · ' . e($n['banda']) : '' ?></p>
<h1 class="anuncio-solo-titulo"><?= e($n['titulo']) ?></h1>
<p class="anuncio-solo-precio"><?= $n['precio'] !== null ? precio($n['precio']) : ($n['tipo'] === 'cambio' ? 'Para intercambio' : ($n['tipo'] === 'busco' ? 'Lo busca' : 'Precio a tratar')) ?></p>
<?php if ($n['estado'] === 'cerrado'): ?><p class="agotado-texto">Este anuncio ya está cerrado.</p><?php endif ?>
<?php if ($n['descripcion'] !== ''): ?><div class="anuncio-solo-desc"><?= parrafos($n['descripcion']) ?></div><?php endif ?>
<?php if ($n['ciudad'] !== ''): ?><p class="tenue">Entrega en: <?= e($n['ciudad']) ?></p><?php endif ?>

<div class="anuncio-autor-caja">
<a href="cripta.php?u=<?= rawurlencode($autor['username']) ?>"><?= retrato($autor, 'retrato-medio') ?></a>
<p><?= enlace_cripta($autor) ?><br><span class="tenue">publicado <?= fecha_relativa($n['creado_en']) ?></span></p>
</div>

<?php if ($esMio): ?>
<div class="fila">
<form method="post" action="<?= e($aqui) ?>"><?= campo_sello() ?><input type="hidden" name="accion" value="estado"><input type="hidden" name="estado" value="<?= $n['estado'] === 'activo' ? 'cerrado' : 'activo' ?>"><button type="submit" class="boton boton-fantasma"><?= $n['estado'] === 'activo' ? 'Marcar como cerrado' : 'Volver a abrir' ?></button></form>
<form method="post" action="<?= e($aqui) ?>" data-confirmar="¿Borrar este anuncio?"><?= campo_sello() ?><input type="hidden" name="accion" value="borrar"><button type="submit" class="enlace">Borrar</button></form>
</div>
<?php elseif ($yo): ?>
<a class="boton" href="mensajes.php?con=nuevo&amp;u=<?= rawurlencode($autor['username']) ?>&amp;anuncio=<?= $id ?>">Escribirle a <?= e($autor['nombre_visible'] ?? $autor['username']) ?></a>
<p class="pista">Consejo: pide fotos reales y, si puedes, entrega en persona en un lugar público o en un live.</p>
<?php else: ?>
<a class="boton" href="entrar.php?volver=<?= rawurlencode($aqui) ?>#entrar">Entra para escribirle</a>
<?php endif ?>
<?= $esMio ? '' : boton_reportar('anuncio', $id, $aqui) ?>
</div>
</article>

<?php if ($otros): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Más de <?= e($autor['nombre_visible'] ?? $autor['username']) ?></h2>
<div class="marco-cuerpo"><div class="anuncios anuncios-chicos"><?php foreach ($otros as $o) echo tarjeta_anuncio($o); ?></div></div>
</section>
<?php endif ?>
<?php pie();
