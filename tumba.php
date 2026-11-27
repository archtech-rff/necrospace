<?php
// Una canción invocada: su portada, su conjuro y sus flores.  tumba.php?id=<número>
// (En la base de datos las canciones siguen en la tabla «tumbas».)
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/musica.php';
require __DIR__ . '/inc/reportes.php';

$yo = yo();
$id = (int) ($_GET['id'] ?? 0);
$aqui = 'tumba.php?id=' . $id;

$tumba = $id > 0 ? sb_uno('tumbas', [
    'select' => 'id,deezer_id,titulo,artista,album,portada_url,epitafio,flores_count,creado_en,autor_id,autor:usuarios!tumbas_autor_id_fkey(username,perfiles(nombre_visible,avatar_path))',
    'id' => 'eq.' . $id,
]) : null;

if (!$tumba) {
    http_response_code(404);
    cabecera('Canción perdida', 'cementerio', ['portada', 'zonas', 'cementerio']);
    echo estado('vacio', 'Esta canción ya no está. Tal vez la desterraron.', '<a class="boton boton-fantasma" href="cementerio.php">Volver a Música</a>');
    pie();
    exit;
}

$esMia = $yo && $tumba['autor_id'] === $yo['id'];
$puedoBorrar = $esMia || ($yo && $yo['rol'] === 'admin');

if (es_post()) {
    if (!$yo) redirigir('entrar.php?volver=' . rawurlencode($aqui) . '#entrar');
    switch (campo('accion')) {
        case 'flor':
            intentar(fn() => sb_insertar('flores', ['tumba_id' => $id]), 'Dejaste una flor.');
            break;
        case 'retirar':
            intentar(fn() => sb_borrar('flores', ['tumba_id' => 'eq.' . $id, 'usuario_id' => 'eq.' . $yo['id']]), 'Retiraste tu flor.');
            break;
        case 'epitafio':
            intentar(function () use ($id) {
                $epitafio = campo('epitafio');
                if ($epitafio === '' || mb_strlen($epitafio) > 1000) throw new ErrorSupabase('El conjuro lleva entre 1 y 1000 caracteres.');
                if (!sb_actualizar('tumbas', ['id' => 'eq.' . $id], ['epitafio' => $epitafio])) throw new ErrorSupabase('No puedes cambiar este conjuro.');
            }, 'Conjuro cambiado.');
            break;
        case 'exhumar':
            $ok = intentar(function () use ($id) {
                if (!sb_borrar('tumbas', ['id' => 'eq.' . $id])) throw new ErrorSupabase('No puedes desterrar esta canción.');
            }, 'Canción desterrada.');
            if ($ok) redirigir('cementerio.php');
            break;
    }
    redirigir($aqui);
}

$autor = persona($tumba['autor']);
$miFlor = $yo ? sb_uno('flores', ['select' => 'tumba_id', 'tumba_id' => 'eq.' . $id, 'usuario_id' => 'eq.' . $yo['id']]) : null;
$visitantes = array_map(fn($f) => persona($f['quien']), sb_leer('flores', [
    'select' => 'quien:usuarios!flores_usuario_id_fkey(username,perfiles(nombre_visible,avatar_path))',
    'tumba_id' => 'eq.' . $id,
    'order' => 'creado_en.desc',
    'limit' => 12,
]));
$muestra = deezer_una((int) $tumba['deezer_id'])['muestra'] ?? null;   // 30 segundos, directo de Deezer

describir($tumba['titulo'] . ' de ' . $tumba['artista'] . ': «' . $tumba['epitafio'] . '»');
cabecera($tumba['titulo'], 'cementerio', ['portada', 'zonas', 'cementerio']);
escena_capas('召喚', $tumba['titulo'], $tumba['artista'], [['id' => $tumba['id'], 'titulo' => $tumba['titulo'], 'artista' => $tumba['artista'], 'portada' => $tumba['portada_url']]]);
?>
<p><a href="cementerio.php">← Música</a></p>
<div class="tumba invocada">
<article class="conjuro-grande" data-sombra>
<span class="conjuro-circulo" aria-hidden="true"></span>
<?= funda($tumba['portada_url'], $tumba['titulo'], $tumba['artista'], 'funda-grande') ?>
<p class="conjuro-titulo"><?= e($tumba['titulo']) ?></p>
<p class="conjuro-artista"><?= e($tumba['artista']) ?><?= $tumba['album'] ? ' · ' . e($tumba['album']) : '' ?></p>
<?php if ($muestra): ?>
<audio controls preload="none" src="<?= e($muestra) ?>">Tu navegador no puede reproducir la muestra.</audio>
<?php endif ?>
<p class="conjuro-texto">«<?= parrafos($tumba['epitafio']) ?>»</p>
<p class="tenue">Invocada por <?= enlace_cripta($autor) ?>, <?= fecha_relativa($tumba['creado_en']) ?></p>
<div class="cancion-extra" data-extra="<?= (int) $tumba['id'] ?>" aria-live="polite">
<p class="cancion-enlaces"><span class="tenue">Escúchala completa en</span>
<a href="https://open.spotify.com/search/<?= rawurlencode($tumba['artista'] . ' ' . $tumba['titulo']) ?>" target="_blank" rel="noopener">Spotify</a>
<a href="https://music.apple.com/search?term=<?= rawurlencode($tumba['artista'] . ' ' . $tumba['titulo']) ?>" target="_blank" rel="noopener">Apple Music</a>
<a href="https://www.youtube.com/results?search_query=<?= rawurlencode($tumba['artista'] . ' ' . $tumba['titulo']) ?>" target="_blank" rel="noopener">YouTube</a></p>
</div>
</article>

<div class="tumba-lado">
<section class="marco" data-sombra><h2 class="marco-titulo">Flores</h2><div class="marco-cuerpo">
<p class="contador"><img src="assets/lycoris.svg" alt="" width="40" height="40"><span data-cuenta-de="tumba"><?= (int) $tumba['flores_count'] ?></span></p>
<?php if (!$yo): ?>
<p class="tenue"><a href="entrar.php?volver=<?= rawurlencode($aqui) ?>#entrar">Entra</a> para dejar una flor.</p>
<?php else: ?>
<form method="post" action="<?= e($aqui) ?>" data-rapido data-si="flor" data-no="retirar" data-cuenta="tumba" data-clase-si="boton-fantasma" data-con-efecto="flor"<?= $miFlor ? '' : ' data-efecto="flor"' ?>><?= campo_sello() ?><input type="hidden" name="accion" value="<?= $miFlor ? 'retirar' : 'flor' ?>"><button type="submit" class="boton<?= $miFlor ? ' boton-fantasma' : '' ?>" aria-pressed="<?= $miFlor ? 'true' : 'false' ?>" data-texto-si="Retirar mi flor" data-texto-no="Dejar una flor"><span class="rapido-texto"><?= $miFlor ? 'Retirar mi flor' : 'Dejar una flor' ?></span></button></form>
<?php endif ?>
<?php if ($visitantes): ?>
<p class="tenue">Pasaron por aquí:</p>
<p class="visitantes"><?php foreach ($visitantes as $v): ?><a href="cripta.php?u=<?= rawurlencode($v['username']) ?>" title="<?= e($v['nombre_visible'] ?? $v['username']) ?>"><?= retrato($v, 'retrato-chico') ?></a><?php endforeach ?></p>
<?php endif ?>
</div></section>

<?php if ($esMia): ?>
<section class="marco" data-sombra><h2 class="marco-titulo">Tu conjuro</h2><div class="marco-cuerpo">
<form method="post" action="<?= e($aqui) ?>" class="formulario"><?= campo_sello() ?><input type="hidden" name="accion" value="epitafio">
<label for="epitafio">Cambiar conjuro</label><textarea id="epitafio" name="epitafio" rows="3" maxlength="1000" required><?= e($tumba['epitafio']) ?></textarea>
<div><button type="submit" class="boton boton-chico">Guardar conjuro</button></div></form>
</div></section>
<?php endif ?>
<?php if ($puedoBorrar): ?>
<form method="post" action="<?= e($aqui) ?>" data-confirmar="¿Desterrar esta canción? Se borra con todas sus flores."><?= campo_sello() ?><input type="hidden" name="accion" value="exhumar"><button type="submit" class="enlace">Desterrar canción</button></form>
<?php endif ?>
<?= boton_reportar('tumba', $id, $aqui) ?>
</div>
</div>
<?php pie(['capas', 'tumba']);
