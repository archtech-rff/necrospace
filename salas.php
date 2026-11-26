<?php
// Salas de voz: la gente abre una sala para platicar, escuchar música juntos, jugar,
// estudiar o practicar idiomas, y los demás entran a convivir con su micrófono.
//   salas.php            la lista de salas abiertas y el formulario para abrir una
//   salas.php?sala=<id>  una sala (el audio va directo entre navegadores: js/salas.js)
require __DIR__ . '/inc/vista.php';

const ACTIVIDADES = [
    'charla' => ['Charla', '話'], 'escucha' => ['Escuchar música juntos', '聴'], 'karaoke' => ['Karaoke', '歌'],
    'juegos' => ['Juegos', '遊'], 'estudio' => ['Estudiar en compañía', '学'], 'idiomas' => ['Practicar idiomas', '語'],
];

$yo = yo();

// El navegador pide entrar: devuelve la clave de la sala (JSON).
if (($_SERVER['HTTP_X_NECRO'] ?? '') === 'entrar' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    if (!$yo || !hash_equals(sello(), (string) ($_POST['sello'] ?? ''))) {
        http_response_code(401);
        echo json_encode(['error' => 'Entra con tu cuenta para unirte a la sala.']);
        exit;
    }
    try {
        echo json_encode(sb_rpc('entrar_sala', ['p_sala' => (int) ($_POST['sala'] ?? 0)]), JSON_UNESCAPED_UNICODE);
    } catch (ErrorSupabase $error) {
        http_response_code(422);
        echo json_encode(['error' => $error->getMessage()], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

if (es_post()) {
    if (!$yo) redirigir('entrar.php?volver=salas.php#entrar');
    if (campo('accion') === 'abrir') {
        $nueva = null;
        intentar(function () use (&$nueva) {
            $nombre = campo('nombre');
            if (mb_strlen($nombre) < 2 || mb_strlen($nombre) > 60) throw new ErrorSupabase('El nombre de la sala lleva entre 2 y 60 caracteres.');
            $actividad = isset(ACTIVIDADES[campo('actividad')]) ? campo('actividad') : 'charla';
            $maximo = max(2, min(8, (int) campo('maximo')));
            $fila = sb_insertar('salas_voz?select=id', ['nombre' => $nombre, 'tema' => mb_substr(campo('tema'), 0, 200), 'actividad' => $actividad, 'maximo' => $maximo]);
            $nueva = $fila[0]['id'] ?? null;
        }, 'Tu sala está abierta. Entra y espera a que llegue la gente.');
        redirigir($nueva ? 'salas.php?sala=' . (int) $nueva : 'salas.php');
    }
    if (campo('accion') === 'cerrar') {
        intentar(fn() => sb_borrar('salas_voz', ['id' => 'eq.' . (int) campo('sala'), 'select' => 'id']), 'Sala cerrada.');
        redirigir('salas.php');
    }
}

// ── Una sala ──────────────────────────────────────────────────────────────────
$salaId = (int) ($_GET['sala'] ?? 0);
if ($salaId > 0) {
    try {
        $sala = sb_uno('salas_voz', ['select' => 'id,nombre,tema,actividad,maximo,creador_id,creado_en,creador:usuarios!salas_voz_creador_id_fkey(username,perfiles(nombre_visible,avatar_path))', 'id' => 'eq.' . $salaId]);
    } catch (ErrorSupabase) {
        $sala = null;
    }
    if (!$sala) {
        http_response_code(404);
        cabecera('Sala cerrada', 'salas', ['portada', 'zonas', 'salas']);
        zona_cabeza('声', 'Sala cerrada');
        echo estado('vacio', 'Esta sala ya se cerró.', '<a class="boton boton-fantasma" href="salas.php">Ver las salas abiertas</a>');
        pie();
        exit;
    }
    $creador = persona($sala['creador']);
    [$actNombre, $actKanji] = ACTIVIDADES[$sala['actividad']] ?? ACTIVIDADES['charla'];
    $esMia = $yo && $sala['creador_id'] === $yo['id'];
    $esAdmin = $yo && ($yo['rol'] ?? '') === 'admin';
    cabecera($sala['nombre'], 'salas', ['portada', 'zonas', 'salas']);
    ?>
<p class="salas-migas"><a href="salas.php">← Salas de voz</a></p>
<section class="sala" id="sala"
  data-sala="<?= (int) $sala['id'] ?>"
  data-nombre="<?= e($yo ? ($yo['nombre_visible'] ?? $yo['username']) : '') ?>"
  data-avatar="<?= e($yo ? (url_publica($yo['avatar_path'] ?? null) ?? '') : '') ?>">
<header class="sala-cabeza">
<span class="sala-kanji" aria-hidden="true"><?= $actKanji ?></span>
<div>
<p class="sala-actividad"><?= e($actNombre) ?> · hasta <?= (int) $sala['maximo'] ?> personas</p>
<h1 class="sala-nombre"><?= e($sala['nombre']) ?></h1>
<?php if ($sala['tema'] !== ''): ?><p class="sala-tema"><?= e($sala['tema']) ?></p><?php endif ?>
<p class="tenue">Abrió <?= enlace_cripta($creador) ?>, <?= fecha_relativa($sala['creado_en']) ?></p>
</div>
</header>

<div class="sala-escenario" aria-live="polite">
<ul class="sala-gente" id="sala-gente"></ul>
<p class="sala-vacia tenue" id="sala-aviso"><?= $yo ? 'Toca «Entrar a la sala» y permite el micrófono.' : 'Entra con tu cuenta para unirte.' ?></p>
</div>

<div class="sala-controles">
<?php if ($yo): ?>
<button type="button" class="boton sala-entrar" id="sala-entrar">Entrar a la sala</button>
<button type="button" class="boton boton-fantasma sala-mic" id="sala-mic" hidden aria-pressed="false">Silenciarme</button>
<button type="button" class="boton sala-salir" id="sala-salir" hidden>Salir</button>
<?php else: ?>
<a class="boton" href="entrar.php?volver=<?= rawurlencode('salas.php?sala=' . (int) $sala['id']) ?>#entrar">Entrar con mi cuenta</a>
<?php endif ?>
</div>
<p class="pista">El audio va directo entre las personas de la sala; NecroSpace no lo graba. Usa audífonos para que no haya eco.</p>
<?php if ($esMia || $esAdmin): ?>
<form method="post" action="salas.php" data-confirmar="¿Cerrar la sala? Todos saldrán.">
<?= campo_sello() ?><input type="hidden" name="accion" value="cerrar"><input type="hidden" name="sala" value="<?= (int) $sala['id'] ?>">
<button type="submit" class="enlace">Cerrar la sala</button>
</form>
<?php endif ?>
</section>
<?php
    pie(['salas']);
    exit;
}

// ── La lista ─────────────────────────────────────────────────────────────────
$sinTabla = false;
try {
    $salas = sb_leer('salas_voz', [
        'select' => 'id,nombre,tema,actividad,maximo,creado_en,ultima_actividad,creador:usuarios!salas_voz_creador_id_fkey(username,perfiles(nombre_visible,avatar_path))',
        'ultima_actividad' => 'gt.' . gmdate('Y-m-d\TH:i:s\Z', time() - 1800),
        'order' => 'ultima_actividad.desc',
        'limit' => 40,
    ]);
    $ocupacion = array_column(sb_rpc('salas_ocupacion') ?? [], 'personas', 'sala');
} catch (ErrorSupabase) {
    $salas = [];
    $ocupacion = [];
    $sinTabla = true;
}
// primero las que tienen gente
usort($salas, fn($a, $b) => ($ocupacion[$b['id']] ?? 0) <=> ($ocupacion[$a['id']] ?? 0));

describir('Salas de voz de NecroSpace: entra a platicar, escuchar música, jugar o estudiar con la comunidad visual kei.');
cabecera('Salas de voz', 'salas', ['portada', 'zonas', 'salas']);
zona_cabeza('声', 'Salas de voz', 'Abre una sala o únete a una: para platicar, escuchar música juntos, jugar, estudiar o practicar idiomas.');
?>
<div class="salas">
<section class="salas-lista" aria-labelledby="t-salas">
<h2 id="t-salas" class="salas-titulo">Abiertas ahora</h2>
<?php if (!$salas): ?>
<?= estado('vacio', $sinTabla ? 'Las salas de voz todavía no están abiertas en esta base de datos.' : 'No hay salas abiertas. Abre la primera y espera a que llegue la gente.') ?>
<?php else: ?>
<ul class="salas-grid">
<?php foreach ($salas as $s):
    $c = persona($s['creador']);
    [$actNombre, $actKanji] = ACTIVIDADES[$s['actividad']] ?? ACTIVIDADES['charla'];
    $n = (int) ($ocupacion[$s['id']] ?? 0); ?>
<li><a class="sala-tarjeta<?= $n ? ' con-gente' : '' ?>" href="salas.php?sala=<?= (int) $s['id'] ?>">
<span class="sala-kanji" aria-hidden="true"><?= $actKanji ?></span>
<span class="sala-tarjeta-texto">
<span class="sala-actividad"><?= e($actNombre) ?></span>
<strong><?= e($s['nombre']) ?></strong>
<?php if ($s['tema'] !== ''): ?><span class="tenue"><?= e(mb_strimwidth($s['tema'], 0, 90, '…')) ?></span><?php endif ?>
<span class="sala-ocupada"><span class="sala-punto" aria-hidden="true"></span><?= $n ?>/<?= (int) $s['maximo'] ?> <?= $n === 1 ? 'persona' : 'personas' ?> · de <?= e($c['nombre_visible'] ?? $c['username'] ?? '') ?></span>
</span>
</a></li>
<?php endforeach ?>
</ul>
<?php endif ?>
</section>

<section class="marco salas-abrir" aria-labelledby="t-abrir">
<h2 class="marco-titulo" id="t-abrir">Abrir una sala</h2>
<div class="marco-cuerpo">
<?php if ($sinTabla): ?>
<p class="tenue">Todavía no se pueden abrir salas.</p>
<?php elseif ($yo): ?>
<form method="post" action="salas.php" class="formulario">
<?= campo_sello() ?><input type="hidden" name="accion" value="abrir">
<div class="campo"><label for="s-nombre">Nombre de la sala</label><input id="s-nombre" name="nombre" maxlength="60" required placeholder="Escuchando Plastic Tree de madrugada"></div>
<div class="campo"><label for="s-actividad">¿Qué van a hacer?</label><select id="s-actividad" name="actividad"><?php foreach (ACTIVIDADES as $k => [$n]): ?><option value="<?= $k ?>"><?= e($n) ?></option><?php endforeach ?></select></div>
<div class="campo"><label for="s-tema">De qué se trata <span class="tenue">(opcional)</span></label><input id="s-tema" name="tema" maxlength="200" placeholder="Cada quien pone una canción y platicamos"></div>
<div class="campo"><label for="s-max">Máximo de personas</label><select id="s-max" name="maximo"><?php foreach ([2, 3, 4, 5, 6, 8] as $m): ?><option<?= $m === 6 ? ' selected' : '' ?>><?= $m ?></option><?php endforeach ?></select></div>
<div><button type="submit" class="boton">Abrir sala</button></div>
<p class="pista">Las salas sin nadie se cierran solas después de 30 minutos.</p>
</form>
<?php else: ?>
<p><a href="entrar.php?volver=salas.php#entrar">Entra</a> para abrir una sala.</p>
<?php endif ?>
</div>
</section>
</div>
<?php pie(['salas']);   // salas.js también aquí: al abrir una sala, la página cambia sin recargar
