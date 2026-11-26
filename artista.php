<?php
// Página de un artista (datos de Deezer): sus canciones más escuchadas con muestra de 30 s,
// sus álbumes, artistas parecidos, lo que la comunidad ha invocado de él y sus próximos conciertos.
//   artista.php?id=<id de Deezer>   o   artista.php?nombre=<nombre>
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/musica.php';
require __DIR__ . '/inc/eventos.php';

$id = (int) ($_GET['id'] ?? 0);
if (!$id && trim((string) ($_GET['nombre'] ?? '')) !== '') {
    try { $encontrado = deezer_buscar_artistas(trim((string) $_GET['nombre']), 1)[0] ?? null; } catch (Throwable) { $encontrado = null; }
    if ($encontrado) redirigir('artista.php?id=' . $encontrado['id']);
}
try { $datos = deezer_artista_completo($id); } catch (Throwable) { $datos = null; }

if (!$datos) {
    http_response_code(404);
    cabecera('Artista', 'cementerio', ['portada', 'zonas', 'cementerio', 'musica']);
    echo estado('vacio', 'No encontramos a ese artista en Deezer.', '<a class="boton boton-fantasma" href="cementerio.php#explorar">Volver a Música</a>');
    pie();
    exit;
}
$a = $datos['artista'];
$filtroNombre = '*' . str_replace(['*', ',', '(', ')'], '', $a['nombre']) . '*';
$invocadas = sb_leer('tumbas', ['select' => 'id,titulo,artista,portada_url,epitafio,flores_count', 'artista' => 'ilike.' . $filtroNombre, 'order' => 'flores_count.desc', 'limit' => 12]);
$conciertos = sb_leer('eventos', ['select' => 'id,banda,titulo,fecha,hora,lugar,ciudad,pais,lat,lon,asistentes_count', 'estado' => 'eq.aprobado',
    'banda' => 'ilike.' . $filtroNombre, 'fecha' => 'gte.' . hoy_mx(), 'order' => 'fecha.asc', 'limit' => 12]);

describir($a['nombre'] . ' en NecroSpace: sus canciones más escuchadas, álbumes, artistas parecidos y próximos conciertos.');
cabecera($a['nombre'], 'cementerio', ['portada', 'zonas', 'cementerio', 'eventos', 'musica']);
?>
<section class="artista-heroe" style="--foto: url('<?= e($a['foto_grande'] ?: $a['foto'] ?: '') ?>')">
<img class="artista-foto" src="<?= e($a['foto_grande'] ?: $a['foto'] ?: 'assets/stickers/cd.svg') ?>" alt="<?= e($a['nombre']) ?>" width="260" height="260">
<div class="artista-datos">
<p class="artista-tipo">Artista · 音楽</p>
<h1><?= e($a['nombre']) ?></h1>
<p class="artista-numeros"><?= number_format($a['fans']) ?> fans en Deezer · <?= (int) $a['albumes'] ?> álbumes · <?= count($invocadas) ?> invocadas en NecroSpace</p>
<p class="artista-acciones">
<?php if (!empty($datos['top'][0]['muestra'])): ?><button type="button" class="boton" data-muestra="<?= e($datos['top'][0]['muestra']) ?>" data-cola>▶ Escuchar lo más popular</button><?php endif ?>
<a class="boton boton-fantasma" href="eventos.php?q=<?= rawurlencode($a['nombre']) ?>#buscar">Buscar sus conciertos</a>
<a class="boton boton-fantasma" href="https://www.deezer.com/artist/<?= (int) $a['id'] ?>" target="_blank" rel="noopener">Abrir en Deezer ↗</a>
</p>
</div>
</section>

<div class="artista-columnas">
<section class="marco" data-sombra>
<h2 class="marco-titulo">Lo más escuchado</h2>
<div class="marco-cuerpo">
<?php if (!$datos['top']): ?><p class="tenue">Deezer no tiene canciones de este artista.</p><?php endif ?>
<ol class="pistas"><?php foreach ($datos['top'] as $i => $c) echo fila_pista($c, $i + 1); ?></ol>
<?php if ($datos['top']): ?><p class="tenue">Cada ▶ toca una muestra de 30 segundos. ¿Te gusta una? <a href="cementerio.php?q=<?= rawurlencode($a['nombre']) ?>#invocar">Invócala</a>.</p><?php endif ?>
</div>
</section>

<aside class="artista-lado">
<section class="marco" data-sombra>
<h2 class="marco-titulo">Conciertos</h2>
<div class="marco-cuerpo">
<?php if (!$conciertos): ?><p class="tenue">No hay fechas en NecroSpace todavía.</p><?php endif ?>
<?php foreach ($conciertos as $ev): ?>
<p class="artista-concierto"><a href="evento.php?id=<?= (int) $ev['id'] ?>"><strong><?= e(fecha_larga($ev['fecha'])) ?></strong></a><br><?= e($ev['lugar']) ?> · <?= e($ev['ciudad']) ?>, <?= e($ev['pais']) ?></p>
<?php endforeach ?>
<p><a class="boton boton-chico" href="eventos.php?q=<?= rawurlencode($a['nombre']) ?>#buscar">Buscar fechas en internet</a></p>
</div>
</section>
<?php if ($invocadas): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Invocadas aquí</h2>
<div class="marco-cuerpo">
<ul class="lista-simple">
<?php foreach ($invocadas as $t): ?><li><a href="tumba.php?id=<?= (int) $t['id'] ?>"><?= e($t['titulo']) ?></a> <span class="tenue">· <?= (int) $t['flores_count'] ?> flores</span></li><?php endforeach ?>
</ul>
</div>
</section>
<?php endif ?>
</aside>
</div>

<?php if ($datos['albumes']): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Discografía</h2>
<div class="marco-cuerpo">
<div class="albumes">
<?php foreach ($datos['albumes'] as $al): ?>
<a class="album" href="https://www.deezer.com/album/<?= (int) $al['id'] ?>" target="_blank" rel="noopener">
<?= funda($al['portada'], $al['titulo'], '', 'funda-album') ?>
<strong><?= e($al['titulo']) ?></strong>
<span class="tenue"><?= e(substr($al['fecha'], 0, 4)) ?> · <?= e(['album' => 'Álbum', 'single' => 'Sencillo', 'ep' => 'EP', 'compile' => 'Recopilación'][$al['tipo']] ?? $al['tipo']) ?></span>
</a>
<?php endforeach ?>
</div>
</div>
</section>
<?php endif ?>

<?php if ($datos['parecidos']): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Si te gusta <?= e($a['nombre']) ?>, escucha…</h2>
<div class="marco-cuerpo"><div class="artistas-fila"><?php foreach ($datos['parecidos'] as $p) echo tarjeta_artista($p); ?></div></div>
</section>
<?php endif ?>
<?php pie(['musica']);
