<?php
// Mis pedidos: lo que he comprado y, si tengo puesto, lo que me han pedido.
require __DIR__ . '/inc/vista.php';

$yo = exigir_sesion();
const ESTADOS = ['pendiente' => 'Pendiente de pago', 'pagado' => 'Pagado', 'enviado' => 'Enviado', 'entregado' => 'Entregado', 'cancelado' => 'Cancelado'];

$columnas = 'id,total,estado,creado_en,tienda:tiendas(slug,nombre),pedido_items(nombre_producto,cantidad,precio_unitario)';
$compras = sb_leer('pedidos', ['select' => $columnas, 'comprador_id' => 'eq.' . $yo['id'], 'order' => 'creado_en.desc', 'limit' => 50]);
$ventas = $yo['tienda'] ? sb_leer('pedidos', ['select' => $columnas . ',entrega', 'tienda_id' => 'eq.' . $yo['tienda']['id'], 'order' => 'creado_en.desc', 'limit' => 50]) : [];

function lista_pedidos(array $pedidos, bool $esVenta): void
{
    foreach ($pedidos as $p): ?>
<article class="pedido">
<p class="firma-cabeza"><span>Pedido #<?= (int) $p['id'] ?><?= $esVenta ? '' : ' · ' . e($p['tienda']['nombre'] ?? 'Puesto cerrado') ?></span><span class="tenue"><?= ESTADOS[$p['estado']] ?? e($p['estado']) ?> · <?= fecha_relativa($p['creado_en']) ?></span></p>
<ul>
<?php foreach ($p['pedido_items'] as $i): ?><li><?= (int) $i['cantidad'] ?> × <?= e($i['nombre_producto']) ?> <span class="tenue"><?= precio($i['precio_unitario']) ?></span></li><?php endforeach ?>
</ul>
<?php if ($esVenta && !empty($p['entrega'])): ?><p class="tenue">Entrega: <?= e($p['entrega']) ?></p><?php endif ?>
<p>Total: <?= precio($p['total']) ?></p>
</article>
<?php endforeach;
}

cabecera('Mis pedidos', 'mercado', ['portada', 'zonas', 'mercado']);
zona_cabeza('市場', 'Mis pedidos', 'Lo que compraste y lo que te han pedido en tu puesto.');
?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Lo que he comprado</h2>
<div class="marco-cuerpo">
<?php if (!$compras): ?>
<?= estado('vacio', 'No has pedido nada todavía.', '<a class="boton boton-fantasma" href="mercado.php">Ir al Mercado</a>') ?>
<?php else: lista_pedidos($compras, false); endif ?>
</div>
</section>
<?php if ($yo['tienda']): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Lo que me han pedido</h2>
<div class="marco-cuerpo">
<?php if (!$ventas): ?>
<?= estado('vacio', 'Tu puesto todavía no recibe pedidos.') ?>
<?php else: lista_pedidos($ventas, true); endif ?>
</div>
</section>
<?php endif ?>
<p class="tenue centro">El pago en línea no está activo en esta versión: los tratos se cierran por mensaje.</p>
<?php pie();
