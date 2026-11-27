<?php
// Galería: un muro de fotos de la comunidad (outfits, cheki, lives, fanart).
// Cada foto es una publicación con imagen: también aparece en la Comunidad.
require __DIR__ . '/inc/vista.php';

$yo = yo();

if (es_post() && campo('accion') === 'subir') {
    if (!$yo) redirigir('entrar.php?volver=galeria.php#entrar');
    intentar(function () use ($yo) {
        $pie = campo('contenido');
        if ($pie === '' || mb_strlen($pie) > 500) throw new ErrorSupabase('Escribe un pie de foto (hasta 500 caracteres).');
        $imagen = sb_subir_imagen('imagen', 'galeria', $yo['id']);
        if (!$imagen) throw new ErrorSupabase('Elige una foto (PNG, JPG, WEBP o GIF, máximo 2 MB).');
        sb_insertar('publicaciones', ['contenido' => $pie, 'imagen_path' => $imagen], false);
    }, 'Foto colgada en la Galería.');
    redirigir('galeria.php');
}

try {
    $fotos = sb_leer('publicaciones', [
        'select' => 'id,contenido,imagen_path,reacciones_count,creado_en,autor:usuarios!publicaciones_autor_id_fkey(username,perfiles(nombre_visible))',
        'imagen_path' => 'not.is.null',
        'order' => 'creado_en.desc',
        'limit' => 60,
    ]);
} catch (ErrorSupabase) {
    $fotos = sb_leer('publicaciones', ['select' => 'id,contenido,imagen_path,reacciones_count,creado_en', 'imagen_path' => 'not.is.null', 'order' => 'creado_en.desc', 'limit' => 60]);
}

describir('Galería de NecroSpace: outfits, cheki, fotos de lives y fanart de la comunidad visual kei.');
cabecera('Galería', 'galeria', ['portada', 'zonas', 'social']);
zona_cabeza('写真', 'Galería', 'Tu outfit del live, tus cheki, tu maquillaje o tu fanart: cuélgalo en el muro.');
?>
<section class="marco galeria-subir" id="subir">
<h2 class="marco-titulo">Colgar una foto</h2>
<div class="marco-cuerpo">
<a class="puri-invitacion" href="purikura.php"><span lang="ja">プリ</span><span><strong>Cabina de purikura</strong><br>Tómate una foto con marco vkei, stickers y brillitos, y cuélgala aquí.</span></a>
<?php if ($yo): ?>
<form method="post" action="galeria.php" enctype="multipart/form-data" class="formulario galeria-form">
<?= campo_sello() ?><input type="hidden" name="accion" value="subir">
<div class="campo"><label for="g-imagen">Foto (máximo 2 MB)</label><input type="file" id="g-imagen" name="imagen" required accept="image/png,image/jpeg,image/webp,image/gif"></div>
<div class="campo"><label for="g-pie">Pie de foto</label><input type="text" id="g-pie" name="contenido" maxlength="500" required placeholder="Coord para el live de Plastic Tree ✝"></div>
<div><button type="submit" class="boton">Colgar en el muro</button></div>
</form>
<?php else: ?>
<p class="tenue"><a href="entrar.php?volver=galeria.php#entrar">Entra</a> para colgar tus fotos.</p>
<?php endif ?>
</div>
</section>

<?php if (!$fotos): ?>
<?= estado('vacio', 'El muro está vacío. Cuelga la primera foto.') ?>
<?php else: ?>
<ul class="muro-fotos">
<?php foreach ($fotos as $i => $f):
    $autor = isset($f['autor']) ? persona($f['autor']) : null;
    $giro = ((crc32((string) $f['id']) % 7) - 3) * 0.7; ?>
<li class="foto" style="--giro: <?= $giro ?>deg">
<a href="aquelarre.php#pub-<?= (int) $f['id'] ?>">
<span class="foto-chincheta" aria-hidden="true"></span>
<img src="<?= e(url_publica($f['imagen_path'])) ?>" alt="<?= e(mb_strimwidth($f['contenido'], 0, 120, '…')) ?>" loading="lazy">
<span class="foto-pie"><?= e(mb_strimwidth($f['contenido'], 0, 90, '…')) ?></span>
<span class="foto-meta"><?= $autor ? e($autor['nombre_visible'] ?? $autor['username']) . ' · ' : '' ?><?= (int) $f['reacciones_count'] ?> <?= $f['reacciones_count'] == 1 ? 'flor' : 'flores' ?></span>
</a>
</li>
<?php endforeach ?>
</ul>
<?php endif ?>
<?php pie();
