<?php
// Notificaciones: quién te siguió, firmó tu muro, le dejó flores a lo tuyo,
// te respondió o aprobó tu evento. Al abrir esta página quedan como leídas.
require __DIR__ . '/inc/vista.php';

$yo = exigir_sesion();
$avisos = sb_leer('notificaciones', [
    'select' => 'id,tipo,texto,enlace,leida,creado_en,actor:usuarios!notificaciones_actor_id_fkey(username,perfiles(nombre_visible,avatar_path))',
    'usuario_id' => 'eq.' . $yo['id'], 'order' => 'creado_en.desc', 'limit' => 60,
]);
if (array_filter($avisos, fn($n) => !$n['leida'])) {
    try { sb_rpc('leer_notificaciones'); } catch (ErrorSupabase) {}
}
olvidar_pendientes();

$iconos = ['sigue' => '✚', 'muro' => '✎', 'flor' => '❀', 'reaccion' => '❀', 'respuesta' => '↩', 'pagina' => '書', 'evento' => '公', 'charla' => '✉'];
cabecera('Notificaciones', 'notificaciones', ['portada', 'zonas', 'social']);
zona_cabeza('知らせ', 'Notificaciones');
?>
<section class="notificaciones">
<?php if (!$avisos): ?>
<?= estado('vacio', 'Nada nuevo por aquí. Publica en la Comunidad o apúntate a un live para que la gente te encuentre.', '<a class="boton boton-fantasma" href="aquelarre.php">Ir a la Comunidad</a>') ?>
<?php endif ?>
<?php foreach ($avisos as $n): $actor = $n['actor'] ? persona($n['actor']) : null; ?>
<a class="notificacion<?= $n['leida'] ? '' : ' nueva' ?>" href="<?= e($n['enlace']) ?>">
<?= $actor ? retrato($actor, 'retrato-chico') : '<span class="retrato retrato-chico retrato-vacio">✦</span>' ?>
<span class="notificacion-icono" aria-hidden="true"><?= $iconos[$n['tipo']] ?? '✦' ?></span>
<span class="notificacion-texto"><?= e($n['texto']) ?><span class="tenue"><?= fecha_relativa($n['creado_en']) ?></span></span>
</a>
<?php endforeach ?>
</section>
<?php pie();
