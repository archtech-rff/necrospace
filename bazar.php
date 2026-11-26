<?php
// Bazar de fans: cualquiera publica lo que vende, cambia o busca (cheki, discos,
// merch, ropa, revistas). El trato se cierra por mensaje directo; el sitio no cobra.
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/social.php';

$yo = yo();
$tipo = isset(TIPOS_ANUNCIO[$_GET['tipo'] ?? '']) ? $_GET['tipo'] : '';
$cat = isset(CATEGORIAS_BAZAR[$_GET['cat'] ?? '']) ? $_GET['cat'] : '';
$q = trim((string) ($_GET['q'] ?? ''));
$filtros = array_filter(['tipo' => $tipo, 'cat' => $cat, 'q' => $q], fn($v) => $v !== '');
$aqui = 'bazar.php' . ($filtros ? '?' . http_build_query($filtros) : '');

if (es_post() && campo('accion') === 'publicar') {
    if (!$yo) redirigir('entrar.php?volver=bazar.php#entrar');
    $nuevo = null;
    $ok = intentar(function () use ($yo, &$nuevo) {
        if (!isset(TIPOS_ANUNCIO[campo('tipo')])) throw new ErrorSupabase('Elige si vendes, cambias o buscas.');
        if (!isset(CATEGORIAS_BAZAR[campo('categoria')])) throw new ErrorSupabase('Elige una categoría.');
        $titulo = campo('titulo');
        if (mb_strlen($titulo) < 3 || mb_strlen($titulo) > 100) throw new ErrorSupabase('El título lleva entre 3 y 100 caracteres.');
        $precio = campo('precio');
        if ($precio !== '' && (!is_numeric($precio) || $precio <= 0 || $precio > 100000)) throw new ErrorSupabase('El precio debe ser un número mayor que 0 (o déjalo vacío).');
        $imagen = sb_subir_imagen('imagen', 'bazar', $yo['id']);
        $nuevo = sb_insertar('anuncios', [
            'tipo' => campo('tipo'), 'categoria' => campo('categoria'), 'titulo' => $titulo,
            'descripcion' => mb_substr(campo('descripcion'), 0, 2000), 'banda' => mb_substr(campo('banda'), 0, 80),
            'precio' => $precio === '' ? null : round((float) $precio, 2), 'ciudad' => mb_substr(campo('ciudad'), 0, 60), 'imagen_path' => $imagen,
        ])[0] ?? null;
    }, 'Anuncio publicado.');
    redirigir($ok && $nuevo ? 'anuncio.php?id=' . $nuevo['id'] : 'bazar.php#publicar');
}

$consulta = ['select' => 'id,tipo,categoria,titulo,banda,precio,ciudad,imagen_path,estado,usuarios!anuncios_autor_id_fkey(username,perfiles(nombre_visible))', 'estado' => 'eq.activo', 'order' => 'creado_en.desc', 'limit' => 60];
if ($tipo !== '') $consulta['tipo'] = 'eq.' . $tipo;
if ($cat !== '') $consulta['categoria'] = 'eq.' . $cat;
if ($q !== '') {
    $limpio = str_replace(['*', ',', '(', ')', '"'], ' ', mb_substr($q, 0, 60));
    $consulta['or'] = '(titulo.ilike.*' . $limpio . '*,banda.ilike.*' . $limpio . '*)';
}
$anuncios = sb_leer('anuncios', $consulta);
$mios = $yo ? sb_leer('anuncios', ['select' => 'id,tipo,categoria,titulo,banda,precio,ciudad,imagen_path,estado', 'autor_id' => 'eq.' . $yo['id'], 'order' => 'creado_en.desc', 'limit' => 20]) : [];
$con = fn(array $cambio) => 'bazar.php' . (($f = array_filter(array_merge($filtros, $cambio), fn($v) => $v !== '')) ? '?' . http_build_query($f) : '');

cabecera('Bazar de fans', 'mercado', ['portada', 'zonas', 'mercado', 'social']);
zona_cabeza('交換', 'Bazar de fans', 'Cheki, discos, merch y ropa entre fans: vende, cambia o pide lo que te falta. El trato se arregla por mensaje.');
?>
<p class="centro"><a href="mercado.php">← Volver al Mercado</a></p>

<form method="get" action="bazar.php" class="formulario buscador bazar-buscar" role="search">
<?php if ($tipo !== ''): ?><input type="hidden" name="tipo" value="<?= e($tipo) ?>"><?php endif ?>
<?php if ($cat !== ''): ?><input type="hidden" name="cat" value="<?= e($cat) ?>"><?php endif ?>
<label for="bq" class="visualmente-oculto">Buscar en el bazar</label>
<div class="fila"><input type="search" id="bq" name="q" value="<?= e($q) ?>" maxlength="60" placeholder="Busca por banda o cosa: Plastic Tree, cheki, MALICE MIZER…"><button type="submit" class="boton">Buscar</button></div>
</form>
<nav class="capitulos" aria-label="Qué buscas">
<a href="<?= e($con(['tipo' => ''])) ?>" data-suave<?= $tipo === '' ? ' aria-current="page"' : '' ?>>Todo</a>
<?php foreach (TIPOS_ANUNCIO as $id => $nombre): ?><a href="<?= e($con(['tipo' => $id])) ?>" data-suave<?= $tipo === $id ? ' aria-current="page"' : '' ?>><?= $nombre ?></a><?php endforeach ?>
</nav>
<nav class="capitulos capitulos-chicos" aria-label="Categorías">
<a href="<?= e($con(['cat' => ''])) ?>" data-suave<?= $cat === '' ? ' aria-current="page"' : '' ?>>Todas</a>
<?php foreach (CATEGORIAS_BAZAR as $id => $nombre): ?><a href="<?= e($con(['cat' => $id])) ?>" data-suave<?= $cat === $id ? ' aria-current="page"' : '' ?>><?= $nombre ?></a><?php endforeach ?>
</nav>

<?php if (!$anuncios): ?>
<?= estado('vacio', $filtros ? 'No hay anuncios con esos filtros. Prueba con otros o publica el tuyo.' : 'El bazar está vacío. Publica lo primero que quieras vender, cambiar o encontrar.') ?>
<?php else: ?>
<div class="anuncios"><?php foreach ($anuncios as $n) echo tarjeta_anuncio($n); ?></div>
<?php endif ?>

<div class="bazar-abajo">
<section class="marco" data-sombra id="publicar">
<h2 class="marco-titulo">Publicar un anuncio</h2>
<div class="marco-cuerpo">
<?php if (!$yo): ?>
<p class="tenue"><a href="entrar.php?volver=bazar.php#entrar">Entra</a> para publicar.</p>
<?php else: ?>
<form method="post" action="bazar.php" class="formulario" enctype="multipart/form-data">
<?= campo_sello() ?><input type="hidden" name="accion" value="publicar">
<fieldset class="elegir-tipo"><legend>¿Qué quieres hacer?</legend>
<?php foreach (TIPOS_ANUNCIO as $id => $nombre): ?><label><input type="radio" name="tipo" value="<?= $id ?>" required<?= $id === 'vendo' ? ' checked' : '' ?>> <?= $nombre ?></label><?php endforeach ?>
</fieldset>
<div class="campo"><label for="an-titulo">Qué es</label><input id="an-titulo" name="titulo" maxlength="100" required placeholder="Cheki de Ryutaro, gira 2019"></div>
<div class="fila">
<div class="campo"><label for="an-cat">Categoría</label><select id="an-cat" name="categoria" required><?php foreach (CATEGORIAS_BAZAR as $id => $nombre): ?><option value="<?= $id ?>"><?= $nombre ?></option><?php endforeach ?></select></div>
<div class="campo"><label for="an-banda">Banda <span class="tenue">(opcional)</span></label><input id="an-banda" name="banda" maxlength="80" placeholder="Plastic Tree"></div>
</div>
<div class="fila">
<div class="campo"><label for="an-precio">Precio en MXN <span class="tenue">(vacío = a tratar)</span></label><input id="an-precio" name="precio" type="number" min="1" max="100000" step="0.01"></div>
<div class="campo"><label for="an-ciudad">Ciudad <span class="tenue">(para entregas)</span></label><input id="an-ciudad" name="ciudad" maxlength="60" placeholder="CDMX"></div>
</div>
<div class="campo"><label for="an-desc">Detalles</label><textarea id="an-desc" name="descripcion" rows="3" maxlength="2000" placeholder="Estado, si es original, cómo lo entregas…"></textarea></div>
<div class="campo"><label for="an-img">Foto <span class="tenue">(opcional, hasta 2 MB)</span></label><input id="an-img" type="file" name="imagen" accept="image/png,image/jpeg,image/webp,image/gif"></div>
<p class="pista">El sitio no cobra ni guarda dinero en el bazar: arreglen el pago y la entrega por mensaje, y reporta cualquier anuncio sospechoso.</p>
<div><button type="submit" class="boton">Publicar anuncio</button></div>
</form>
<?php endif ?>
</div>
</section>
<?php if ($mios): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Mis anuncios</h2>
<div class="marco-cuerpo"><div class="anuncios anuncios-chicos"><?php foreach ($mios as $n) echo tarjeta_anuncio($n); ?></div></div>
</section>
<?php endif ?>
</div>
<?php pie();
