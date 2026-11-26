<?php
// Biblioteca: busca cualquier libro (Open Library) y guárdalo en tu estante; mira qué
// está leyendo la escena y recorre estantes de novela gótica, vampiros, terror…
//   biblioteca.php?q=<búsqueda>
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/libros.php';

$yo = yo();

if (es_post()) {
    if (!$yo) redirigir('entrar.php?volver=biblioteca.php#entrar');
    $volver = (string) campo('volver');
    if (!preg_match('#^biblioteca\.php(\?[^\s"<>]*)?$#', $volver)) $volver = 'biblioteca.php';
    switch (campo('accion')) {
        case 'guardar':
            intentar(function () {
                $key = campo('ol_key');
                if (!preg_match('#^/works/OL[0-9]+W$#', $key)) throw new ErrorSupabase('Ese libro no es válido.');
                $fila = [
                    'ol_key' => $key,
                    'titulo' => mb_substr(campo('titulo'), 0, 200) ?: 'Sin título',
                    'autor' => mb_substr(campo('autor'), 0, 200),
                    'portada_id' => (int) campo('portada_id') > 0 ? (int) campo('portada_id') : null,
                    'anio' => campo('anio') !== '' ? max(-3000, min(2100, (int) campo('anio'))) : null,
                    'estado' => isset(ESTADOS_LIBRO[campo('estado')]) ? campo('estado') : 'quiero',
                ];
                sb_insertar('libros_guardados', $fila, false);
            }, 'Guardado en tu estante.');
            redirigir($volver . '#mi-estante');
        case 'cambiar':
            intentar(fn() => sb_actualizar('libros_guardados', ['id' => 'eq.' . (int) campo('id')], [
                'estado' => isset(ESTADOS_LIBRO[campo('estado')]) ? campo('estado') : 'quiero',
                'nota' => mb_substr(campo('nota'), 0, 500),
            ]), 'Estante actualizado.');
            redirigir($volver . '#mi-estante');
        case 'quitar':
            intentar(fn() => sb_borrar('libros_guardados', ['id' => 'eq.' . (int) campo('id')]), 'Quitado de tu estante.');
            redirigir($volver . '#mi-estante');
    }
}

$q = mb_substr(trim((string) ($_GET['q'] ?? '')), 0, 100);
$resultados = $q !== '' ? libros_buscar($q) : [];
$aqui = 'biblioteca.php' . ($q !== '' ? '?q=' . rawurlencode($q) : '');

$sinTabla = false;
try {
    $escena = sb_leer('libros_guardados', [
        'select' => 'id,ol_key,titulo,autor,portada_id,anio,estado,nota,creado_en,usuario:usuarios!libros_guardados_usuario_id_fkey(username,perfiles(nombre_visible))',
        'order' => 'creado_en.desc', 'limit' => 12,
    ]);
    $mios = $yo ? sb_leer('libros_guardados', ['select' => 'id,ol_key,titulo,autor,portada_id,anio,estado,nota', 'usuario_id' => 'eq.' . $yo['id'], 'order' => 'creado_en.desc', 'limit' => 200]) : [];
} catch (ErrorSupabase) {
    $escena = $mios = [];
    $sinTabla = true;
}
$guardados = array_column($mios, 'id', 'ol_key');

describir('La Biblioteca de NecroSpace: busca libros, arma tu estante y descubre novela gótica, vampiros, terror y literatura japonesa.');
cabecera('Biblioteca', 'biblioteca', ['portada', 'zonas', 'biblioteca']);
zona_cabeza('書庫', 'Biblioteca', 'Busca cualquier libro, guárdalo en tu estante y mira qué está leyendo la escena.');
?>
<form method="get" action="biblioteca.php" class="biblioteca-buscar" role="search">
<label for="b-q" class="visualmente-oculto">Buscar un libro</label>
<input type="search" id="b-q" name="q" value="<?= e($q) ?>" placeholder="Título o autor: Drácula, Edogawa Ranpo, Anne Rice…" maxlength="100">
<button type="submit" class="boton">Buscar</button>
</form>
<p class="pista biblioteca-fuente">Los libros vienen de <a href="https://openlibrary.org" target="_blank" rel="noopener">Open Library</a>, una biblioteca abierta: muchos se pueden leer o pedir prestados gratis ahí.</p>

<?php if ($q !== ''): ?>
<section class="biblioteca-seccion" aria-labelledby="t-res">
<h2 id="t-res" class="biblioteca-titulo"><span class="jp" aria-hidden="true">検索</span>Lo que encontré</h2>
<?php if ($resultados === null): ?>
<?= estado('error', 'Open Library no contestó. Vuelve a intentarlo en un momento.') ?>
<?php elseif (!$resultados): ?>
<?= estado('vacio', 'No encontré libros con «' . $q . '». Prueba con otro título o con el autor.') ?>
<?php else: ?>
<ul class="libros">
<?php foreach ($resultados as $l):
    $extra = !$yo ? '' : (isset($guardados[$l['ol_key']]) ? '<span class="libro-ya">✓ En tu estante</span>' : form_guardar_libro($l, $aqui));
    echo tarjeta_libro($l, $extra);
endforeach ?>
</ul>
<?php endif ?>
</section>
<?php endif ?>

<?php if ($yo && !$sinTabla): ?>
<section class="biblioteca-seccion mi-estante" id="mi-estante" aria-labelledby="t-mio">
<h2 id="t-mio" class="biblioteca-titulo"><span class="jp" aria-hidden="true">本棚</span>Mi estante</h2>
<?php if (!$mios): ?>
<?= estado('vacio', 'Tu estante está vacío. Busca un libro arriba o toma uno de los estantes de abajo.') ?>
<?php else: foreach (ESTADOS_LIBRO as $clave => $nombre):
    $grupo = array_values(array_filter($mios, fn($l) => $l['estado'] === $clave));
    if (!$grupo) continue; ?>
<h3 class="estante-grupo"><?= e($nombre) ?> <small><?= count($grupo) ?></small></h3>
<ul class="libros libros-estante">
<?php foreach ($grupo as $l):
    $extra = '<details class="libro-editar"><summary>Cambiar</summary><form method="post" action="biblioteca.php" class="formulario">' . campo_sello()
        . '<input type="hidden" name="accion" value="cambiar"><input type="hidden" name="id" value="' . (int) $l['id'] . '"><input type="hidden" name="volver" value="' . e($aqui) . '">'
        . '<select name="estado" aria-label="Estado">' . implode('', array_map(fn($k, $n) => '<option value="' . $k . '"' . ($k === $l['estado'] ? ' selected' : '') . '>' . e($n) . '</option>', array_keys(ESTADOS_LIBRO), ESTADOS_LIBRO)) . '</select>'
        . '<textarea name="nota" rows="2" maxlength="500" aria-label="Tu nota" placeholder="¿Qué te pareció?">' . e($l['nota']) . '</textarea>'
        . '<button type="submit" class="boton boton-chico">Guardar</button></form>'
        . '<form method="post" action="biblioteca.php" data-confirmar="¿Quitar este libro de tu estante?">' . campo_sello() . '<input type="hidden" name="accion" value="quitar"><input type="hidden" name="id" value="' . (int) $l['id'] . '"><input type="hidden" name="volver" value="' . e($aqui) . '"><button type="submit" class="enlace">Quitar</button></form></details>';
    if ($l['nota'] !== '') $extra = '<span class="libro-nota">«' . e($l['nota']) . '»</span>' . $extra;
    echo tarjeta_libro($l, $extra);
endforeach ?>
</ul>
<?php endforeach; endif ?>
</section>
<?php endif ?>

<?php if ($escena): ?>
<section class="biblioteca-seccion" aria-labelledby="t-escena">
<h2 id="t-escena" class="biblioteca-titulo"><span class="jp" aria-hidden="true">読書中</span>Lo que lee la escena</h2>
<ul class="libros">
<?php foreach ($escena as $l):
    $p = persona($l['usuario']);
    $extra = '<span class="libro-quien">' . e(ESTADOS_LIBRO[$l['estado']] ?? '') . ' · ' . enlace_cripta($p) . '</span>';
    if ($l['nota'] !== '') $extra .= '<span class="libro-nota">«' . e(mb_strimwidth($l['nota'], 0, 120, '…')) . '»</span>';
    if ($yo && !isset($guardados[$l['ol_key']])) $extra .= form_guardar_libro($l, $aqui);
    echo tarjeta_libro($l, $extra);
endforeach ?>
</ul>
</section>
<?php endif ?>

<div class="estantes" id="estantes" data-ol="<?= e(OPENLIBRARY) ?>" data-portadas="<?= e(OL_PORTADAS) ?>" data-sesion="<?= $yo ? '1' : '' ?>" data-guardados="<?= e(implode(',', array_keys($guardados))) ?>">
<?php foreach (ESTANTES as [$tema, $nombre, $jp]): ?>
<section class="biblioteca-seccion estante" data-tema="<?= e($tema) ?>" aria-labelledby="t-<?= e($tema) ?>">
<h2 id="t-<?= e($tema) ?>" class="biblioteca-titulo"><span class="jp" aria-hidden="true"><?= $jp ?></span><?= e($nombre) ?></h2>
<p class="tenue estante-cargando"><a href="biblioteca.php?q=<?= rawurlencode('subject:' . $tema) ?>">Ver libros de <?= e(mb_strtolower($nombre)) ?></a></p>
</section>
<?php endforeach ?>
</div>
<?php pie(['biblioteca']);
