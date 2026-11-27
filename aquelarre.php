<?php
// Comunidad: el feed de la comunidad. Publicaciones cortas (con imagen si quieres),
// flores, respuestas y lo que van haciendo los demás: canciones que invocan,
// lives a los que van, cosas que venden y hilos que abren.
if (isset($_GET['nuevas'])) define('YO_LIGERO', true);
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/eventos.php';
require __DIR__ . '/inc/social.php';

$yo = yo();
$ver = ($_GET['ver'] ?? '') === 'sigo' && $yo ? 'sigo' : 'todo';
$aqui = 'aquelarre.php' . ($ver === 'sigo' ? '?ver=sigo' : '');

// ¿Hay publicaciones nuevas desde la última que veo? El feed pregunta esto cada rato
// (js/feed.js) y, si hay, enseña "Ver N publicaciones nuevas", como en Twitter.
if (isset($_GET['nuevas'])) {
    $desde = max(0, (int) $_GET['nuevas']);
    $filtro = ['select' => 'id', 'id' => 'gt.' . $desde, 'order' => 'id.desc', 'limit' => 20];
    if ($yo) $filtro['autor_id'] = 'neq.' . $yo['id'];
    $n = 0;
    try {
        if ($ver === 'sigo') {
            $sigo = array_column(sb_leer('amistades', ['select' => 'amigo_id', 'usuario_id' => 'eq.' . $yo['id']]), 'amigo_id');
            $n = $sigo ? count(sb_leer('publicaciones', ['autor_id' => 'in.(' . implode(',', $sigo) . ')'] + $filtro)) : 0;
        } else {
            $n = count(sb_leer('publicaciones', $filtro));
        }
    } catch (ErrorSupabase) {}
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['nuevas' => $n]);
    exit;
}

if (es_post()) {
    if (!$yo) redirigir('entrar.php?volver=aquelarre.php#entrar');
    $pub = (int) campo('publicacion');
    switch (campo('accion')) {
        case 'publicar':
            intentar(function () use ($yo) {
                $texto = campo('contenido');
                if ($texto === '' || mb_strlen($texto) > 500) throw new ErrorSupabase('La publicación lleva entre 1 y 500 caracteres.');
                $imagen = sb_subir_imagen('imagen', 'aquelarre', $yo['id']);
                sb_insertar('publicaciones', ['contenido' => $texto, 'imagen_path' => $imagen], false);
            }, 'Publicado en la Comunidad.');
            break;
        case 'flor':
            intentar(fn() => sb_insertar('reacciones', ['publicacion_id' => $pub], false));
            break;
        case 'quitar-flor':
            intentar(fn() => sb_borrar('reacciones', ['publicacion_id' => 'eq.' . $pub, 'usuario_id' => 'eq.' . $yo['id']]));
            break;
        case 'responder':
            intentar(function () use ($pub) {
                $texto = campo('contenido');
                if ($texto === '' || mb_strlen($texto) > 300) throw new ErrorSupabase('La respuesta lleva entre 1 y 300 caracteres.');
                sb_insertar('respuestas', ['publicacion_id' => $pub, 'contenido' => $texto], false);
            });
            break;
        case 'borrar':
            intentar(fn() => sb_borrar('publicaciones', ['id' => 'eq.' . $pub]), 'Publicación borrada.');
            break;
    }
    redirigir($aqui . ($pub ? '#pub-' . $pub : ''));
}

// ── Datos ───────────────────────────────────────────────────────────────────
// Primero el feed (hace falta para saber qué publicaciones hay); lo demás va junto, en paralelo.
$actividad = sb_rpc('actividad', ['p_limite' => 50, 'p_solo_sigo' => $ver === 'sigo']) ?? [];
$pubs = array_map(fn($a) => (int) $a['id'], array_filter($actividad, fn($a) => $a['tipo'] === 'publicacion'));
$lista = implode(',', $pubs);
$juntas = [
    'proximos' => ['leer', 'eventos', ['select' => 'id,banda,fecha,ciudad,asistentes_count', 'estado' => 'eq.aprobado', 'fecha' => 'gte.' . hoy_mx(), 'order' => 'fecha.asc', 'limit' => 4]],
    'usuarios' => ['leer', 'usuarios', ['select' => 'id,username,perfiles(nombre_visible,avatar_path,banda_favorita,honmei)', 'order' => 'creado_en.desc', 'limit' => 20]],
];
if ($pubs) $juntas['respuestas'] = ['leer', 'respuestas', ['select' => 'publicacion_id,contenido,creado_en,usuarios!respuestas_autor_id_fkey(username,perfiles(nombre_visible,avatar_path))', 'publicacion_id' => 'in.(' . $lista . ')', 'order' => 'creado_en.asc', 'limit' => 300]];
if ($pubs && $yo) $juntas['flores'] = ['leer', 'reacciones', ['select' => 'publicacion_id', 'usuario_id' => 'eq.' . $yo['id'], 'publicacion_id' => 'in.(' . $lista . ')']];
if ($yo) $juntas['sigo'] = ['leer', 'amistades', ['select' => 'amigo_id', 'usuario_id' => 'eq.' . $yo['id']]];
$datos = sb_varios($juntas);

$respuestas = [];
foreach (sb_dato($datos['respuestas'] ?? []) as $r) $respuestas[$r['publicacion_id']][] = $r;
$misFlores = [];
foreach (sb_dato($datos['flores'] ?? []) as $r) $misFlores[$r['publicacion_id']] = true;
$proximos = sb_dato($datos['proximos']);
// almas para seguir: las más nuevas que todavía no sigo
$sigo = array_column(sb_dato($datos['sigo'] ?? []), 'amigo_id');
$sugeridas = array_slice(array_values(array_filter(
    sb_dato($datos['usuarios']),
    fn($u) => !$yo || ($u['id'] !== $yo['id'] && !in_array($u['id'], $sigo, true))
)), 0, 5);

cabecera('Comunidad', 'aquelarre', ['portada', 'zonas', 'social']);
zona_cabeza('集会', 'Comunidad', 'Lo que pasa en la ciudad: publicaciones, canciones, lives y tratos entre fans.');
?>
<div class="aquelarre">
<div class="feed">
<?php if ($yo): ?>
<form method="post" action="<?= e($aqui) ?>" class="componer" enctype="multipart/form-data">
<?= campo_sello() ?><input type="hidden" name="accion" value="publicar">
<?= retrato(['username' => $yo['username'], 'nombre_visible' => $yo['nombre_visible'], 'avatar_path' => $yo['avatar_path'] ?? null], 'retrato-chico') ?>
<div class="componer-cuerpo">
<label for="pub-texto" class="visualmente-oculto">Qué quieres contar</label>
<textarea id="pub-texto" name="contenido" rows="2" maxlength="500" required placeholder="¿Qué escuchas hoy? ¿Ya tienes boleto?" data-contar="pub-cuenta"></textarea>
<div class="componer-pie">
<label class="adjuntar"><input type="file" name="imagen" accept="image/png,image/jpeg,image/webp,image/gif"><span>Agregar imagen</span></label>
<span class="pista" id="pub-cuenta"></span>
<button type="submit" class="boton boton-chico">Publicar</button>
</div>
</div>
</form>
<?php else: ?>
<p class="componer componer-fuera"><a class="boton" href="entrar.php?volver=aquelarre.php#entrar">Entra</a> <span>para publicar, dejar flores y responder.</span></p>
<?php endif ?>

<button type="button" class="feed-nuevas" id="feed-nuevas" hidden data-url="<?= e($aqui) ?>"></button>

<nav class="capitulos" aria-label="Qué ver">
<a href="aquelarre.php" data-suave<?= $ver === 'todo' ? ' aria-current="page"' : '' ?>>Toda la ciudad</a>
<?php if ($yo): ?><a href="aquelarre.php?ver=sigo" data-suave<?= $ver === 'sigo' ? ' aria-current="page"' : '' ?>>De quienes sigo</a><?php endif ?>
</nav>

<?php if (!$actividad): ?>
<?= estado('vacio', $ver === 'sigo' ? 'Las almas que sigues no han hecho nada todavía. Sigue a más gente desde sus perfiles.' : 'La Comunidad está en silencio. Publica lo primero.') ?>
<?php endif ?>
<?= pintar_actividad($actividad, fn($a) => entrada_publicacion($a, isset($misFlores[$a['id']]), $respuestas[$a['id']] ?? [], $aqui)) ?>
</div>

<aside class="aquelarre-lado">
<section class="lado-caja">
<h2>Próximos lives</h2>
<?php if (!$proximos): ?><p class="tenue">Sin eventos por ahora.</p><?php endif ?>
<?php foreach ($proximos as $p): ?>
<a class="mini-evento" href="evento.php?id=<?= (int) $p['id'] ?>"><span class="mini-fecha"><?= date('j', strtotime($p['fecha'])) ?><small><?= e(mb_substr(MESES[(int) date('n', strtotime($p['fecha'])) - 1], 0, 3)) ?></small></span><span><strong><?= e($p['banda']) ?></strong><span class="tenue"><?= e($p['ciudad']) ?> · <?= (int) $p['asistentes_count'] ?> van</span></span></a>
<?php endforeach ?>
<a class="enlace-mas" href="eventos.php">Ver el mapa de eventos</a>
</section>
<?php if ($sugeridas): ?>
<section class="lado-caja">
<h2>Almas para seguir</h2>
<?php foreach ($sugeridas as $u): $p = persona($u); ?>
<a class="mini-alma" href="cripta.php?u=<?= rawurlencode($p['username']) ?>"><?= retrato($p, 'retrato-chico') ?><span><strong><?= e($p['nombre_visible'] ?? $p['username']) ?></strong><?php if (!empty($p['banda_favorita']) || !empty($p['honmei'])): ?><span class="tenue"><?= e(trim(($p['banda_favorita'] ?? '') . (!empty($p['honmei']) ? ' · honmei: ' . $p['honmei'] : ''), ' ·')) ?></span><?php endif ?></span></a>
<?php endforeach ?>
</section>
<?php endif ?>
</aside>
</div>
<?php pie(['feed']);
