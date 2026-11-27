<?php
// Editar mi perfil: datos, imágenes, nombre de usuario, Top 8 y código propio.
require __DIR__ . '/inc/vista.php';

$yo = exigir_sesion();

if (es_post()) {
    $ancla = '';
    switch (campo('accion')) {
        case 'perfil':
            intentar(function () use (&$yo) {
                $cambios = [
                    'nombre_visible' => campo('nombre'),
                    'epitafio' => campo('epitafio'),
                    'bio' => campo('bio'),
                    'honmei' => mb_substr(campo('honmei'), 0, 80),
                    'banda_favorita' => mb_substr(campo('banda_favorita'), 0, 80),
                    'ciudad' => mb_substr(campo('ciudad'), 0, 60),
                    'marco' => array_key_exists(campo('marco'), MARCOS) ? campo('marco') : '',
                    'color_acento' => isset($_POST['usarColor']) && es_color(campo('color')) ? campo('color') : null,
                ];
                if ($cambios['nombre_visible'] === '' || mb_strlen($cambios['nombre_visible']) > 40) throw new ErrorSupabase('Escribe el nombre que verán los demás (hasta 40 caracteres).');
                if (mb_strlen($cambios['epitafio']) > 160) throw new ErrorSupabase('El epitafio tiene un máximo de 160 caracteres.');
                if (mb_strlen($cambios['bio']) > 2000) throw new ErrorSupabase('"Sobre mí" tiene un máximo de 2000 caracteres.');
                if ($ruta = sb_subir_imagen('avatar', 'avatar', $yo['id'])) $cambios['avatar_path'] = $ruta;
                if ($ruta = sb_subir_imagen('banner', 'banner', $yo['id'])) $cambios['banner_path'] = $ruta;
                try {
                    $guardado = sb_actualizar('perfiles', ['usuario_id' => 'eq.' . $yo['id']], $cambios);
                } catch (ErrorSupabase $e) {
                    // si la base no tiene 08_marcos.sql, se guarda todo lo demás
                    unset($cambios['marco']);
                    $guardado = sb_actualizar('perfiles', ['usuario_id' => 'eq.' . $yo['id']], $cambios);
                }
                if (!$guardado) throw new ErrorSupabase('No se pudo guardar tu perfil.');

                // estado tipo MSN (columna de 19_msn_y_ranking.sql; si falta, se ignora)
                if (isset($_POST['estado'])) {
                    try { sb_actualizar('perfiles', ['usuario_id' => 'eq.' . $yo['id']], ['estado' => mb_substr(campo('estado'), 0, 80)]); } catch (ErrorSupabase) {}
                }
                $nuevo = mb_strtolower(campo('username'));
                if ($nuevo !== '' && $nuevo !== $yo['username']) sb_rpc('cambiar_username', ['p_username' => $nuevo]);
            }, 'Cambios guardados.');
            break;

        case 'top':
            intentar(function () {
                $lugar = campo('lugar');
                sb_rpc('fijar_top', ['p_amigo_id' => campo('amigo'), 'p_lugar' => $lugar === '' ? null : (int) $lugar]);
            }, 'Top 8 actualizado.');
            break;

        case 'codigo':
            $ancla = '#codigo';
            intentar(function () use ($yo) {
                $css = (string) ($_POST['css'] ?? '');
                $html = (string) ($_POST['html'] ?? '');
                if (mb_strlen($css) > 20000 || mb_strlen($html) > 20000) throw new ErrorSupabase('Tu código es demasiado largo (máximo 20 000 caracteres en cada caja).');
                // Se guarda tal cual; se filtra cada vez que se muestra (js/codigo.js).
                if (!sb_actualizar('perfiles', ['usuario_id' => 'eq.' . $yo['id']], ['css_propio' => $css, 'html_propio' => $html])) throw new ErrorSupabase('No se pudo guardar tu código.');
            }, 'Código guardado. Abre tu perfil para verlo completo.');
            break;

        case 'quitar-codigo':
            $ancla = '#codigo';
            intentar(fn() => sb_actualizar('perfiles', ['usuario_id' => 'eq.' . $yo['id']], ['css_propio' => '', 'html_propio' => '']), 'Código quitado.');
            break;
    }
    redirigir('editar-cripta.php' . $ancla);
}

if (isset($_GET['nueva'])) aviso('Tu perfil ya existe. Dale tu toque y guarda.', 'exito');

$perfil = sb_rpc('cripta', ['p_username' => $yo['username']])['perfil'];
try {
    $perfil += sb_uno('perfiles', ['select' => 'honmei,banda_favorita,ciudad,marco', 'usuario_id' => 'eq.' . $yo['id']]) ?? [];
} catch (ErrorSupabase) {
    $perfil += sb_uno('perfiles', ['select' => 'honmei,banda_favorita,ciudad', 'usuario_id' => 'eq.' . $yo['id']]) ?? [];   // sin 08_marcos.sql
}
try { $perfil += sb_uno('perfiles', ['select' => 'estado', 'usuario_id' => 'eq.' . $yo['id']]) ?? []; } catch (ErrorSupabase) {}
$perfil += ['honmei' => '', 'banda_favorita' => '', 'ciudad' => '', 'marco' => '', 'estado' => ''];
$amigos = sb_leer('amistades', [
    'select' => 'en_top,amigo_id,amigo:usuarios!amistades_amigo_id_fkey(username,perfiles(nombre_visible,avatar_path))',
    'usuario_id' => 'eq.' . $yo['id'],
    'order' => 'creado_en.asc',
]);

// Código propio. Si la base aún no tiene 04_codigo_propio.sql, se avisa en esa pestaña.
$codigo = null;
try {
    $fila = sb_uno('perfiles', ['select' => 'css_propio,html_propio', 'usuario_id' => 'eq.' . $yo['id']]);
    $codigo = ['css' => $fila['css_propio'] ?? '', 'html' => $fila['html_propio'] ?? ''];
} catch (ErrorSupabase) {
}

$avatar = url_publica($perfil['avatar_path']);
$banner = url_publica($perfil['banner_path']);

// Mis stickers de la comunidad (15_stickers_comunidad.sql), para la paleta.
$stickersComunidad = [];
try {
    foreach (sb_leer('stickers_mios', ['select' => 'sticker:stickers_comunidad(nombre,imagen_path)', 'usuario_id' => 'eq.' . $yo['id'], 'order' => 'creado_en.desc', 'limit' => 60]) as $f) {
        if (!empty($f['sticker']['imagen_path'])) $stickersComunidad[] = ['nombre' => $f['sticker']['nombre'], 'url' => url_publica($f['sticker']['imagen_path'])];
    }
} catch (ErrorSupabase) {}

cabecera('Editar mi perfil', 'criptas', ['cripta', 'portada']);
zona_cabeza('名鑑', 'Editar mi perfil', 'Tus datos, tu retrato con su marco, tu Top 8 y tu propio código, como en MySpace.');
?>
<p class="centro"><a href="cripta.php?u=<?= rawurlencode($yo['username']) ?>">Ver cómo quedó</a></p>

<div class="pestanas modo" role="tablist" aria-label="Cómo quieres editar tu perfil">
<button type="button" role="tab" id="tab-facil" aria-controls="panel-facil" aria-selected="true">Editor fácil</button>
<button type="button" role="tab" id="tab-codigo" data-ancla="codigo" aria-controls="panel-codigo" aria-selected="false">Con código, como en MySpace</button>
</div>

<div class="editar" id="panel-facil" role="tabpanel" aria-labelledby="tab-facil">
<section class="marco" data-sombra>
<h2 class="marco-titulo">Tu perfil</h2>
<div class="marco-cuerpo">
<form method="post" enctype="multipart/form-data" class="formulario">
<?= campo_sello() ?><input type="hidden" name="accion" value="perfil">
<div class="campo"><label for="ed-nombre">Nombre que verán los demás</label><input type="text" id="ed-nombre" name="nombre" maxlength="40" required value="<?= e($perfil['nombre_visible']) ?>"></div>
<div class="campo"><label for="ed-epitafio">Epitafio (tu lema, hasta 160 caracteres)</label><input type="text" id="ed-epitafio" name="epitafio" maxlength="160" value="<?= e($perfil['epitafio']) ?>"></div>
<div class="fila">
<div class="campo"><label for="ed-banda">Tu banda favorita</label><input type="text" id="ed-banda" name="banda_favorita" maxlength="80" value="<?= e($perfil['banda_favorita']) ?>" placeholder="Plastic Tree"></div>
<div class="campo"><label for="ed-honmei">Tu honmei <span class="tenue">(tu integrante favorito)</span></label><input type="text" id="ed-honmei" name="honmei" maxlength="80" value="<?= e($perfil['honmei']) ?>" placeholder="Ryutaro"></div>
</div>
<div class="campo"><label for="ed-estado">Estado <span class="tenue">(como en MSN: sale junto a tu nombre en Mensajes, Perfiles y tu perfil)</span></label><div class="clave-fila"><input type="text" id="ed-estado" name="estado" maxlength="80" value="<?= e($perfil['estado']) ?>" placeholder="♪ Escuchando: Plastic Tree – Sanbika"><button type="button" class="boton boton-fantasma boton-chico" data-estado-cancion="<?= e(!empty($perfil['cancion']) ? '♪ Escuchando: ' . $perfil['cancion']['artista'] . ' – ' . $perfil['cancion']['titulo'] : '') ?>"<?= empty($perfil['cancion']) ? ' hidden' : '' ?>>♪ Mi canción</button></div></div>
<div class="campo"><label for="ed-ciudad">Tu ciudad <span class="tenue">(para encontrar gente que va a los mismos lives)</span></label><input type="text" id="ed-ciudad" name="ciudad" maxlength="60" value="<?= e($perfil['ciudad']) ?>" placeholder="Ciudad de México"></div>
<div class="campo"><label for="ed-bio">Sobre mí</label><textarea id="ed-bio" name="bio" rows="5" maxlength="2000"><?= e($perfil['bio']) ?></textarea></div>
<div class="campo"><label for="ed-avatar">Retrato (PNG, JPG, WEBP o GIF, máximo 2 MB)</label><div class="fila"><div class="vista" id="vista-avatar"><?= $avatar ? '<img src="' . e($avatar) . '" alt="">' : '<span class="tenue">Sin imagen</span>' ?></div><input type="file" id="ed-avatar" name="avatar" data-vista="vista-avatar" accept="image/png,image/jpeg,image/webp,image/gif"></div></div>
<fieldset class="campo"><legend>Marco de tu retrato</legend><div class="marcos-opciones">
<?php foreach (MARCOS as $id => $nombre): ?>
<label class="marco-opcion"><input type="radio" name="marco" value="<?= e($id) ?>"<?= ($perfil['marco'] ?? '') === $id ? ' checked' : '' ?>><?= $id === '' ? '<span class="sin" aria-hidden="true">—</span>' : '<img src="assets/marcos/' . e($id) . '.webp" alt="" loading="lazy">' ?><?= e($nombre) ?></label>
<?php endforeach ?>
</div></fieldset>
<div class="campo"><label for="ed-banner">Banner</label><div class="vista" id="vista-banner"><?= $banner ? '<img src="' . e($banner) . '" alt="">' : '<span class="tenue">Sin imagen</span>' ?></div><input type="file" id="ed-banner" name="banner" data-vista="vista-banner" accept="image/png,image/jpeg,image/webp,image/gif"></div>
<div class="campo"><label for="ed-color">Color de acento</label><div class="fila"><input type="color" id="ed-color" name="color" value="<?= e($perfil['color_acento'] ?: '#7fd6d0') ?>"><label class="casilla"><input type="checkbox" name="usarColor"<?= $perfil['color_acento'] ? ' checked' : '' ?>> Usar este color en mi perfil</label></div></div>
<div class="campo"><label for="ed-username">Nombre de usuario</label><input type="text" id="ed-username" name="username" maxlength="20" required pattern="[a-z0-9_]{3,20}" autocapitalize="none" spellcheck="false" value="<?= e($yo['username']) ?>"><p class="pista">Si lo cambias, también cambia la dirección de tu perfil.</p></div>
<div><button type="submit" class="boton">Guardar cambios</button></div>
</form>
</div>
</section>

<section class="marco" data-sombra id="top8">
<h2 class="marco-titulo">Top 8</h2>
<div class="marco-cuerpo">
<p class="tenue">Elige el lugar de cada persona que sigues. Si un lugar ya estaba ocupado, se libera.</p>
<div id="top-lista">
<?php if (!$amigos): ?>
<?= estado('vacio', 'Aún no sigues a nadie. Visita otras criptas y síguelas para armar tu Top 8.', '<a class="boton boton-fantasma" href="index.php">Ver criptas</a>') ?>
<?php endif ?>
<?php foreach ($amigos as $a): $amigo = persona($a['amigo']); ?>
<form method="post" class="top-fila">
<?= campo_sello() ?><input type="hidden" name="accion" value="top"><input type="hidden" name="amigo" value="<?= e($a['amigo_id']) ?>">
<?= retrato($amigo, 'retrato-chico') ?>
<label for="top-<?= e($amigo['username']) ?>"><?= e($amigo['nombre_visible'] ?? $amigo['username']) ?></label>
<select id="top-<?= e($amigo['username']) ?>" name="lugar" data-enviar>
<option value="">Fuera del Top</option>
<?php for ($n = 1; $n <= 8; $n++): ?><option value="<?= $n ?>"<?= $a['en_top'] === $n ? ' selected' : '' ?>>Lugar <?= $n ?></option><?php endfor ?>
</select>
<noscript><button type="submit" class="boton boton-chico">Guardar</button></noscript>
</form>
<?php endforeach ?>
</div>
</div>
</section>
</div>

<div class="editar" id="panel-codigo" role="tabpanel" aria-labelledby="tab-codigo" hidden>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Tu código</h2>
<div class="marco-cuerpo">
<?php if ($codigo === null): ?>
<p role="alert">Falta un paso en la base de datos: corre el archivo supabase/04_codigo_propio.sql en el SQL Editor de Supabase y recarga esta página.</p>
<?php else: ?>
<p class="tenue">Decora tu perfil con CSS y HTML. Tu código solo cambia tu perfil: colores, fondos, letras, bordes y adornos. No puede tocar el resto del sitio ni traer scripts.</p>
<form method="post" class="formulario" id="form-codigo">
<?= campo_sello() ?><input type="hidden" name="accion" value="codigo">
<div class="campo"><label for="cod-css">CSS (colores, fondos, letras, bordes)</label><textarea id="cod-css" name="css" class="codigo" rows="10" maxlength="20000" spellcheck="false" autocapitalize="none" placeholder="body { background: #000; color: #cfe; }&#10;.marco { border: 2px dashed #7fd6d0; }&#10;.marco-titulo { background: #fff; color: #000; }"><?= e($codigo['css']) ?></textarea></div>
<div class="campo"><label for="cod-html">HTML (textos, imágenes y stickers que aparecen arriba de tu perfil)</label><textarea id="cod-html" name="html" class="codigo" rows="8" maxlength="20000" spellcheck="false" autocapitalize="none" placeholder="&lt;marquee&gt;bienvenido a mi perfil&lt;/marquee&gt;"><?= e($codigo['html']) ?></textarea></div>
<div class="campo"><span class="tenue">Stickers: toca uno para agregarlo a tu HTML. Muévelo cambiando left y top.</span><div id="stickers" class="stickers" data-comunidad="<?= e(json_encode($stickersComunidad, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)) ?>"></div>
<span class="tenue">Creados por la comunidad: <a href="relicario.php#comunidad">consigue más o crea los tuyos</a>.</span><div id="stickers-comunidad" class="stickers"></div></div>
<div class="fila">
<button type="button" class="boton boton-fantasma" id="cod-probar">Probar</button>
<button type="submit" class="boton">Guardar código</button>
</div>
</form>
<form method="post" data-confirmar="¿Quitar todo tu código? Tu perfil vuelve a verse normal."><?= campo_sello() ?><input type="hidden" name="accion" value="quitar-codigo"><button type="submit" class="enlace">Quitar mi código</button></form>
<details class="ayuda">
<summary>Qué puedo cambiar</summary>
<p>En tu CSS, <code>body</code> es todo tu perfil. Estas son las piezas:</p>
<ul>
<li><code>.cripta-banner</code> el banner</li>
<li><code>.marco</code> cada caja, <code>.marco-titulo</code> su barra y <code>.marco-cuerpo</code> su contenido</li>
<li><code>.cripta-nombre</code> tu nombre y <code>.epitafio</code> tu epitafio</li>
<li><code>.retrato</code> las fotos, <code>.firma</code> cada firma del muro, <code>.top8</code> tu Top 8</li>
<li><code>a</code> los enlaces y <code>.boton</code> los botones</li>
<li>Animaciones: puedes usar <code>@keyframes</code> si su nombre empieza con <code>mia-</code>, por ejemplo <code>mia-brillo</code></li>
<li>Stickers: se escriben corto, <code>&lt;img class="sticker" src="sticker:lycoris"&gt;</code></li>
</ul>
<p>Imágenes: solo direcciones que empiecen con <code>https://</code>. No se permiten scripts, formularios ni páginas incrustadas; lo que no se permite simplemente se ignora.</p>
</details>
<?php endif ?>
</div>
</section>

<section class="marco" data-sombra>
<h2 class="marco-titulo">Vista previa</h2>
<div class="marco-cuerpo">
<div class="vista-codigo">
<div class="cripta-banner"></div>
<div class="codigo-propio" id="vista-html"></div>
<section class="marco">
<h2 class="marco-titulo">Sobre mí</h2>
<div class="marco-cuerpo">
<p class="cripta-nombre">Tu nombre</p>
<p class="epitafio">Tu epitafio</p>
<p class="bio">Así se ve un texto normal de tu perfil, con <a href="#panel-codigo">un enlace</a>.</p>
<article class="firma"><span class="retrato retrato-chico retrato-vacio">A</span><div class="firma-cuerpo"><p>Una firma en tu muro.</p></div></article>
<p><span class="boton">Un botón</span></p>
</div>
</section>
</div>
<p class="tenue">Es una muestra chica. Guarda y abre tu perfil para verla completa.</p>
</div>
</section>
</div>
<?php pie(['editar-cripta']);
