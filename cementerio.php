<?php
// Música: la zona de la música. Cada canción es un conjuro que alguien invocó;
// aquí se ven todas y se invocan nuevas (con búsqueda en vivo, sin recargar).
// El archivo se sigue llamando cementerio.php para no romper enlaces viejos.
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/musica.php';
require __DIR__ . '/inc/ranking.php';

$yo = yo();

// ── Invocar una canción ─────────────────────────────────────────────────────
if (es_post() && campo('accion') === 'enterrar') {
    if (!$yo) redirigir('entrar.php?volver=cementerio.php#entrar');
    $nueva = null;
    $ok = intentar(function () use (&$nueva) {
        $conjuro = campo('epitafio');
        if ($conjuro === '' || mb_strlen($conjuro) > 1000) throw new ErrorSupabase('Escribe el conjuro de tu canción (hasta 1000 caracteres).');
        // Título, artista y portada los da Deezer, no el formulario.
        $cancion = deezer_una((int) campo('deezer_id'));
        if (!$cancion) throw new ErrorSupabase('No se encontró esa canción en Deezer. Búscala otra vez.');
        unset($cancion['muestra']);
        try {
            $nueva = sb_insertar('tumbas', $cancion + ['epitafio' => $conjuro])[0] ?? null;
        } catch (ErrorSupabase $error) {
            throw new ErrorSupabase($error->getMessage() === 'Eso ya existe.' ? 'Ya habías invocado esa canción.' : $error->getMessage());
        }
    }, 'Canción invocada. Ya flota con las demás.');
    redirigir($ok && $nueva ? 'tumba.php?id=' . $nueva['id'] : 'cementerio.php?q=' . rawurlencode(campo('q')) . '#invocar');
}

// ── Datos ───────────────────────────────────────────────────────────────────
$orden = ($_GET['orden'] ?? '') === 'flores' ? 'flores' : 'nuevas';
$canciones = sb_leer('tumbas', [
    'select' => 'id,titulo,artista,portada_url,epitafio,flores_count,creado_en,autor:usuarios!tumbas_autor_id_fkey(username,perfiles(nombre_visible))',
    'order' => $orden === 'flores' ? 'flores_count.desc,creado_en.desc' : 'creado_en.desc',
    'limit' => 60,
]);

$busqueda = trim((string) ($_GET['q'] ?? ''));
// Explorar: listas de éxitos y artistas (Deezer, guardado unas horas)
try { $explorar = musica_portada(); } catch (Throwable) { $explorar = ['top' => [], 'rock' => [], 'artistas' => [], 'escena' => []]; }
$buscaArtista = mb_substr(trim((string) ($_GET['a'] ?? '')), 0, 60);
try { $artistas = $buscaArtista !== '' ? deezer_buscar_artistas($buscaArtista, 10) : []; } catch (Throwable) { $artistas = []; }
$resultados = $busqueda !== '' && $yo ? deezer_buscar($busqueda) : [];

cabecera('Música', 'cementerio', ['portada', 'zonas', 'cementerio', 'escenario', 'musica', 'ranking']);
// En la escena flotan hasta doce: las que tienen más flores.
$destacadas = $canciones;
usort($destacadas, fn($a, $b) => $b['flores_count'] <=> $a['flores_count']);
$destacadas = array_map(fn($c) => ['id' => $c['id'], 'titulo' => $c['titulo'], 'artista' => $c['artista'], 'portada' => $c['portada_url']], array_slice($destacadas, 0, 12));
escena_capas('音楽', 'Música', 'Aquí las canciones no se entierran: se invocan. Flotan alrededor del conjuro hasta que alguien les deja una flor.',
    $destacadas, $canciones ? 'Toca una carta para abrir su canción.' : '');
?>
<a class="invitacion-escenario" href="escenario.php">
<span class="invitacion-kanji" aria-hidden="true">舞台</span>
<span class="invitacion-texto"><strong>¿Eres artista y quieres compartir tus proyectos?</strong><span>Sube tus demos, ensayos y rolas al Escenario: la escena te escucha.</span></span>
<span class="invitacion-flecha">Ir al Escenario</span>
</a>
<?php $top = ranking_semanal(5); if ($top): ?>
<section class="marco rk-marco rk-mini" data-sombra id="ranking">
<h2 class="marco-titulo">Ranking semanal <span lang="ja">週間</span></h2>
<div class="marco-cuerpo">
<ol class="rk-lista"><?php foreach ($top as $r) echo ranking_fila($r); ?></ol>
<p><a class="boton boton-chico" href="ranking.php">Ver el ranking completo</a></p>
</div>
</section>
<?php endif ?>

<section class="marco explorar" data-sombra id="explorar">
<h2 class="marco-titulo">Explorar música</h2>
<div class="marco-cuerpo">
<form method="get" action="cementerio.php#explorar" class="buscador-fila" data-recargar role="search">
<input type="search" name="a" value="<?= e($buscaArtista) ?>" maxlength="60" placeholder="Busca un artista o banda: Moi dix Mois, Ado, Ghost…" aria-label="Buscar artista">
<button type="submit" class="boton">Buscar artista</button>
</form>
<?php if ($buscaArtista !== ''): ?>
<h3 class="explorar-sub">Artistas: «<?= e($buscaArtista) ?>»</h3>
<?php if (!$artistas): ?><p class="tenue">No apareció ningún artista con ese nombre.</p><?php endif ?>
<div class="artistas-fila"><?php foreach ($artistas as $ar) echo tarjeta_artista($ar); ?></div>
<?php endif ?>

<?php if ($explorar['escena']): ?>
<h3 class="explorar-sub">La escena <span lang="ja">ヴィジュアル系</span></h3>
<div class="artistas-fila"><?php foreach ($explorar['escena'] as $ar) echo tarjeta_artista($ar); ?></div>
<?php endif ?>

<div class="explorar-listas">
<?php if ($explorar['top']): ?>
<div>
<h3 class="explorar-sub">Lo que suena en el mundo</h3>
<ol class="pistas"><?php foreach ($explorar['top'] as $i => $c) echo fila_pista($c, $i + 1); ?></ol>
</div>
<?php endif ?>
<?php if ($explorar['rock']): ?>
<div>
<h3 class="explorar-sub">Lo más fuerte del rock</h3>
<ol class="pistas"><?php foreach ($explorar['rock'] as $i => $c) echo fila_pista($c, $i + 1); ?></ol>
</div>
<?php endif ?>
</div>

<?php if ($explorar['artistas']): ?>
<h3 class="explorar-sub">Artistas más escuchados hoy</h3>
<div class="artistas-fila"><?php foreach ($explorar['artistas'] as $ar) echo tarjeta_artista($ar); ?></div>
<?php endif ?>
<?php if (!$explorar['top'] && !$explorar['escena']): ?><p class="tenue">Deezer no contestó en este momento. Recarga en un rato.</p><?php endif ?>
<p class="tenue">Listas y muestras de 30 segundos de Deezer. Toca un artista para ver su página con discografía y conciertos.</p>
</div>
</section>

<section class="marco" data-sombra id="invocar">
<h2 class="marco-titulo">Invocar una canción</h2>
<div class="marco-cuerpo">
<?php if (!$yo): ?>
<p class="tenue"><a href="entrar.php?volver=cementerio.php#entrar">Entra</a> para invocar una canción.</p>
<?php else: ?>
<form method="get" action="cementerio.php#invocar" class="formulario buscador" role="search" data-vivo="buscar-cancion.php">
<label for="q">Busca la canción por título o artista</label>
<div class="fila"><input type="search" id="q" name="q" maxlength="80" required autocomplete="off" value="<?= e($busqueda) ?>" placeholder="Malice Mizer, Bauhaus, Dir en grey…"><button type="submit" class="boton">Buscar</button></div>
<p class="pista buscador-estado" id="buscador-estado" aria-live="polite"><?= $busqueda !== '' && !$resultados ? e('No apareció nada con "' . $busqueda . '". Prueba con otro título o revisa cómo se escribe.') : '' ?></p>
</form>
<form method="post" action="cementerio.php" class="formulario" id="invocar-form"<?= $resultados ? '' : ' hidden' ?>>
<?= campo_sello() ?><input type="hidden" name="accion" value="enterrar"><input type="hidden" name="q" value="<?= e($busqueda) ?>">
<fieldset class="canciones" id="canciones-vivas"><legend>Elige cuál invocas</legend>
<?php foreach ($resultados as $i => $c): ?>
<label class="cancion-opcion"><input type="radio" name="deezer_id" value="<?= $c['deezer_id'] ?>" required<?= $i === 0 ? ' checked' : '' ?>>
<img src="<?= e($c['portada_url'] ?: 'assets/stickers/cd.svg') ?>" alt="" width="56" height="56" loading="lazy">
<span><span class="cancion-titulo"><?= e($c['titulo']) ?></span><span class="tenue"><?= e($c['artista']) ?><?= $c['album'] !== '' ? ' · ' . e($c['album']) : '' ?></span></span></label>
<?php endforeach ?>
</fieldset>
<div class="campo"><label for="epitafio">Conjuro: ¿por qué la invocas?</label><textarea id="epitafio" name="epitafio" rows="3" maxlength="1000" required data-contar="epitafio-cuenta"></textarea><p class="pista" id="epitafio-cuenta"></p></div>
<div><button type="submit" class="boton">Invocar canción</button></div>
</form>
<?php endif ?>
</div>
</section>

<p class="orden">
<a href="cementerio.php" data-suave<?= $orden === 'nuevas' ? ' aria-current="true"' : '' ?>>Recién invocadas</a>
<a href="cementerio.php?orden=flores" data-suave<?= $orden === 'flores' ? ' aria-current="true"' : '' ?>>Con más flores</a>
</p>

<?php if (!$canciones): ?>
<?= estado('vacio', 'Todavía nadie invoca canciones. Sé la primera persona.') ?>
<?php else: ?>
<div class="conjuros">
<?php foreach ($canciones as $c): $autor = persona($c['autor']); ?>
<a class="conjuro" href="tumba.php?id=<?= (int) $c['id'] ?>" style="--fase: <?= ($c['id'] * 37) % 100 / 10 ?>s">
<span class="conjuro-circulo" aria-hidden="true"></span>
<?= funda($c['portada_url'], $c['titulo'], $c['artista'], 'funda-conjuro') ?>
<span class="conjuro-titulo"><?= e($c['titulo']) ?></span>
<span class="conjuro-artista"><?= e($c['artista']) ?></span>
<span class="conjuro-texto">«<?= e(mb_strimwidth($c['epitafio'], 0, 90, '…')) ?>»</span>
<span class="conjuro-pie"><span class="flores"><img src="assets/lycoris.svg" alt="" width="18" height="18"><?= (int) $c['flores_count'] ?> <?= $c['flores_count'] == 1 ? 'flor' : 'flores' ?></span><span class="tenue">por <?= e($autor['nombre_visible'] ?? $autor['username']) ?></span></span>
</a>
<?php endforeach ?>
</div>
<?php endif ?>
<?php pie(['invocar', 'capas', 'musica']);
