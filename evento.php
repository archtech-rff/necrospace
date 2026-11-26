<?php
// Un evento: su boleto, quién va y la charla para organizarse (ir juntos,
// compartir fila, encargar cheki…).   evento.php?id=<número>
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/eventos.php';
require __DIR__ . '/inc/reportes.php';

$yo = yo();
$id = (int) ($_GET['id'] ?? 0);
$aqui = 'evento.php?id=' . $id;

$ev = $id > 0 ? sb_uno('eventos', ['select' => '*', 'id' => 'eq.' . $id]) : null;
if (!$ev) {
    http_response_code(404);
    cabecera('Evento no encontrado', 'eventos', ['portada', 'zonas', 'eventos']);
    echo estado('vacio', 'Ese evento no existe o todavía no se aprueba.', '<a class="boton boton-fantasma" href="eventos.php">Ver todos los eventos</a>');
    pie();
    exit;
}

if (es_post()) {
    if (!$yo) redirigir('entrar.php?volver=' . rawurlencode($aqui) . '#entrar');
    $accion = campo('accion');
    if (in_array($accion, ['voy', 'interesa', 'quitar'], true)) guardar_asistencia($id, $accion, $yo['id']);
    if ($accion === 'charla') {
        intentar(function () use ($id) {
            $texto = campo('contenido');
            if ($texto === '' || mb_strlen($texto) > 500) throw new ErrorSupabase('El mensaje lleva entre 1 y 500 caracteres.');
            sb_insertar('charlas', ['evento_id' => $id, 'contenido' => $texto], false);
        }, 'Publicado en la charla.');
        redirigir($aqui . '#charla');
    }
    if ($accion === 'borrar-charla') {
        intentar(fn() => sb_borrar('charlas', ['id' => 'eq.' . (int) campo('charla_id')]), 'Mensaje borrado.');
        redirigir($aqui . '#charla');
    }
    redirigir($aqui);
}

$asistencias = sb_leer('asistencias', ['select' => 'tipo,usuario_id,usuarios!asistencias_usuario_id_fkey(username,perfiles(nombre_visible,avatar_path,honmei))', 'evento_id' => 'eq.' . $id, 'order' => 'creado_en.asc', 'limit' => 300]);
$mio = null;
$van = [];
$interesa = [];
foreach ($asistencias as $a) {
    if ($yo && $a['usuario_id'] === $yo['id']) $mio = $a['tipo'];
    if ($a['tipo'] === 'voy') $van[] = persona($a['usuarios']);
    else $interesa[] = persona($a['usuarios']);
}
$charla = sb_leer('charlas', ['select' => 'id,contenido,creado_en,autor_id,usuarios!charlas_autor_id_fkey(username,perfiles(nombre_visible,avatar_path))', 'evento_id' => 'eq.' . $id, 'order' => 'creado_en.asc', 'limit' => 200]);
// otros eventos de la misma banda o en la misma ciudad, para el planeta
$cerca = sb_leer('eventos', ['select' => 'id,banda,ciudad,pais,lat,lon,fecha', 'estado' => 'eq.aprobado', 'fecha' => 'gte.' . hoy_mx(), 'limit' => 120]);

describir($ev['banda'] . ($ev['titulo'] !== '' ? ' · ' . $ev['titulo'] : '') . ' — ' . fecha_larga($ev['fecha']) . ' en ' . $ev['lugar'] . ', ' . $ev['ciudad'] . '. Mira quién va y organízate en NecroSpace.');
cabecera($ev['banda'], 'eventos', ['portada', 'zonas', 'eventos']);
escena_zona('tierra', '公演', $ev['banda'], ($ev['titulo'] !== '' ? $ev['titulo'] . ' · ' : '') . $ev['ciudad'] . ', ' . $ev['pais'],
    ['eventos' => eventos_para_mapa($cerca), 'foco' => (int) $ev['id']]);
?>
<p><a href="eventos.php">← Todos los eventos</a></p>
<?php if ($ev['estado'] !== 'aprobado'): ?>
<?= estado('vacio', $ev['estado'] === 'propuesto' ? 'Este evento está en revisión. Solo tú (y los admins) lo ven por ahora.' : 'Este evento no se aprobó.') ?>
<?php endif ?>
<div class="evento">
<div class="evento-principal">
<?= boleto($ev, $mio, $van, $aqui) ?>
<section class="marco evento-info" data-sombra>
<h2 class="marco-titulo">Detalles</h2>
<div class="marco-cuerpo">
<dl class="datos">
<dt>Cuándo</dt><dd><?= e(fecha_larga($ev['fecha'])) ?><?= $ev['hora'] ? ', ' . e(substr($ev['hora'], 0, 5)) . ' h' : '' ?></dd>
<dt>Dónde</dt><dd><?= e($ev['lugar']) ?>, <?= e($ev['ciudad']) ?> (<?= e($ev['pais']) ?>)</dd>
<?php if ($ev['enlace']): ?><dt>Oficial</dt><dd><a href="<?= e($ev['enlace']) ?>" rel="noopener nofollow" target="_blank">Ver anuncio y boletos ↗</a></dd><?php endif ?>
</dl>
<?php if ($ev['descripcion'] !== ''): ?><p><?= parrafos($ev['descripcion']) ?></p><?php endif ?>
</div>
</section>

<section class="marco" data-sombra id="charla">
<h2 class="marco-titulo">Charla del evento</h2>
<div class="marco-cuerpo">
<p class="pista">Para organizarse: quién va de qué ciudad, compartir transporte o fila, encargar cheki o merch a quien sí va.</p>
<?php if (!$charla): ?>
<?= estado('vacio', 'Nadie ha escrito todavía. Rompe el hielo.') ?>
<?php else: ?>
<ol class="charla">
<?php foreach ($charla as $c): $p = persona($c['usuarios']); ?>
<li class="charla-mensaje<?= $yo && $c['autor_id'] === $yo['id'] ? ' charla-mia' : '' ?>">
<a href="cripta.php?u=<?= rawurlencode($p['username']) ?>"><?= retrato($p, 'retrato-chico') ?></a>
<div><p class="charla-cabeza"><?= enlace_cripta($p) ?> <span class="tenue"><?= fecha_relativa($c['creado_en']) ?></span></p>
<p><?= parrafos($c['contenido']) ?></p>
<?php if ($yo && ($c['autor_id'] === $yo['id'] || $yo['rol'] === 'admin')): ?>
<form method="post" action="<?= e($aqui) ?>" class="en-linea" data-confirmar="¿Borrar este mensaje?"><?= campo_sello() ?><input type="hidden" name="accion" value="borrar-charla"><input type="hidden" name="charla_id" value="<?= (int) $c['id'] ?>"><button type="submit" class="enlace">Borrar</button></form>
<?php endif ?></div>
</li>
<?php endforeach ?>
</ol>
<?php endif ?>
<?php if ($yo && $ev['estado'] === 'aprobado'): ?>
<form method="post" action="<?= e($aqui) ?>" class="formulario"><?= campo_sello() ?><input type="hidden" name="accion" value="charla">
<label for="charla-texto" class="visualmente-oculto">Tu mensaje</label>
<textarea id="charla-texto" name="contenido" rows="2" maxlength="500" required placeholder="Voy desde Puebla, ¿alguien comparte camión?"></textarea>
<div><button type="submit" class="boton boton-chico">Publicar</button></div></form>
<?php elseif (!$yo): ?>
<p class="tenue"><a href="entrar.php?volver=<?= rawurlencode($aqui) ?>#entrar">Entra</a> para escribir.</p>
<?php endif ?>
</div>
</section>
</div>

<aside class="evento-lado">
<section class="marco" data-sombra>
<h2 class="marco-titulo">Van <?= count($van) ?></h2>
<div class="marco-cuerpo">
<?php if (!$van): ?><p class="tenue">Sé la primera alma en apuntarse.</p><?php else: ?>
<ul class="almas">
<?php foreach ($van as $p): ?>
<li><a href="cripta.php?u=<?= rawurlencode($p['username']) ?>"><?= retrato($p, 'retrato-chico') ?><span><?= e($p['nombre_visible'] ?? $p['username']) ?><?php if (!empty($p['honmei'])): ?><small class="tenue">honmei: <?= e($p['honmei']) ?></small><?php endif ?></span></a>
<?php if ($yo && $p['username'] !== $yo['username']): ?><a class="enlace almas-dm" href="mensajes.php?con=nuevo&amp;u=<?= rawurlencode($p['username']) ?>" title="Mandarle un mensaje" aria-label="Mandarle un mensaje a <?= e($p['nombre_visible'] ?? $p['username']) ?>">✉</a><?php endif ?></li>
<?php endforeach ?>
</ul>
<?php endif ?>
<?php if ($interesa): ?><p class="tenue"><?= count($interesa) ?> más lo tienen en la mira.</p><?php endif ?>
</div>
</section>
<?= boton_reportar('evento', $id, $aqui) ?>
</aside>
</div>
<?php pie();
