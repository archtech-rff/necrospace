<?php
// Escenario: artistas de la comunidad suben sus propias grabaciones (demos, ensayos,
// covers, rolas terminadas) y cualquiera las escucha.   escenario.php[?genero=…&q=…]
// El audio sube directo del navegador a Supabase Storage con una URL firmada
// (js/escenario.js); sin JavaScript, el formulario lo sube por aquí.
require __DIR__ . '/inc/vista.php';

const GENEROS = [
    'visual-kei' => 'Visual kei', 'gotico' => 'Gótico', 'darkwave' => 'Darkwave / post-punk', 'rock' => 'Rock',
    'metal' => 'Metal', 'electronica' => 'Electrónica', 'acustico' => 'Acústico', 'otro' => 'Otro',
];
// extensión del archivo → tipo que acepta el bucket
const AUDIOS = ['mp3' => 'audio/mpeg', 'm4a' => 'audio/mp4', 'aac' => 'audio/aac', 'ogg' => 'audio/ogg', 'oga' => 'audio/ogg', 'wav' => 'audio/wav', 'webm' => 'audio/webm', 'flac' => 'audio/flac'];
const AUDIO_MAX = 10 * 1024 * 1024;

$yo = yo();

// ── 1. El navegador pide permiso para subir (responde JSON) ────────────────────
if (($_SERVER['HTTP_X_NECRO'] ?? '') === 'firmar' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    $ext = strtolower((string) ($_POST['ext'] ?? ''));
    $peso = (int) ($_POST['peso'] ?? 0);
    if (!$yo || !hash_equals(sello(), (string) ($_POST['sello'] ?? ''))) {
        http_response_code(401);
        echo json_encode(['error' => 'Tu sesión caducó. Recarga la página.']);
        exit;
    }
    if (!isset(AUDIOS[$ext])) {
        http_response_code(422);
        echo json_encode(['error' => 'El audio debe ser MP3, M4A, AAC, OGG, WAV, WEBM o FLAC.']);
        exit;
    }
    if ($peso <= 0 || $peso > AUDIO_MAX) {
        http_response_code(422);
        echo json_encode(['error' => 'El audio pesa más de 10 MB. Expórtalo en MP3 para que pese menos.']);
        exit;
    }
    $ruta = $yo['id'] . '/' . time() . '-' . bin2hex(random_bytes(4)) . '.' . $ext;
    try {
        echo json_encode(['subida' => sb_firmar_subida('grabaciones', $ruta), 'ruta' => $ruta, 'tipo' => AUDIOS[$ext]]);
    } catch (ErrorSupabase $error) {
        http_response_code(502);
        echo json_encode(['error' => $error->getMessage()], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

// ── 2. Contar una escucha (el primer play de cada visita) ──────────────────────
if (($_SERVER['HTTP_X_NECRO'] ?? '') === 'escucha' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    header('Content-Type: application/json; charset=utf-8');
    $id = (int) ($_POST['id'] ?? 0);
    $vistas = $_SESSION['escuchas'] ?? [];
    $n = null;
    if ($id > 0 && !in_array($id, $vistas, true)) {
        try { $n = sb_rpc('contar_escucha', ['p_grabacion' => $id]); } catch (ErrorSupabase) {}
        $_SESSION['escuchas'] = array_slice([...$vistas, $id], -200);
    }
    echo json_encode(['escuchas' => $n]);
    exit;
}

// ── 3. Publicar la grabación / borrarla ────────────────────────────────────────
if (es_post()) {
    if (!$yo) redirigir('entrar.php?volver=escenario.php#entrar');
    if (campo('accion') === 'subir') {
        intentar(function () use ($yo) {
            $titulo = campo('titulo');
            $proyecto = campo('proyecto');
            $genero = isset(GENEROS[campo('genero')]) ? campo('genero') : 'otro';
            $descripcion = mb_substr(campo('descripcion'), 0, 1000);
            if ($titulo === '' || mb_strlen($titulo) > 120) throw new ErrorSupabase('Ponle título a tu grabación (hasta 120 caracteres).');
            if ($proyecto === '' || mb_strlen($proyecto) > 80) throw new ErrorSupabase('Escribe el nombre de tu proyecto o banda (hasta 80 caracteres).');

            $audio = campo('audio_path');
            if ($audio !== '') {
                // ya lo subió el navegador: revisar que sea de mi carpeta y que de verdad exista
                $patron = '#^' . preg_quote($yo['id'], '#') . '/[a-z0-9-]+\.(' . implode('|', array_keys(AUDIOS)) . ')$#';
                if (!preg_match($patron, $audio)) throw new ErrorSupabase('Ese audio no es tuyo.');
                if (!sb_existe_publico(url_grabacion($audio))) throw new ErrorSupabase('El audio no terminó de subir. Vuelve a intentarlo.');
            } else {
                // sin JavaScript: el audio llega en el formulario
                $archivo = $_FILES['audio'] ?? null;
                if (!$archivo || $archivo['error'] === UPLOAD_ERR_NO_FILE) throw new ErrorSupabase('Elige el archivo de audio.');
                if ($archivo['error'] !== UPLOAD_ERR_OK || $archivo['size'] > AUDIO_MAX) throw new ErrorSupabase('El audio pesa más de 10 MB. Expórtalo en MP3 para que pese menos.');
                $ext = strtolower(pathinfo($archivo['name'], PATHINFO_EXTENSION));
                if (!isset(AUDIOS[$ext]) || !str_starts_with((string) (new finfo(FILEINFO_MIME_TYPE))->file($archivo['tmp_name']), 'audio/') && $ext !== 'webm') {
                    throw new ErrorSupabase('El audio debe ser MP3, M4A, AAC, OGG, WAV, WEBM o FLAC.');
                }
                $audio = $yo['id'] . '/' . time() . '-' . bin2hex(random_bytes(4)) . '.' . $ext;
                [$codigo] = sb_pedir('POST', '/storage/v1/object/grabaciones/' . $audio, file_get_contents($archivo['tmp_name']), [], sesion_token(), AUDIOS[$ext]);
                if ($codigo >= 400) throw new ErrorSupabase('No se pudo subir el audio. Inténtalo de nuevo.');
            }
            $portada = sb_subir_imagen('portada', 'escenario', $yo['id']);
            sb_insertar('grabaciones', [
                'titulo' => $titulo, 'proyecto' => $proyecto, 'genero' => $genero,
                'descripcion' => $descripcion, 'audio_path' => $audio, 'portada_path' => $portada,
            ], false);
        }, 'Tu grabación ya suena en el Escenario.');
        redirigir('escenario.php#grabaciones');
    }
    if (campo('accion') === 'borrar') {
        $id = (int) campo('id');
        intentar(function () use ($id) {
            $g = sb_uno('grabaciones', ['select' => 'id,audio_path', 'id' => 'eq.' . $id]);
            if (!$g) throw new ErrorSupabase('Esa grabación ya no existe.');
            sb_borrar('grabaciones', ['id' => 'eq.' . $id]);
            try { sb_pedir('DELETE', '/storage/v1/object/grabaciones/' . $g['audio_path'], null, [], sesion_token()); } catch (ErrorSupabase) {}
        }, 'Grabación borrada.');
        redirigir('escenario.php#grabaciones');
    }
}

// ── La página ─────────────────────────────────────────────────────────────────
$genero = isset(GENEROS[$_GET['genero'] ?? '']) ? $_GET['genero'] : '';
$q = mb_substr(trim((string) ($_GET['q'] ?? '')), 0, 60);
$filtro = ['select' => 'id,titulo,proyecto,genero,descripcion,audio_path,portada_path,escuchas,creado_en,autor_id,autor:usuarios!grabaciones_autor_id_fkey(username,perfiles(nombre_visible,avatar_path))', 'order' => 'creado_en.desc', 'limit' => 60];
if ($genero) $filtro['genero'] = 'eq.' . $genero;
if ($q !== '') {
    $limpio = str_replace(['*', ',', '(', ')', '%'], ' ', $q);
    $filtro['or'] = '(titulo.ilike.*' . $limpio . '*,proyecto.ilike.*' . $limpio . '*)';
}
$sinTabla = false;
try {
    $grabaciones = sb_leer('grabaciones', $filtro);
} catch (ErrorSupabase) {
    $grabaciones = [];
    $sinTabla = true;   // falta correr 12_artistas.sql
}
$esAdmin = $yo && ($yo['rol'] ?? '') === 'admin';

describir('El Escenario de NecroSpace: artistas de la escena visual kei y gótica de Latinoamérica comparten sus propias grabaciones.');
cabecera('Escenario', 'cementerio', ['portada', 'zonas', 'escenario']);
zona_cabeza('舞台', 'Escenario', '¿Eres artista? Sube tus demos, ensayos y rolas terminadas. Aquí la escena te escucha.');
?>
<p class="escenario-migas"><a href="cementerio.php">← Música</a></p>

<section class="marco escenario-subir" id="subir">
<h2 class="marco-titulo">Subir una grabación</h2>
<div class="marco-cuerpo">
<?php if ($sinTabla): ?>
<p class="tenue">El Escenario todavía no está abierto en esta base de datos.</p>
<?php elseif ($yo): ?>
<form method="post" action="escenario.php" enctype="multipart/form-data" class="formulario escenario-form" id="escenario-form" data-max="<?= AUDIO_MAX ?>">
<?= campo_sello() ?><input type="hidden" name="accion" value="subir"><input type="hidden" name="audio_path" value="">
<div class="campo escenario-archivo">
<label for="e-audio">Tu audio (MP3, M4A, OGG, WAV o FLAC · máximo 10 MB)</label>
<input type="file" id="e-audio" name="audio" required accept="audio/*,.mp3,.m4a,.aac,.ogg,.oga,.wav,.webm,.flac">
</div>
<div class="campo"><label for="e-titulo">Título</label><input type="text" id="e-titulo" name="titulo" maxlength="120" required placeholder="Demo — Rosa de ceniza"></div>
<div class="campo"><label for="e-proyecto">Proyecto o banda</label><input type="text" id="e-proyecto" name="proyecto" maxlength="80" required placeholder="Tu nombre artístico o el de tu banda"></div>
<div class="campo"><label for="e-genero">Género</label>
<select id="e-genero" name="genero"><?php foreach (GENEROS as $k => $n): ?><option value="<?= $k ?>"><?= e($n) ?></option><?php endforeach ?></select></div>
<div class="campo"><label for="e-portada">Portada (opcional, imagen de máximo 2 MB)</label><input type="file" id="e-portada" name="portada" accept="image/png,image/jpeg,image/webp,image/gif"></div>
<div class="campo escenario-desc"><label for="e-desc">Cuéntanos de esta grabación (opcional)</label><textarea id="e-desc" name="descripcion" rows="3" maxlength="1000" placeholder="Quién toca, cuándo la grabaron, de qué trata…"></textarea></div>
<p class="escenario-progreso" hidden><span class="escenario-barra"><span></span></span> <span class="escenario-estado" role="status"></span></p>
<p class="pista">Sube solo música tuya o de tu banda. Lo que no lo sea se borra.</p>
<div><button type="submit" class="boton">Subir al Escenario</button></div>
</form>
<?php else: ?>
<p><a href="entrar.php?volver=escenario.php#entrar">Entra</a> para subir tus grabaciones. Escuchar es libre.</p>
<?php endif ?>
</div>
</section>

<section id="grabaciones" aria-labelledby="t-grabaciones">
<h2 id="t-grabaciones" class="escenario-titulo">En el escenario</h2>
<form method="get" action="escenario.php" class="escenario-buscar" role="search">
<label for="e-q" class="visualmente-oculto">Buscar</label>
<input type="search" id="e-q" name="q" value="<?= e($q) ?>" placeholder="Busca por título o proyecto">
<?php if ($genero): ?><input type="hidden" name="genero" value="<?= e($genero) ?>"><?php endif ?>
<button type="submit" class="boton boton-chico">Buscar</button>
</form>
<nav class="capitulos capitulos-chicos" aria-label="Géneros">
<a href="escenario.php"<?= $genero === '' ? ' aria-current="page"' : '' ?>>Todo</a>
<?php foreach (GENEROS as $k => $n): ?><a href="escenario.php?genero=<?= $k ?>"<?= $genero === $k ? ' aria-current="page"' : '' ?>><?= e($n) ?></a><?php endforeach ?>
</nav>

<?php if (!$grabaciones): ?>
<?= estado('vacio', $q !== '' || $genero ? 'No hay grabaciones con ese filtro.' : 'El escenario está vacío. Sé la primera banda en tocar.') ?>
<?php else: ?>
<ul class="grabaciones">
<?php foreach ($grabaciones as $g):
    $autor = isset($g['autor']) ? persona($g['autor']) : null;
    $portada = url_publica($g['portada_path']);
    $mia = $yo && $g['autor_id'] === $yo['id']; ?>
<li class="grabacion" id="g-<?= (int) $g['id'] ?>">
<div class="grabacion-portada"><?php if ($portada): ?><img src="<?= e($portada) ?>" alt="" loading="lazy" width="160" height="160"><?php else: ?><span class="grabacion-sin" aria-hidden="true"><?= e(mb_substr($g['proyecto'], 0, 1)) ?></span><?php endif ?></div>
<div class="grabacion-cuerpo">
<p class="grabacion-genero"><?= e(GENEROS[$g['genero']] ?? 'Otro') ?></p>
<h3 class="grabacion-titulo"><?= e($g['titulo']) ?></h3>
<p class="grabacion-proyecto"><?= e($g['proyecto']) ?><?php if ($autor): ?> <span class="tenue">· sube <?= enlace_cripta($autor) ?></span><?php endif ?></p>
<?php if ($g['descripcion'] !== ''): ?><div class="grabacion-desc"><?= parrafos($g['descripcion']) ?></div><?php endif ?>
<audio class="grabacion-audio" controls preload="none" src="<?= e(url_grabacion($g['audio_path'])) ?>" data-id="<?= (int) $g['id'] ?>"></audio>
<div class="grabacion-pie"><span class="tenue"><span class="grabacion-escuchas"><?= (int) $g['escuchas'] ?></span> <?= (int) $g['escuchas'] === 1 ? 'escucha' : 'escuchas' ?> · <?= fecha_relativa($g['creado_en']) ?></span>
<?php if ($mia || $esAdmin): ?>
<form method="post" action="escenario.php" data-confirmar="¿Borrar esta grabación? No se puede deshacer.">
<?= campo_sello() ?><input type="hidden" name="accion" value="borrar"><input type="hidden" name="id" value="<?= (int) $g['id'] ?>">
<button type="submit" class="enlace">Borrar</button>
</form>
<?php endif ?></div>
</div>
</li>
<?php endforeach ?>
</ul>
<?php endif ?>
</section>
<?php pie(['escenario']);
