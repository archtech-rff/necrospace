<?php
// Mensajes directos: bandeja a la izquierda y la conversación a la derecha.
//   mensajes.php                      bandeja
//   mensajes.php?con=12               una conversación
//   mensajes.php?con=nuevo&u=yoel     abre (o encuentra) la conversación con alguien
//   …&anuncio=5                       la conversación empieza por un anuncio del bazar
// Los mensajes nuevos llegan solos (js/mensajes.js pregunta cada pocos segundos).
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/social.php';

$yo = exigir_sesion();
$con = $_GET['con'] ?? '';

if ($con === 'nuevo') {
    $cid = null;
    intentar(function () use (&$cid) {
        $anuncio = (int) ($_GET['anuncio'] ?? 0);
        $cid = sb_rpc('abrir_conversacion', ['p_username' => (string) ($_GET['u'] ?? ''), 'p_anuncio' => $anuncio ?: null]);
    });
    redirigir($cid ? 'mensajes.php?con=' . (int) $cid . '#escribir' : 'mensajes.php');
}
$con = (int) $con;
$aqui = 'mensajes.php' . ($con ? '?con=' . $con : '');

// Envío rápido desde js/mensajes.js: responde JSON sin volver a pintar la página.
if (($_SERVER['HTTP_X_NECRO'] ?? '') === 'mensaje' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    if (!$con || !hash_equals(sello(), (string) ($_POST['sello'] ?? ''))) {
        http_response_code(400);
        echo json_encode(['error' => 'El formulario caducó. Recarga la página.']);
        exit;
    }
    try {
        $id = sb_rpc('enviar_mensaje', ['p_conversacion' => $con, 'p_texto' => campo('contenido')]);
        echo json_encode(['id' => (int) $id]);
    } catch (ErrorSupabase $error) {
        http_response_code(422);
        echo json_encode(['error' => $error->getMessage()], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

if (es_post() && campo('accion') === 'enviar' && $con) {
    intentar(fn() => sb_rpc('enviar_mensaje', ['p_conversacion' => $con, 'p_texto' => campo('contenido')]));
    olvidar_pendientes();
    redirigir($aqui . '#escribir');
}

$bandeja = sb_rpc('mis_conversaciones') ?? [];
// Como en MSN: quién está en línea y su estado ("♪ Escuchando…"). Si la base aún no
// tiene 16 o 19, simplemente no se muestra.
$msn = [];
if ($bandeja) {
    $lista = implode(',', array_map(fn($b) => '"' . str_replace('"', '', $b['username']) . '"', $bandeja));
    try {
        foreach (sb_leer('usuarios', ['select' => 'username,visto_en,perfiles(estado)', 'username' => 'in.(' . $lista . ')']) as $u) {
            $per = $u['perfiles'][0] ?? $u['perfiles'] ?? [];
            $msn[$u['username']] = ['linea' => !empty($u['visto_en']) && strtotime($u['visto_en']) > time() - 300, 'estado' => (string) ($per['estado'] ?? '')];
        }
    } catch (ErrorSupabase) {}
}
const ZUMBIDO = '[zumbido]';
const KAOMOJIS = ['(◕‿◕)', '(╥﹏╥)', '(｡•́︿•̀｡)', '(≧▽≦)', '(＾▽＾)', '(っ˘ω˘ς)', '(ง •̀_•́)ง', '(¬‿¬)', '(⊙_⊙)', '(╯°□°）╯︵ ┻━┻', 'ʕ•ᴥ•ʔ', '(=^･ω･^=)', '♡(˃͈ દ ˂͈ ༶ )', '(*˘︶˘*).｡*♡', '✧･ﾟ: *✧･ﾟ:*', '†', '☆彡', '✟', '⛧', '♰', '☾', '✿', '♪♫', '★☆'];
$actual = null;
$mensajes = [];
$anuncio = null;
if ($con) {
    foreach ($bandeja as $b) if ((int) $b['id'] === $con) $actual = $b;
    if ($actual) {
        $mensajes = array_reverse(sb_leer('mensajes', ['select' => 'id,autor_id,contenido,creado_en,leido_en', 'conversacion_id' => 'eq.' . $con, 'order' => 'id.desc', 'limit' => 200]));
        if ($actual['anuncio_id']) $anuncio = sb_uno('anuncios', ['select' => 'id,tipo,titulo,precio,imagen_path,estado,banda,ciudad,categoria,descripcion', 'id' => 'eq.' . (int) $actual['anuncio_id']]);
        try { sb_rpc('leer_conversacion', ['p_conversacion' => $con]); } catch (ErrorSupabase) {}
        olvidar_pendientes();
    }
}

cabecera($actual ? 'Mensajes con ' . ($actual['nombre_visible'] ?? $actual['username']) : 'Mensajes', 'mensajes', ['portada', 'zonas', 'social']);
zona_cabeza('手紙', 'Mensajes', 'Conversaciones privadas: para cerrar un trato, ponerse de acuerdo para un live o platicar.');
?>
<div class="buzon<?= $actual ? ' buzon-abierto' : '' ?>">
<nav class="buzon-lista" aria-label="Conversaciones">
<?php if (!$bandeja): ?>
<?= estado('vacio', 'Todavía no hablas con nadie. Entra a un perfil y toca "Mandar mensaje".', '<a class="boton boton-fantasma" href="aquelarre.php">Buscar almas en la Comunidad</a>') ?>
<?php endif ?>
<?php foreach ($bandeja as $b): $p = ['username' => $b['username'], 'nombre_visible' => $b['nombre_visible'], 'avatar_path' => $b['avatar_path']]; ?>
<a class="buzon-item<?= (int) $b['id'] === $con ? ' activo' : '' ?><?= $b['sin_leer'] ? ' sin-leer' : '' ?>" href="mensajes.php?con=<?= (int) $b['id'] ?>#escribir"<?= (int) $b['id'] === $con ? ' aria-current="page"' : '' ?>>
<?= retrato($p, 'retrato-chico') ?>
<span class="buzon-texto"><strong><?php if (isset($msn[$b['username']])): ?><span class="msn-punto<?= $msn[$b['username']]['linea'] ? ' en-linea-msn' : '' ?>" title="<?= $msn[$b['username']]['linea'] ? 'En línea' : 'Desconectado' ?>"></span><?php endif ?><?= e($b['nombre_visible'] ?? $b['username']) ?></strong>
<?php if (($msn[$b['username']]['estado'] ?? '') !== ''): ?><span class="msn-estado"><?= e($msn[$b['username']]['estado']) ?></span><?php endif ?>
<span class="tenue"><?= $b['ultimo'] !== null ? ($b['ultimo_mio'] ? 'Tú: ' : '') . e($b['ultimo'] === ZUMBIDO ? '📳 ¡Zumbido!' : mb_strimwidth($b['ultimo'], 0, 46, '…')) : 'Sin mensajes todavía' ?></span></span>
<span class="buzon-meta"><span class="tenue"><?= fecha_relativa($b['ultimo_en']) ?></span><?php if ($b['sin_leer']): ?><span class="insignia-num"><?= (int) $b['sin_leer'] ?></span><?php endif ?></span>
</a>
<?php endforeach ?>
</nav>

<section class="conversacion" aria-label="Conversación">
<?php if (!$actual): ?>
<?php if ($con): ?><?= estado('error', 'Esa conversación no es tuya o ya no existe.') ?><?php else: ?>
<div class="conversacion-vacia"><span aria-hidden="true">✉</span><p>Elige una conversación de la lista.</p></div>
<?php endif ?>
<?php else: $otro = ['username' => $actual['username'], 'nombre_visible' => $actual['nombre_visible'], 'avatar_path' => $actual['avatar_path']]; ?>
<header class="conversacion-cabeza">
<a class="volver-buzon" href="mensajes.php" aria-label="Volver a la bandeja">←</a>
<?= retrato($otro, 'retrato-chico') ?>
<p><?= enlace_cripta($otro) ?><br><span class="tenue">@<?= e($actual['username']) ?><?= ($msn[$actual['username']]['estado'] ?? '') !== '' ? ' · ' . e($msn[$actual['username']]['estado']) : '' ?></span></p>
<span class="conversacion-llamar">
<button type="button" class="boton-icono" data-zumbido title="Mandar un zumbido (como en MSN)" aria-label="Mandar un zumbido">📳</button>
<button type="button" class="boton-icono" data-llamar="<?= $con ?>" data-video="0" data-nombre="<?= e($actual['nombre_visible'] ?? $actual['username']) ?>" data-avatar="<?= e(url_publica($actual['avatar_path']) ?? '') ?>" title="Llamar" aria-label="Llamar a <?= e($actual['nombre_visible'] ?? $actual['username']) ?>">☏</button>
<button type="button" class="boton-icono" data-llamar="<?= $con ?>" data-video="1" data-nombre="<?= e($actual['nombre_visible'] ?? $actual['username']) ?>" data-avatar="<?= e(url_publica($actual['avatar_path']) ?? '') ?>" title="Videollamada" aria-label="Videollamada con <?= e($actual['nombre_visible'] ?? $actual['username']) ?>">◉</button>
</span>
</header>
<?php if ($anuncio): ?>
<a class="conversacion-anuncio" href="anuncio.php?id=<?= (int) $anuncio['id'] ?>"><img src="<?= e(url_publica($anuncio['imagen_path']) ?: 'assets/sin-foto.svg') ?>" alt="" width="48" height="48"><span><span class="tipo-anuncio tipo-<?= e($anuncio['tipo']) ?>"><?= e(TIPOS_ANUNCIO[$anuncio['tipo']]) ?></span> <?= e($anuncio['titulo']) ?><?= $anuncio['precio'] !== null ? ' · ' . precio($anuncio['precio']) : '' ?></span></a>
<?php endif ?>
<ol class="burbujas" id="burbujas" data-emojis="<?= e(implode(',', EMOJIS)) ?>" data-con="<?= $con ?>" data-yo="<?= e($yo['id']) ?>" data-ultimo="<?= $mensajes ? (int) end($mensajes)['id'] : 0 ?>">
<?php if (!$mensajes): ?><li class="burbujas-vacio tenue">Escribe el primer mensaje.</li><?php endif ?>
<?php foreach ($mensajes as $m): $mio = $m['autor_id'] === $yo['id']; ?>
<li class="burbuja<?= $mio ? ' mia' : '' ?><?= $m['contenido'] === ZUMBIDO ? ' zumbido' : '' ?>" data-id="<?= (int) $m['id'] ?>"><p><?= $m['contenido'] === ZUMBIDO ? ($mio ? '📳 Mandaste un zumbido' : '📳 ¡Te mandó un zumbido!') : con_emojis(parrafos($m['contenido'])) ?></p><time datetime="<?= e($m['creado_en']) ?>"><?= fecha_relativa($m['creado_en']) ?><?= $mio && $m['leido_en'] ? ' · visto' : '' ?></time></li>
<?php endforeach ?>
</ol>
<form method="post" action="<?= e($aqui) ?>" class="escribir" id="escribir">
<?= campo_sello() ?><input type="hidden" name="accion" value="enviar">
<label for="msj" class="visualmente-oculto">Mensaje</label>
<textarea id="msj" name="contenido" rows="1" maxlength="2000" required placeholder="Escribe un mensaje…" autocomplete="off"></textarea>
<details class="emojis-caja"><summary aria-label="Emojis" title="Emojis">☺</summary>
<div class="emojis-lista"><?php foreach (EMOJIS as $em): ?><button type="button" class="emoji-boton" data-emoji=":<?= $em ?>:" title=":<?= $em ?>:"><img src="assets/emojis/<?= $em ?>.webp" alt=":<?= $em ?>:" width="48" height="48" loading="lazy"></button><?php endforeach ?></div>
</details>
<details class="emojis-caja kaomoji-caja"><summary aria-label="Kaomoji y símbolos" title="Kaomoji y símbolos">(◕‿◕)</summary>
<div class="kaomoji-lista"><?php foreach (KAOMOJIS as $k): ?><button type="button" class="emoji-boton kaomoji" data-emoji="<?= e($k) ?>"><?= e($k) ?></button><?php endforeach ?></div>
</details>
<button type="submit" class="boton">Enviar</button>
</form>
<?php endif ?>
</section>
</div>
<?php pie(['mensajes']);
