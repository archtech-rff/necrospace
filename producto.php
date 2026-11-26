<?php
// Un producto del Mercado.  producto.php?id=<número>
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/mercado.php';
require __DIR__ . '/inc/reportes.php';

$yo = yo();
$id = (int) ($_GET['id'] ?? 0);
$producto = $id > 0 ? sb_uno('productos', [
    'select' => 'id,nombre,descripcion,precio,stock,imagen_path,categoria,activo,tienda:tiendas(id,slug,nombre,dueno_id)',
    'id' => 'eq.' . $id,
]) : null;

if (!$producto || !$producto['tienda']) {
    http_response_code(404);
    cabecera('Ya no está', 'mercado', ['portada', 'zonas', 'mercado']);
    zona_cabeza('市場', 'Ya no está');
    echo estado('vacio', 'Este producto ya no está a la venta.', '<a class="boton boton-fantasma" href="mercado.php">Volver al Mercado</a>');
    pie();
    exit;
}

$tienda = $producto['tienda'];
$esMio = $yo && $tienda['dueno_id'] === $yo['id'];
$vendedor = $esMio ? null : sb_uno('usuarios', ['select' => 'username', 'id' => 'eq.' . $tienda['dueno_id']]);
$imagen = url_publica($producto['imagen_path']) ?: 'assets/sin-foto.svg';

// más cosas del mismo puesto, para seguir viendo
$mas = [];
try {
    $mas = sb_leer('productos', ['select' => 'id,nombre,precio,stock,imagen_path,categoria', 'tienda_id' => 'eq.' . (int) $tienda['id'], 'activo' => 'eq.true', 'id' => 'neq.' . $id, 'order' => 'creado_en.desc', 'limit' => 4]);
} catch (ErrorSupabase) {}

cabecera($producto['nombre'], 'mercado', ['portada', 'zonas', 'mercado']);
?>
<p><a href="tienda.php?t=<?= rawurlencode($tienda['slug']) ?>">← <?= e($tienda['nombre']) ?></a></p>
<div class="ficha ficha-producto">
<img class="ficha-imagen" data-sombra src="<?= e($imagen) ?>" alt="<?= e($producto['nombre']) ?>" width="480" height="480">
<section class="marco" data-sombra>
<h2 class="marco-titulo"><?= e($producto['nombre']) ?></h2>
<div class="marco-cuerpo">
<p class="ficha-precio"><?= precio($producto['precio']) ?></p>
<p class="tenue"><?= CATEGORIAS[$producto['categoria']] ?? 'Otros' ?> · <?= (int) $producto['stock'] > 0 ? (int) $producto['stock'] . ' disponibles' : 'Agotado' ?><?= $producto['activo'] ? '' : ' · oculto' ?></p>
<?php if ($producto['descripcion'] !== ''): ?><p class="bio"><?= parrafos($producto['descripcion']) ?></p><?php endif ?>
<?php if ($esMio): ?>
<p><a class="boton boton-fantasma" href="mi-tienda.php#productos">Editar en mi puesto</a></p>
<?php else: ?>
<?php if ($vendedor): ?><p><a class="boton" href="<?= $yo ? 'mensajes.php?con=nuevo&amp;u=' . rawurlencode($vendedor['username']) : 'entrar.php?volver=' . rawurlencode('producto.php?id=' . $id) . '#entrar' ?>">Pedírselo al vendedor</a></p><?php endif ?>
<p class="tenue">El trato se cierra por mensaje: ahí acuerdan el pago y la entrega.</p>
<?php endif ?>
<p class="tenue">Vende <a href="tienda.php?t=<?= rawurlencode($tienda['slug']) ?>"><?= e($tienda['nombre']) ?></a></p>
<?php if (!$esMio): ?><?= boton_reportar('producto', $id, 'producto.php?id=' . $id) ?><?php endif ?>
</div>
</section>
</div>
<?php if ($mas): ?>
<section class="puesto-seccion ficha-mas" aria-labelledby="t-mas">
<h2 class="puesto-seccion-titulo" id="t-mas"><span class="jp" aria-hidden="true">同じ店</span>Más de <?= e($tienda['nombre']) ?></h2>
<div class="productos puesto-productos"><?php foreach ($mas as $p) echo tarjeta_producto($p); ?></div>
</section>
<?php endif ?>
<?php pie();
