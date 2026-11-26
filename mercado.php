<?php
// Mercado: arriba el Bazar de fans (cualquiera vende, cambia o busca entre fans) y
// abajo los puestos de quienes tienen suscripción de vendedor, con pago en línea.
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/mercado.php';
require __DIR__ . '/inc/social.php';

$yo = yo();
$categoria = isset(CATEGORIAS[$_GET['cat'] ?? '']) ? $_GET['cat'] : '';

$consulta = [
    'select' => 'id,nombre,precio,stock,imagen_path,categoria,tienda:tiendas(slug,nombre)',
    'activo' => 'eq.true',
    'order' => 'creado_en.desc',
    'limit' => 60,
];
if ($categoria !== '') $consulta['categoria'] = 'eq.' . $categoria;
$productos = sb_leer('productos', $consulta);
$bazar = sb_leer('anuncios', ['select' => 'id,tipo,categoria,titulo,banda,precio,ciudad,imagen_path,estado,usuarios!anuncios_autor_id_fkey(username,perfiles(nombre_visible))', 'estado' => 'eq.activo', 'order' => 'creado_en.desc', 'limit' => 8]);
$filtroTiendas = ['activa' => 'eq.true', 'suspendida' => 'eq.false', 'order' => 'creado_en.desc', 'limit' => 30];
try {
    $tiendas = sb_leer('tiendas', ['select' => 'slug,nombre,descripcion,logo_path,fachada,color'] + $filtroTiendas);
} catch (ErrorSupabase) {
    $tiendas = sb_leer('tiendas', ['select' => 'slug,nombre,descripcion,logo_path'] + $filtroTiendas);   // sin 10_puestos.sql
}
// Lo que cada local enseña en su vitrina.
$vitrinas = [];
foreach ($productos as $p) $vitrinas[$p['tienda']['slug'] ?? ''][] = $p;

cabecera('Mercado', 'mercado', ['portada', 'zonas', 'mercado', 'social']);
zona_cabeza('市場', 'Mercado', 'Cheki, discos y merch entre fans, y puestos de ropa y arte hechos por la gente de la ciudad.');
?>
<section class="calle" aria-labelledby="calle-titulo">
<div class="calle-cabeza">
<h2 id="calle-titulo">Calle de los puestos <span lang="ja">商店街</span></h2>
<p class="tenue">Gira la rueda del ratón o arrastra para recorrer la calle. Cada vendedor decora su local.</p>
</div>
<div class="calle-vista">
<div class="calle-cielo" aria-hidden="true"></div>
<div class="calle-pista" tabindex="0" aria-label="Puestos de la calle; usa las flechas del teclado para recorrerla">
<span class="calle-arco" aria-hidden="true"><span lang="ja">市場通り</span></span>
<?php foreach ($tiendas as $i => $t): ?>
<?= fachada($t, $vitrinas[$t['slug']] ?? []) ?>
<span class="farola" aria-hidden="true"></span>
<?php endforeach ?>
<?php for ($i = count($tiendas); $i < 6; $i++): ?>
<a class="local local-lote" href="mi-tienda.php"><span class="local-techo" aria-hidden="true"></span><span class="local-letrero">Se renta</span><span class="local-vitrina"><span class="local-vacio">Abre tu puesto aquí</span></span><span class="local-puerta" aria-hidden="true"></span></a>
<span class="farola" aria-hidden="true"></span>
<?php endfor ?>
<span class="calle-fin" aria-hidden="true"></span>
</div>
<button type="button" class="calle-flecha calle-flecha-izq" data-dir="-1" aria-label="Ver los puestos anteriores">‹</button>
<button type="button" class="calle-flecha calle-flecha-der" data-dir="1" aria-label="Ver más puestos">›</button>
</div>
<p class="centro">
<?php if ($yo && $yo['tienda']): ?>
<a class="boton boton-fantasma" href="mi-tienda.php">Administrar mi puesto</a>
<?php else: ?>
<a class="boton boton-fantasma" href="mi-tienda.php">Abrir mi puesto</a>
<?php endif ?>
<?php if ($yo): ?> <a class="boton boton-fantasma" href="pedidos.php">Mis pedidos</a><?php endif ?>
</p>
</section>

<section class="marco mercado-bazar" data-sombra>
<h2 class="marco-titulo">Bazar de fans</h2>
<div class="marco-cuerpo">
<p class="mercado-intro">Vende, cambia o busca entre fans: cheki, CDs, merch, ropa, revistas. <strong>Publicar es gratis</strong> y el trato se cierra por mensaje.</p>
<?php if ($bazar): ?><div class="anuncios anuncios-chicos"><?php foreach ($bazar as $n) echo tarjeta_anuncio($n); ?></div><?php else: ?><?= estado('vacio', 'Todavía nadie publica en el bazar.') ?><?php endif ?>
<p class="centro"><a class="boton" href="bazar.php">Ver todo el bazar</a> <a class="boton boton-fantasma" href="bazar.php#publicar">Publicar un anuncio</a></p>
</div>
</section>

<h2 class="eventos-titulo centro mercado-subtitulo">Todo lo que venden los puestos</h2>

<nav class="capitulos" aria-label="Categorías">
<a href="mercado.php" data-suave<?= $categoria === '' ? ' aria-current="page"' : '' ?>>Todo</a>
<?php foreach (CATEGORIAS as $id => $nombre): ?>
<a href="mercado.php?cat=<?= $id ?>" data-suave<?= $id === $categoria ? ' aria-current="page"' : '' ?>><?= $nombre ?></a>
<?php endforeach ?>
</nav>

<?php if (!$productos): ?>
<?= estado('vacio', $categoria === '' ? 'Todavía no hay nada a la venta. Abre el primer puesto.' : 'No hay nada en esta categoría todavía.', '<a class="boton boton-fantasma" href="mi-tienda.php">Abrir mi puesto</a>') ?>
<?php else: ?>
<section class="aparador" aria-label="Productos">
<div class="faroles" aria-hidden="true"><span class="farol"></span><span class="farol"></span><span class="farol"></span><span class="farol"></span></div>
<div class="productos">
<?php foreach ($productos as $p) echo tarjeta_producto($p); ?>
</div>
</section>
<?php endif ?>
<?php pie(['calle']);
