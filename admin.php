<?php
// Panel de moderación: reportes y puestos. Solo entra quien tiene rol 'admin';
// además, la base revisa el rol otra vez en cada acción.
require __DIR__ . '/inc/vista.php';

$yo = exigir_sesion();
if ($yo['rol'] !== 'admin') {
    http_response_code(403);
    cabecera('Solo admins', '', ['portada', 'zonas']);
    echo estado('error', 'Esta página es solo para quienes cuidan la ciudad.', '<a class="boton boton-fantasma" href="index.php">Volver a la ciudad</a>');
    pie();
    exit;
}

if (es_post()) {
    switch (campo('accion')) {
        case 'reporte':   // estado: 'resuelto' o 'descartado'
            intentar(fn() => sb_rpc('resolver_reporte', ['p_reporte_id' => (int) campo('reporte'), 'p_estado' => campo('estado')]), 'Reporte cerrado.');
            break;
        case 'evento':    // estado: 'aprobado' o 'rechazado'
            intentar(fn() => sb_rpc('moderar_evento', ['p_evento' => (int) campo('evento'), 'p_estado' => campo('estado')]),
                campo('estado') === 'aprobado' ? 'Evento aprobado: ya aparece en el planeta.' : 'Evento rechazado.');
            break;
        case 'suspender':
            intentar(fn() => sb_rpc('suspender_tienda', ['p_tienda_id' => (int) campo('tienda'), 'p_suspendida' => campo('suspendida') === '1']), 'Puesto actualizado.');
            break;
    }
    redirigir('admin.php');
}

$reportes = sb_leer('reportes', [
    'select' => 'id,tipo,objetivo_id,motivo,creado_en,quien:usuarios!reportes_reportante_id_fkey(username,perfiles(nombre_visible))',
    'estado' => 'eq.pendiente',
    'order' => 'creado_en.asc',
    'limit' => 100,
]);
$propuestos = sb_leer('eventos', [
    'select' => 'id,banda,titulo,fecha,hora,lugar,ciudad,pais,enlace,descripcion,creado_en,quien:usuarios!eventos_propuesto_por_fkey(username,perfiles(nombre_visible))',
    'estado' => 'eq.propuesto', 'order' => 'fecha.asc', 'limit' => 100,
]);
$tiendas = sb_leer('tiendas', ['select' => 'id,slug,nombre,activa,suspendida', 'order' => 'creado_en.desc', 'limit' => 100]);

// Dónde ver lo que se reportó.
function enlace_reportado(string $tipo, string $id): ?string
{
    return match ($tipo) {
        'tumba' => 'tumba.php?id=' . (int) $id,
        'hilo' => 'hilo.php?id=' . (int) $id,
        'producto' => 'producto.php?id=' . (int) $id,
        'vela' => 'capilla.php',
        'evento' => 'evento.php?id=' . (int) $id,
        'anuncio' => 'anuncio.php?id=' . (int) $id,
        'publicacion' => 'aquelarre.php#pub-' . (int) $id,
        default => null,
    };
}

try {
    $ingresos = sb_rpc('ingresos');
} catch (ErrorSupabase) {
    $ingresos = null;   // la base aún no tiene 11_pagos_prueba.sql
}

cabecera('Moderación', '', ['portada', 'zonas', 'relicario']);
zona_cabeza('番人', 'Moderación');
?>
<?php if ($ingresos): ?>
<section class="marco">
<h2 class="marco-titulo">Lo que ha ganado NecroSpace</h2>
<div class="marco-cuerpo">
<div class="ingresos">
<div><strong><?= precio($ingresos['total']) ?></strong>en total</div>
<div><strong><?= precio($ingresos['suscripciones']) ?></strong>por suscripciones de vendedor</div>
<div><strong><?= precio($ingresos['obolos']) ?></strong>por paquetes de óbolos</div>
<div><strong><?= (int) $ingresos['vendedores'] ?></strong>vendedores con suscripción vigente</div>
</div>
<p class="tenue">Pagos aprobados: <?= (int) $ingresos['pagos'] ?>. Los pagos están en modo de prueba. Además, cada venta en un puesto deja una comisión a NecroSpace.</p>
</div>
</section>
<?php endif ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Reportes pendientes</h2>
<div class="marco-cuerpo">
<?php if (!$reportes): ?><?= estado('vacio', 'No hay reportes pendientes. La ciudad duerme tranquila.') ?><?php endif ?>
<?php foreach ($reportes as $r): $quien = persona($r['quien']); $ver = enlace_reportado($r['tipo'], $r['objetivo_id']); ?>
<article class="pedido">
<p class="firma-cabeza"><span><?= e(ucfirst($r['tipo'])) ?> #<?= e($r['objetivo_id']) ?><?php if ($ver): ?> · <a href="<?= e($ver) ?>">ver</a><?php endif ?></span><span class="tenue">por <?= e($quien['nombre_visible'] ?? $quien['username']) ?> · <?= fecha_relativa($r['creado_en']) ?></span></p>
<p><?= e($r['motivo']) ?></p>
<div class="fila">
<form method="post"><?= campo_sello() ?><input type="hidden" name="accion" value="reporte"><input type="hidden" name="reporte" value="<?= (int) $r['id'] ?>"><input type="hidden" name="estado" value="resuelto"><button type="submit" class="boton boton-chico">Ya lo atendí</button></form>
<form method="post"><?= campo_sello() ?><input type="hidden" name="accion" value="reporte"><input type="hidden" name="reporte" value="<?= (int) $r['id'] ?>"><input type="hidden" name="estado" value="descartado"><button type="submit" class="boton boton-chico boton-fantasma">Descartar</button></form>
</div>
</article>
<?php endforeach ?>
</div>
</section>

<section class="marco" data-sombra id="eventos">
<h2 class="marco-titulo">Eventos por revisar</h2>
<div class="marco-cuerpo">
<?php if (!$propuestos): ?><?= estado('vacio', 'No hay eventos propuestos.') ?><?php endif ?>
<?php foreach ($propuestos as $ev): $quien = persona($ev['quien']); ?>
<article class="pedido">
<p class="firma-cabeza"><span><strong><?= e($ev['banda']) ?></strong><?= $ev['titulo'] !== '' ? ' · ' . e($ev['titulo']) : '' ?></span><span class="tenue">propuso <?= e($quien['nombre_visible'] ?? $quien['username']) ?> · <?= fecha_relativa($ev['creado_en']) ?></span></p>
<p><?= e($ev['fecha']) ?><?= $ev['hora'] ? ' ' . e(substr($ev['hora'], 0, 5)) : '' ?> · <?= e($ev['lugar']) ?>, <?= e($ev['ciudad']) ?> (<?= e($ev['pais']) ?>)</p>
<?php if ($ev['enlace']): ?><p><a href="<?= e($ev['enlace']) ?>" target="_blank" rel="noopener nofollow">Revisar el enlace oficial ↗</a></p><?php else: ?><p class="tenue">Sin enlace: búscalo antes de aprobar.</p><?php endif ?>
<?php if ($ev['descripcion'] !== ''): ?><p class="tenue"><?= e($ev['descripcion']) ?></p><?php endif ?>
<div class="fila">
<form method="post"><?= campo_sello() ?><input type="hidden" name="accion" value="evento"><input type="hidden" name="evento" value="<?= (int) $ev['id'] ?>"><input type="hidden" name="estado" value="aprobado"><button type="submit" class="boton boton-chico">Aprobar</button></form>
<form method="post"><?= campo_sello() ?><input type="hidden" name="accion" value="evento"><input type="hidden" name="evento" value="<?= (int) $ev['id'] ?>"><input type="hidden" name="estado" value="rechazado"><button type="submit" class="boton boton-chico boton-fantasma">Rechazar</button></form>
</div>
</article>
<?php endforeach ?>
</div>
</section>

<section class="marco" data-sombra>
<h2 class="marco-titulo">Puestos</h2>
<div class="marco-cuerpo">
<?php if (!$tiendas): ?><?= estado('vacio', 'Todavía no hay puestos.') ?><?php endif ?>
<?php foreach ($tiendas as $t): ?>
<form method="post" class="top-fila"><?= campo_sello() ?><input type="hidden" name="accion" value="suspender"><input type="hidden" name="tienda" value="<?= (int) $t['id'] ?>"><input type="hidden" name="suspendida" value="<?= $t['suspendida'] ? '0' : '1' ?>">
<a href="tienda.php?t=<?= rawurlencode($t['slug']) ?>"><?= e($t['nombre']) ?></a>
<span class="tenue"><?= $t['suspendida'] ? 'Suspendido' : ($t['activa'] ? 'Abierto' : 'Cerrado por su dueño') ?></span>
<button type="submit" class="boton boton-chico boton-fantasma"><?= $t['suspendida'] ? 'Quitar suspensión' : 'Suspender' ?></button></form>
<?php endforeach ?>
</div>
</section>
<?php pie();
