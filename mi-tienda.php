<?php
// Mi puesto en el Mercado: abrirlo, editarlo y administrar mis productos.
// Solo quien tiene suscripción de vendedor vigente puede abrir puesto (lo revisa la base).
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/mercado.php';

$yo = exigir_sesion();
try {
    $tienda = sb_uno('tiendas', ['select' => 'id,slug,nombre,descripcion,logo_path,banner_path,activa,suspendida,fachada,color', 'dueno_id' => 'eq.' . $yo['id']]);
} catch (ErrorSupabase) {
    $tienda = sb_uno('tiendas', ['select' => 'id,slug,nombre,descripcion,logo_path,banner_path,activa,suspendida', 'dueno_id' => 'eq.' . $yo['id']]);   // sin 10_puestos.sql
}

// "Discos Lázaro" → "discos-lazaro"
function hacer_slug(string $nombre): string
{
    $sin = strtr(mb_strtolower($nombre), ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n']);
    $slug = trim(preg_replace('/[^a-z0-9]+/', '-', $sin), '-');
    $slug = substr($slug, 0, 34);
    return strlen($slug) >= 3 ? $slug : 'puesto-' . random_int(1000, 9999);
}

// Lee y revisa los campos de un producto del formulario.
function producto_del_formulario(): array
{
    $p = [
        'nombre' => campo('nombre'),
        'descripcion' => campo('descripcion'),
        'precio' => round((float) str_replace(',', '.', campo('precio')), 2),
        'stock' => (int) campo('stock'),
        'categoria' => isset(CATEGORIAS[campo('categoria')]) ? campo('categoria') : 'otros',
    ];
    if (mb_strlen($p['nombre']) < 2 || mb_strlen($p['nombre']) > 100) throw new ErrorSupabase('El nombre del producto lleva entre 2 y 100 caracteres.');
    if (mb_strlen($p['descripcion']) > 2000) throw new ErrorSupabase('La descripción tiene un máximo de 2000 caracteres.');
    if ($p['precio'] <= 0 || $p['precio'] > 100000) throw new ErrorSupabase('El precio debe ser mayor que 0 y de máximo $100,000.');
    if ($p['stock'] < 0 || $p['stock'] > 100000) throw new ErrorSupabase('Las piezas disponibles no pueden ser negativas.');
    return $p;
}

if (es_post()) {
    $ancla = '';
    switch (campo('accion')) {
        case 'abrir':
            intentar(function () {
                $nombre = campo('nombre');
                if (mb_strlen($nombre) < 2 || mb_strlen($nombre) > 60) throw new ErrorSupabase('El nombre del puesto lleva entre 2 y 60 caracteres.');
                $fila = ['nombre' => $nombre, 'descripcion' => mb_substr(campo('descripcion'), 0, 1000), 'slug' => hacer_slug($nombre)];
                try {
                    sb_insertar('tiendas', $fila);
                } catch (ErrorSupabase $error) {
                    if ($error->getMessage() === 'No tienes permiso para hacer eso.') throw new ErrorSupabase('Necesitas una suscripción de vendedor vigente para abrir tu puesto.');
                    if ($error->getMessage() !== 'Eso ya existe.') throw $error;
                    $fila['slug'] .= '-' . random_int(100, 999);   // ya había un puesto con esa dirección
                    sb_insertar('tiendas', $fila);
                }
            }, 'Tu puesto ya está abierto. Agrega tu primer producto.');
            break;

        case 'puesto':
            intentar(function () use ($yo, $tienda) {
                $cambios = ['nombre' => campo('nombre'), 'descripcion' => campo('descripcion'), 'activa' => isset($_POST['activa'])];
                if (mb_strlen($cambios['nombre']) < 2 || mb_strlen($cambios['nombre']) > 60) throw new ErrorSupabase('El nombre del puesto lleva entre 2 y 60 caracteres.');
                if (mb_strlen($cambios['descripcion']) > 1000) throw new ErrorSupabase('La descripción tiene un máximo de 1000 caracteres.');
                if ($ruta = sb_subir_imagen('logo', 'logo', $yo['id'])) $cambios['logo_path'] = $ruta;
                if ($ruta = sb_subir_imagen('banner', 'banner-puesto', $yo['id'])) $cambios['banner_path'] = $ruta;
                $cambios['fachada'] = isset(FACHADAS[campo('fachada')]) ? campo('fachada') : 'toldo';
                $cambios['color'] = es_color(campo('color')) ? campo('color') : '#c2253a';
                if (!$tienda) throw new ErrorSupabase('No se pudo guardar tu puesto.');
                try {
                    $guardado = sb_actualizar('tiendas', ['id' => 'eq.' . $tienda['id']], $cambios);
                } catch (ErrorSupabase) {
                    unset($cambios['fachada'], $cambios['color']);   // la base aún no tiene 10_puestos.sql
                    $guardado = sb_actualizar('tiendas', ['id' => 'eq.' . $tienda['id']], $cambios);
                }
                if (!$guardado) throw new ErrorSupabase('No se pudo guardar tu puesto.');
            }, 'Puesto guardado.');
            break;

        case 'agregar':
            $ancla = '#productos';
            intentar(function () use ($yo, $tienda) {
                if (!$tienda) throw new ErrorSupabase('Primero abre tu puesto.');
                $p = producto_del_formulario() + ['tienda_id' => $tienda['id']];
                if ($ruta = sb_subir_imagen('imagen', 'producto', $yo['id'])) $p['imagen_path'] = $ruta;
                try {
                    sb_insertar('productos', $p);
                } catch (ErrorSupabase $error) {
                    throw new ErrorSupabase($error->getMessage() === 'No tienes permiso para hacer eso.' ? 'Tu suscripción de vendedor venció. Renuévala para agregar productos.' : $error->getMessage());
                }
            }, 'Producto agregado.');
            break;

        case 'editar':
            $ancla = '#productos';
            intentar(function () use ($yo) {
                $p = producto_del_formulario() + ['activo' => isset($_POST['activo'])];
                if ($ruta = sb_subir_imagen('imagen', 'producto', $yo['id'])) $p['imagen_path'] = $ruta;
                if (!sb_actualizar('productos', ['id' => 'eq.' . (int) campo('producto')], $p)) throw new ErrorSupabase('No se pudo guardar el producto.');
            }, 'Producto guardado.');
            break;

        case 'borrar':
            $ancla = '#productos';
            intentar(function () {
                if (!sb_borrar('productos', ['id' => 'eq.' . (int) campo('producto')])) throw new ErrorSupabase('No se pudo borrar el producto.');
            }, 'Producto borrado.');
            break;
    }
    redirigir('mi-tienda.php' . $ancla);
}

$precios = sb_rpc('precios');
$productos = $tienda ? sb_leer('productos', [
    'select' => 'id,nombre,descripcion,precio,stock,imagen_path,categoria,activo',
    'tienda_id' => 'eq.' . $tienda['id'],
    'order' => 'creado_en.desc',
]) : [];
$ganancias = $tienda ? sb_rpc('ganancias_tienda') : null;

cabecera('Mi puesto', 'mercado', ['portada', 'cripta', 'zonas', 'mercado']);
zona_cabeza('市場', 'Mi puesto', 'Tu local en la calle del Mercado: su fachada, sus productos y tus ventas.');
if ($tienda) echo '<div class="vista-fachada">' . fachada($tienda, [], true) . '</div>';
?>
<?php if (!$yo['es_vendedor']): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Suscripción de vendedor</h2>
<div class="marco-cuerpo">
<p>Para abrir un puesto en el Mercado necesitas la suscripción de vendedor: <?= precio($precios['suscripcion_mxn']) ?> cada <?= (int) $precios['suscripcion_dias'] ?> días.</p>
<p class="tenue">NecroSpace se queda con el <?= (int) $precios['comision_pct'] ?> % de cada venta; el resto es tuyo.<?= $tienda ? ' Tu suscripción venció: tu puesto está oculto hasta que la renueves.' : '' ?></p>
<p><a class="boton" href="pago.php">Ver la suscripción</a></p>
</div>
</section>
<?php endif ?>

<?php if (!$tienda && $yo['es_vendedor']): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Abrir mi puesto</h2>
<div class="marco-cuerpo">
<form method="post" class="formulario">
<?= campo_sello() ?><input type="hidden" name="accion" value="abrir">
<div class="campo"><label for="nombre">Nombre del puesto</label><input type="text" id="nombre" name="nombre" minlength="2" maxlength="60" required></div>
<div class="campo"><label for="descripcion">Qué vendes</label><textarea id="descripcion" name="descripcion" rows="3" maxlength="1000"></textarea></div>
<div><button type="submit" class="boton">Abrir mi puesto</button></div>
</form>
</div>
</section>
<?php endif ?>

<?php if ($tienda): ?>
<p class="centro"><a href="tienda.php?t=<?= rawurlencode($tienda['slug']) ?>">Ver mi puesto como lo ven los demás</a></p>
<?php if ($tienda['suspendida']): ?><p role="alert" class="centro">Un admin suspendió tu puesto: nadie más lo ve.</p><?php endif ?>
<div class="editar">
<section class="marco" data-sombra>
<h2 class="marco-titulo">Mi puesto</h2>
<div class="marco-cuerpo">
<form method="post" enctype="multipart/form-data" class="formulario">
<?= campo_sello() ?><input type="hidden" name="accion" value="puesto">
<div class="campo"><label for="nombre">Nombre del puesto</label><input type="text" id="nombre" name="nombre" minlength="2" maxlength="60" required value="<?= e($tienda['nombre']) ?>"></div>
<div class="campo"><label for="descripcion">Qué vendes</label><textarea id="descripcion" name="descripcion" rows="3" maxlength="1000"><?= e($tienda['descripcion']) ?></textarea></div>
<div class="campo"><label for="logo">Logo (máximo 2 MB)</label><input type="file" id="logo" name="logo" accept="image/png,image/jpeg,image/webp,image/gif"></div>
<div class="campo"><label for="banner">Banner</label><input type="file" id="banner" name="banner" accept="image/png,image/jpeg,image/webp,image/gif"></div>
<fieldset class="campo"><legend>Cómo se ve tu local en la calle</legend><div class="fachadas-opciones">
<?php foreach (FACHADAS as $id => $nombre): ?>
<label class="marco-opcion"><input type="radio" name="fachada" value="<?= $id ?>"<?= ($tienda['fachada'] ?? 'toldo') === $id ? ' checked' : '' ?>><?= e($nombre) ?></label>
<?php endforeach ?>
</div></fieldset>
<div class="campo"><label for="color-local">Color de tu local (toldo, neón, faroles)</label><input type="color" id="color-local" name="color" value="<?= e(es_color($tienda['color'] ?? null) ? $tienda['color'] : '#c2253a') ?>"></div>
<label class="casilla"><input type="checkbox" name="activa"<?= $tienda['activa'] ? ' checked' : '' ?>> Puesto abierto al público</label>
<div><button type="submit" class="boton">Guardar puesto</button></div>
</form>
</div>
</section>

<section class="marco" data-sombra>
<h2 class="marco-titulo">Ventas</h2>
<div class="marco-cuerpo">
<p class="contador dinero"><?= precio($ganancias['neto']) ?></p>
<p class="tenue">es lo tuyo en <?= (int) $ganancias['pedidos'] ?> <?= $ganancias['pedidos'] == 1 ? 'pedido pagado' : 'pedidos pagados' ?>. Ventas: <?= precio($ganancias['ventas']) ?>, comisión: <?= precio($ganancias['comision']) ?>.</p>
<p><a href="pedidos.php">Ver pedidos</a></p>
</div>
</section>
</div>

<section class="marco" data-sombra id="productos">
<h2 class="marco-titulo">Agregar producto</h2>
<div class="marco-cuerpo">
<form method="post" enctype="multipart/form-data" class="formulario">
<?= campo_sello() ?><input type="hidden" name="accion" value="agregar">
<div class="campo"><label for="p-nombre">Nombre</label><input type="text" id="p-nombre" name="nombre" minlength="2" maxlength="100" required></div>
<div class="campo"><label for="p-descripcion">Descripción</label><textarea id="p-descripcion" name="descripcion" rows="3" maxlength="2000"></textarea></div>
<div class="fila">
<div class="campo"><label for="p-precio">Precio (MXN)</label><input type="text" inputmode="decimal" id="p-precio" name="precio" required pattern="[0-9]+([.,][0-9]{1,2})?"></div>
<div class="campo"><label for="p-stock">Piezas disponibles</label><input type="text" inputmode="numeric" id="p-stock" name="stock" required pattern="[0-9]+" value="1"></div>
<div class="campo"><label for="p-categoria">Categoría</label><select id="p-categoria" name="categoria"><?php foreach (CATEGORIAS as $id => $n): ?><option value="<?= $id ?>"><?= $n ?></option><?php endforeach ?></select></div>
</div>
<div class="campo"><label for="p-imagen">Foto (máximo 2 MB)</label><input type="file" id="p-imagen" name="imagen" accept="image/png,image/jpeg,image/webp,image/gif"></div>
<div><button type="submit" class="boton">Agregar producto</button></div>
</form>
</div>
</section>

<section class="marco" data-sombra>
<h2 class="marco-titulo">Mis productos</h2>
<div class="marco-cuerpo">
<?php if (!$productos): ?><?= estado('vacio', 'Todavía no tienes productos. Agrega el primero arriba.') ?><?php endif ?>
<?php foreach ($productos as $p): ?>
<details class="producto-editar">
<summary><img src="<?= e(url_publica($p['imagen_path']) ?: 'assets/sin-foto.svg') ?>" alt="" width="48" height="48"><span><?= e($p['nombre']) ?></span><span class="tenue"><?= precio($p['precio']) ?> · <?= (int) $p['stock'] ?> pzas<?= $p['activo'] ? '' : ' · oculto' ?></span></summary>
<form method="post" enctype="multipart/form-data" class="formulario">
<?= campo_sello() ?><input type="hidden" name="accion" value="editar"><input type="hidden" name="producto" value="<?= (int) $p['id'] ?>">
<div class="campo"><label>Nombre <input type="text" name="nombre" minlength="2" maxlength="100" required value="<?= e($p['nombre']) ?>"></label></div>
<div class="campo"><label>Descripción <textarea name="descripcion" rows="3" maxlength="2000"><?= e($p['descripcion']) ?></textarea></label></div>
<div class="fila">
<div class="campo"><label>Precio (MXN) <input type="text" inputmode="decimal" name="precio" required pattern="[0-9]+([.,][0-9]{1,2})?" value="<?= e($p['precio']) ?>"></label></div>
<div class="campo"><label>Piezas <input type="text" inputmode="numeric" name="stock" required pattern="[0-9]+" value="<?= (int) $p['stock'] ?>"></label></div>
<div class="campo"><label>Categoría <select name="categoria"><?php foreach (CATEGORIAS as $id => $n): ?><option value="<?= $id ?>"<?= $id === $p['categoria'] ? ' selected' : '' ?>><?= $n ?></option><?php endforeach ?></select></label></div>
</div>
<div class="campo"><label>Cambiar foto <input type="file" name="imagen" accept="image/png,image/jpeg,image/webp,image/gif"></label></div>
<label class="casilla"><input type="checkbox" name="activo"<?= $p['activo'] ? ' checked' : '' ?>> A la venta</label>
<div><button type="submit" class="boton boton-chico">Guardar producto</button></div>
</form>
<form method="post" data-confirmar="¿Borrar este producto?"><?= campo_sello() ?><input type="hidden" name="accion" value="borrar"><input type="hidden" name="producto" value="<?= (int) $p['id'] ?>"><button type="submit" class="enlace">Borrar producto</button></form>
</details>
<?php endforeach ?>
</div>
</section>
<?php endif ?>
<?php pie();
