<?php
// El puesto de un vendedor.  tienda.php?t=<slug>
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/mercado.php';
require __DIR__ . '/inc/reportes.php';

$yo = yo();
$slug = mb_strtolower(trim((string) ($_GET['t'] ?? '')));
$tienda = preg_match('/^[a-z0-9-]{3,40}$/', $slug) ? sb_uno('tiendas', [
    'select' => 'id,slug,nombre,descripcion,logo_path,banner_path,activa,suspendida,dueno_id,dueno:usuarios!tiendas_dueno_id_fkey(username,perfiles(nombre_visible,avatar_path))',
    'slug' => 'eq.' . $slug,
]) : null;
if ($tienda) {
    try {
        $tienda += sb_uno('tiendas', ['select' => 'fachada,color', 'id' => 'eq.' . $tienda['id']]) ?? [];
    } catch (ErrorSupabase) {
        // sin 10_puestos.sql: fachada de toldo
    }
}

if (!$tienda) {
    http_response_code(404);
    cabecera('Puesto cerrado', 'mercado', ['portada', 'zonas']);
    echo estado('vacio', 'Este puesto no existe o está cerrado.', '<a class="boton boton-fantasma" href="mercado.php">Volver al Mercado</a>');
    pie();
    exit;
}

$esMia = $yo && $tienda['dueno_id'] === $yo['id'];
$productos = sb_leer('productos', [
    'select' => 'id,nombre,precio,stock,imagen_path,categoria',
    'tienda_id' => 'eq.' . $tienda['id'],
    'activo' => 'eq.true',
    'order' => 'creado_en.desc',
]);
$dueno = persona($tienda['dueno']);
$banner = url_publica($tienda['banner_path']);

$color = es_color($tienda['color'] ?? null) ? $tienda['color'] : '#c2253a';
// productos agrupados por categoría, en el orden de CATEGORIAS
$porCategoria = [];
foreach ($productos as $p) $porCategoria[$p['categoria'] ?? 'otros'][] = $p;
uksort($porCategoria, fn($a, $b) => array_search($a, array_keys(CATEGORIAS)) <=> array_search($b, array_keys(CATEGORIAS)));
$disponibles = count(array_filter($productos, fn($p) => (int) $p['stock'] > 0));
// con pocas cosas, un solo aparador (separarlas dejaría huecos); con muchas, por categoría
$agrupar = count($productos) >= 9 && count($porCategoria) > 1;
$secciones = $agrupar ? $porCategoria : ['todo' => $productos];
const CATEGORIAS_JP = ['ropa' => '服', 'accesorios' => '装飾', 'musica' => '音楽', 'arte' => '芸術', 'maquillaje' => '化粧', 'otros' => '雑貨'];

cabecera($tienda['nombre'], 'mercado', ['portada', 'cripta', 'zonas', 'mercado']);
?>
<p class="puesto-migas"><a href="mercado.php">← Calle del Mercado</a></p>

<section class="puesto-portada" style="--local:<?= e($color) ?>">
<?php if ($banner): ?><img class="puesto-banner" src="<?= e($banner) ?>" alt=""><?php endif ?>
<div class="puesto-fachada"><?= fachada($tienda, $productos, true) ?></div>
<div class="puesto-info marco">
<h1 class="marco-titulo puesto-titulo"><span class="jp" aria-hidden="true">市場</span><?= e($tienda['nombre']) ?></h1>
<div class="marco-cuerpo">
<?php if ($tienda['descripcion'] !== ''): ?><div class="puesto-desc"><?= parrafos($tienda['descripcion']) ?></div><?php endif ?>
<p class="puesto-dueno"><?= retrato($dueno, 'retrato-chico') ?><span>Atiende <?= enlace_cripta($dueno) ?><br><span class="tenue">@<?= e($dueno['username'] ?? '') ?></span></span></p>
<ul class="puesto-datos">
<li><strong><?= count($productos) ?></strong> <?= count($productos) === 1 ? 'cosa' : 'cosas' ?></li>
<li><strong><?= $disponibles ?></strong> disponibles</li>
<li><strong><?= count($porCategoria) ?></strong> <?= count($porCategoria) === 1 ? 'categoría' : 'categorías' ?></li>
</ul>
<?php if ($tienda['suspendida']): ?><p role="alert">Este puesto está suspendido por un admin: solo tú lo ves.</p>
<?php elseif (!$tienda['activa']): ?><p class="tenue">Tu puesto está cerrado: solo tú lo ves.</p><?php endif ?>
<p class="puesto-acciones">
<?php if ($esMia): ?><a class="boton" href="mi-tienda.php">Administrar mi puesto</a>
<?php else: ?><a class="boton" href="<?= $yo ? 'mensajes.php?con=nuevo&amp;u=' . rawurlencode($dueno['username'] ?? '') : 'entrar.php?volver=' . rawurlencode('tienda.php?t=' . $slug) . '#entrar' ?>">Escribirle al puesto</a><?php endif ?>
<?php if ($agrupar): foreach ($porCategoria as $cat => $_): ?><a class="puesto-chip" href="#cat-<?= e($cat) ?>"><?= e(CATEGORIAS[$cat] ?? 'Otros') ?></a><?php endforeach; endif ?>
</p>
</div>
</div>
</section>

<?php if (!$productos): ?>
<?= estado('vacio', $esMia ? 'Tu puesto está vacío. Agrega tu primer producto.' : 'Este puesto todavía no tiene productos.', $esMia ? '<a class="boton" href="mi-tienda.php#productos">Agregar producto</a>' : '') ?>
<?php else: ?>
<div class="puesto-catalogo" style="--local:<?= e($color) ?>">
<?php foreach ($secciones as $cat => $lista): ?>
<section class="puesto-seccion" id="cat-<?= e($cat) ?>" aria-labelledby="t-<?= e($cat) ?>">
<h2 class="puesto-seccion-titulo" id="t-<?= e($cat) ?>"><span class="jp" aria-hidden="true"><?= $cat === 'todo' ? '品物' : (CATEGORIAS_JP[$cat] ?? '雑貨') ?></span><?= $cat === 'todo' ? 'En el aparador' : e(CATEGORIAS[$cat] ?? 'Otros') ?> <small><?= count($lista) ?> <?= count($lista) === 1 ? 'cosa' : 'cosas' ?></small></h2>
<div class="productos puesto-productos">
<?php foreach ($lista as $p) echo tarjeta_producto($p, !$agrupar); ?>
</div>
</section>
<?php endforeach ?>
</div>
<?php endif ?>
<?php if (!$esMia): ?><?= boton_reportar('tienda', $tienda['id'], 'tienda.php?t=' . $slug) ?><?php endif ?>
<?php pie();
