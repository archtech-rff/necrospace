<?php
// Perfil: el perfil de una persona.  cripta.php?u=<username>
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/musica.php';
require __DIR__ . '/inc/eventos.php';

const FIRMAS_POR_PAGINA = 10;

$yo = yo();
$username = mb_strtolower(trim((string) ($_GET['u'] ?? '')));

// Sin ?u= → el directorio de perfiles.
if ($username === '') redirigir('perfiles.php');

$cripta = sb_rpc('cripta', ['p_username' => $username]);
$aqui = 'cripta.php?u=' . rawurlencode($username);

if (!$cripta) {
    http_response_code(404);
    cabecera('Perfil no encontrado', 'criptas', ['cripta']);
    echo estado('vacio', 'Aquí no descansa nadie llamado "' . $username . '".', '<a class="boton boton-fantasma" href="index.php">Volver a la ciudad</a>');
    pie();
    exit;
}

$usuario = $cripta['usuario'];
$perfil = $cripta['perfil'];

// ── Formularios: seguir, dejar de seguir, firmar el muro, borrar una firma ───
if (es_post()) {
    if (!$yo) redirigir('entrar.php?volver=' . rawurlencode($aqui) . '#entrar');
    switch (campo('accion')) {
        case 'seguir':
            intentar(fn() => sb_insertar('amistades', ['amigo_id' => $usuario['id']]), 'Ahora lo sigues.');
            break;
        case 'dejar':
            intentar(fn() => sb_borrar('amistades', ['usuario_id' => 'eq.' . $yo['id'], 'amigo_id' => 'eq.' . $usuario['id']]), 'Ya no lo sigues.');
            break;
        case 'firmar':
            intentar(function () use ($usuario) {
                $texto = campo('contenido');
                if ($texto === '' || mb_strlen($texto) > 500) throw new ErrorSupabase('Tu firma debe tener entre 1 y 500 caracteres.');
                sb_insertar('muro', ['perfil_id' => $usuario['id'], 'contenido' => $texto]);
            }, 'Firma dejada.');
            break;
        case 'borrar-firma':
            intentar(function () {
                // La base decide si puedo: autor de la firma, dueño del muro o admin.
                if (!sb_borrar('muro', ['id' => 'eq.' . (int) campo('firma')])) throw new ErrorSupabase('No puedes borrar esta firma.');
            }, 'Firma borrada.');
            break;
    }
    redirigir($aqui);
}

// ── Datos de la página ──────────────────────────────────────────────────────
// Todo lo que falta del perfil se pide junto (en paralelo): la página espera una sola vez.
$pagina = max(0, (int) ($_GET['p'] ?? 0));
$juntas = [
    'muro' => ['leer', 'muro', [
        'select' => 'id,contenido,creado_en,autor_id,autor:usuarios!muro_autor_id_fkey(username,perfiles(nombre_visible,avatar_path))',
        'perfil_id' => 'eq.' . $usuario['id'],
        'order' => 'creado_en.desc',
        'offset' => $pagina * FIRMAS_POR_PAGINA,
        'limit' => FIRMAS_POR_PAGINA + 1,   // una de más para saber si hay otra página
    ]],
    'perfil' => ['leer', 'perfiles', ['select' => 'css_propio,html_propio,honmei,banda_favorita,ciudad,marco,estado', 'usuario_id' => 'eq.' . $usuario['id'], 'limit' => 1]],
    'va' => ['leer', 'asistencias', ['select' => 'tipo,eventos!asistencias_evento_id_fkey(id,banda,fecha,ciudad,estado)', 'usuario_id' => 'eq.' . $usuario['id'], 'tipo' => 'eq.voy', 'limit' => 20]],
];
// Una visita cuenta solo cuando alguien abre el perfil, no cuando el navegador lo adelanta al pasar el ratón.
$adelantada = str_contains($_SERVER['HTTP_SEC_PURPOSE'] ?? $_SERVER['HTTP_PURPOSE'] ?? '', 'prefetch');
if (!$cripta['es_mia'] && !$adelantada) $juntas['visita'] = ['rpc', 'registrar_visita', ['p_usuario' => $usuario['id']]];
$datos = sb_varios($juntas);
if (array_key_exists('visita', $datos) && !($datos['visita'] instanceof ErrorSupabase)) $perfil['visitas']++;   // esta visita ya cuenta

$filas = sb_dato($datos['muro']);
$hayMas = count($filas) > FIRMAS_POR_PAGINA;
$firmas = array_slice($filas, 0, FIRMAS_POR_PAGINA);

// Código propio, escena (honmei, banda, ciudad, marco) y estado MSN salen de la misma fila.
// Si la base es vieja y le falta alguna columna, se piden por separado como antes.
$fila = $datos['perfil'] instanceof ErrorSupabase ? null : ($datos['perfil'][0] ?? []);
if ($fila === null) {
    $fila = [];
    foreach (['css_propio,html_propio', 'honmei,banda_favorita,ciudad,marco', 'honmei,banda_favorita,ciudad', 'estado'] as $campos) {
        try { $fila += sb_uno('perfiles', ['select' => $campos, 'usuario_id' => 'eq.' . $usuario['id']]) ?? []; } catch (ErrorSupabase) {}
    }
}
// Código propio (CSS y HTML del dueño). Con ?simple=1 se ve el perfil sin ese código.
$codigo = null;
if (($fila['css_propio'] ?? '') !== '' || ($fila['html_propio'] ?? '') !== '') {
    $codigo = ['css' => $fila['css_propio'] ?? '', 'html' => $fila['html_propio'] ?? ''];
}
$sinCodigo = isset($_GET['simple']);

// El tema equipado y el color elegido cambian las variables CSS solo dentro del perfil.
$estilo = '';
$acento = null;
foreach (($cripta['tema']['datos']['vars'] ?? []) as $variable => $valor) {
    if (preg_match('/^--[a-z-]+$/', $variable) && es_color($valor)) {
        $estilo .= $variable . ':' . $valor . ';';
        if ($variable === '--acento') $acento = $valor;
    }
}
if (es_color($perfil['color_acento'])) {
    $acento = $perfil['color_acento'];
    $estilo .= '--acento:' . $acento . ';';
}
if ($acento) {
    // El texto sobre el acento debe leerse: negro si el acento es claro, hueso si es oscuro.
    [$r, $g, $b] = sscanf($acento, '#%02x%02x%02x');
    $estilo .= '--sobre-acento:' . ($r * 0.299 + $g * 0.587 + $b * 0.114 > 150 ? '#0A0C0D' : '#F4F1EA') . ';';
}

// Su escena: honmei, banda y ciudad, y los lives a los que va.
$escena = array_intersect_key($fila, array_flip(['honmei', 'banda_favorita', 'ciudad', 'marco', 'estado']));
$vaA = array_values(array_filter(array_map(fn($a) => $a['eventos'], sb_dato($datos['va'])),
    fn($e) => $e && $e['estado'] === 'aprobado' && $e['fecha'] >= hoy_mx()));
usort($vaA, fn($a, $b) => strcmp($a['fecha'], $b['fecha']));

$banner = url_publica($perfil['banner_path']);
// La muestra de 30 s de su canción (Deezer). Si Deezer no contesta, el reproductor lo dice.
$muestraPerfil = $perfil['cancion'] ? (deezer_una((int) $perfil['cancion']['deezer_id'])['muestra'] ?? null) : null;
$puedoEntrar = 'entrar.php?volver=' . rawurlencode($aqui) . '#entrar';

describir('El perfil de ' . $perfil['nombre_visible'] . ' (@' . $usuario['username'] . ') en NecroSpace' . ($perfil['epitafio'] !== '' ? ': ' . $perfil['epitafio'] : '.'));
cabecera($perfil['nombre_visible'], 'criptas', ['cripta', 'eventos']);
$nombre = $perfil['nombre_visible'];
$siguiendo = (int) $cripta['seguidores'];
?>
<p id="cripta-aviso" class="tenue">
<?php if ($codigo): ?>
<a href="<?= e($aqui . ($sinCodigo ? '' : '&simple=1')) ?>"><?= $sinCodigo ? 'Ver con su decoración' : 'Ver sin decoración' ?></a>
<?php endif ?>
</p>
<div id="cripta"<?= $estilo ? ' style="' . e($estilo) . '"' : '' ?>>

<header class="perfil-cabeza">
<div class="cripta-banner"><?php if ($banner): ?><img src="<?= e($banner) ?>" alt=""><?php endif ?></div>
<div class="perfil-cabeza-texto">
<span class="perfil-tategaki" lang="ja" aria-hidden="true">名鑑</span>
<div>
<h1 class="cripta-nombre"><?= e($nombre) ?></h1>
<p class="perfil-usuario">@<?= e($usuario['username']) ?></p>
<?php if (($escena['estado'] ?? '') !== ''): ?><p class="msn-estado perfil-estado"><?= e($escena['estado']) ?></p><?php endif ?>
<?php if ($perfil['epitafio'] !== ''): ?><p class="epitafio">“<?= e($perfil['epitafio']) ?>”</p><?php endif ?>
</div>
</div>
</header>

<div class="cripta-columnas">

<div class="cripta-lado">
<section class="perfil-ficha cripta-identidad">
<?= con_marco(retrato($perfil + ['username' => $usuario['username']], 'retrato-grande'), $escena['marco'] ?? '') ?>
<div class="perfil-ficha-datos">
<?php if (($escena['ciudad'] ?? '') !== ''): ?><p><?= e($escena['ciudad']) ?></p><?php endif ?>
<p><span data-cuenta-de="seguidores"><?= $siguiendo ?></span> <?= $siguiendo === 1 ? 'seguidor' : 'seguidores' ?></p>
<p class="perfil-visitas"><span class="contador"><?= str_pad((string) $perfil['visitas'], 6, '0', STR_PAD_LEFT) ?></span> visitas</p>
<?php if ($cripta['insignia']): ?><p class="insignia">Insignia: <?= e($cripta['insignia']['nombre']) ?></p><?php endif ?>
<?php if ($cripta['es_vendedor']): ?><p class="insignia">Vendedor del Mercado</p><?php endif ?>
</div>
</section>

<?php if ($perfil['cancion']): ?>
<section class="reproductor" aria-label="Su canción">
<p class="reproductor-cabeza"><span>▶ Reproductor</span><span lang="ja">音楽</span></p>
<div class="reproductor-cuerpo">
<?= funda($perfil['cancion']['portada'] ?: null, $perfil['cancion']['titulo'], $perfil['cancion']['artista'], 'funda-chica') ?>
<div><p class="reproductor-titulo"><?= e($perfil['cancion']['titulo']) ?></p><p class="tenue"><?= e($perfil['cancion']['artista']) ?></p></div>
</div>
<?php if ($muestraPerfil): ?><audio controls preload="none" src="<?= e($muestraPerfil) ?>">Tu navegador no puede reproducir la muestra.</audio><?php else: ?><p class="tenue reproductor-nota">Muestra no disponible por ahora.</p><?php endif ?>
</section>
<?php endif ?>

<section class="marco"><h2 class="marco-titulo">Contactar a <?= e($nombre) ?></h2><div class="marco-cuerpo">
<?php if ($cripta['es_mia']): ?>
<div class="contacto">
<a class="contacto-op" href="editar-cripta.php"><span aria-hidden="true">✎</span>Editar mi perfil</a>
<a class="contacto-op" href="editar-cripta.php#top8"><span aria-hidden="true">★</span>Elegir mi Top 8</a>
<a class="contacto-op" href="mensajes.php"><span aria-hidden="true">✉</span>Mis mensajes</a>
<a class="contacto-op" href="relicario.php"><span aria-hidden="true">✦</span>Temas e insignias</a>
</div>
<?php elseif (!$yo): ?>
<div class="contacto">
<a class="contacto-op" href="<?= e($puedoEntrar) ?>"><span aria-hidden="true">+</span>Entra para seguir</a>
<a class="contacto-op" href="#muro"><span aria-hidden="true">✍</span>Ver su muro</a>
</div>
<?php else: ?>
<div class="contacto">
<form method="post" action="<?= e($aqui) ?>" data-rapido data-si="seguir" data-no="dejar" data-cuenta="seguidores"><?= campo_sello() ?><input type="hidden" name="accion" value="<?= $cripta['lo_sigo'] ? 'dejar' : 'seguir' ?>"><button type="submit" class="contacto-op" aria-pressed="<?= $cripta['lo_sigo'] ? 'true' : 'false' ?>" data-texto-si="Dejar de seguir" data-texto-no="Seguir" data-signo><span aria-hidden="true" class="rapido-signo"><?= $cripta['lo_sigo'] ? '−' : '+' ?></span><span class="rapido-texto"><?= $cripta['lo_sigo'] ? 'Dejar de seguir' : 'Seguir' ?></span></button></form>
<a class="contacto-op" href="mensajes.php?con=nuevo&amp;u=<?= rawurlencode($usuario['username']) ?>"><span aria-hidden="true">✉</span>Mandar mensaje</a>
<a class="contacto-op" href="#muro"><span aria-hidden="true">✍</span>Firmar su muro</a>
<?php if ($cripta['tienda']): ?><a class="contacto-op" href="tienda.php?t=<?= rawurlencode($cripta['tienda']['slug']) ?>"><span aria-hidden="true">¥</span>Ver su puesto</a><?php else: ?><a class="contacto-op" href="#top8"><span aria-hidden="true">★</span>Ver su Top 8</a><?php endif ?>
</div>
<?php endif ?>
</div></section>

<section class="marco cripta-escena"><h2 class="marco-titulo">Detalles</h2><div class="marco-cuerpo">
<table class="detalles">
<?php if (($escena['banda_favorita'] ?? '') !== ''): ?><tr><th scope="row">Banda</th><td><?= e($escena['banda_favorita']) ?></td></tr><?php endif ?>
<?php if (($escena['honmei'] ?? '') !== ''): ?><tr><th scope="row">Honmei</th><td><?= e($escena['honmei']) ?></td></tr><?php endif ?>
<?php if (($escena['ciudad'] ?? '') !== ''): ?><tr><th scope="row">Ciudad</th><td><?= e($escena['ciudad']) ?></td></tr><?php endif ?>
<tr><th scope="row">Sigue a</th><td><?= (int) $cripta['sigue_a'] ?></td></tr>
<tr><th scope="row">Canciones</th><td><?= (int) $cripta['tumbas'] ?> <?= $cripta['tumbas'] == 1 ? 'invocada' : 'invocadas' ?></td></tr>
</table>
<?php if ($vaA): ?>
<p class="tenue">Va a:</p>
<ul class="lista-simple"><?php foreach ($vaA as $ev): ?><li><a href="evento.php?id=<?= (int) $ev['id'] ?>"><?= e($ev['banda']) ?></a> <span class="tenue">· <?= e($ev['ciudad']) ?> · <?= date('d/m/Y', strtotime($ev['fecha'])) ?></span></li><?php endforeach ?></ul>
<?php endif ?>
</div></section>


<?php if ($cripta['tienda']): ?>
<section class="marco"><h2 class="marco-titulo">Su puesto</h2><div class="marco-cuerpo">
<p><?= e($cripta['tienda']['nombre']) ?></p>
<a href="tienda.php?t=<?= rawurlencode($cripta['tienda']['slug']) ?>">Ir a la tienda</a>
</div></section>
<?php endif ?>

<p class="perfil-url"><span>Dirección de su perfil</span><code>cripta.php?u=<?= e($usuario['username']) ?></code></p>
</div>

<div class="cripta-centro">
<p class="perfil-red"><?= e($nombre) ?> está en la red de NecroSpace · <span lang="ja">死者の都</span></p>

<section class="marco"><h2 class="marco-titulo">Sobre mí</h2><div class="marco-cuerpo">
<?php if ($perfil['bio'] !== ''): ?>
<p class="bio"><?= parrafos($perfil['bio']) ?></p>
<?php else: ?>
<p class="tenue"><?= $cripta['es_mia'] ? 'Cuenta quién eres desde "Editar mi perfil".' : 'Esta alma prefiere el misterio.' ?></p>
<?php endif ?>
</div></section>

<section class="marco" id="top8"><h2 class="marco-titulo">Top 8 de <?= e($nombre) ?></h2><div class="marco-cuerpo">
<p class="tenue"><?= e($nombre) ?> tiene <span data-cuenta-de="seguidores"><?= $siguiendo ?></span> <?= $siguiendo === 1 ? 'seguidor' : 'seguidores' ?>.</p>
<?php if ($cripta['top']): ?>
<div class="top8">
<?php foreach ($cripta['top'] as $amigo): ?>
<a href="cripta.php?u=<?= rawurlencode($amigo['username']) ?>"><?= retrato($amigo, 'retrato-medio') ?><span><?= e($amigo['nombre_visible']) ?></span></a>
<?php endforeach ?>
</div>
<?php else: ?>
<p class="tenue"><?= $cripta['es_mia'] ? 'Sigue a alguien y elígelo para tu Top 8.' : 'Aún no elige a sus ocho.' ?></p>
<?php endif ?>
</div></section>

<section class="marco" id="muro"><h2 class="marco-titulo">Muro de <?= e($nombre) ?></h2><div class="marco-cuerpo">
<?php if ($yo): ?>
<form method="post" action="<?= e($aqui) ?>" class="formulario">
<?= campo_sello() ?><input type="hidden" name="accion" value="firmar">
<label for="firma">Deja tu firma</label>
<textarea id="firma" name="contenido" rows="2" maxlength="500" required></textarea>
<div><button type="submit" class="boton">Firmar el muro</button></div>
</form>
<?php else: ?>
<p class="tenue"><a href="<?= e($puedoEntrar) ?>">Entra</a> para dejar tu firma.</p>
<?php endif ?>
<div id="muro-lista">
<?php if (!$firmas && $pagina === 0): ?><p class="tenue">Nadie ha firmado este muro. Sé la primera firma.</p><?php endif ?>
<?php foreach ($firmas as $f):
    $autor = persona($f['autor']);
    $puedoBorrar = $yo && ($f['autor_id'] === $yo['id'] || $cripta['es_mia'] || $yo['rol'] === 'admin'); ?>
<article class="firma">
<?= retrato($autor, 'retrato-chico') ?>
<div class="firma-cuerpo">
<p class="firma-cabeza"><?= enlace_cripta($autor) ?><span class="tenue"><?= fecha_relativa($f['creado_en']) ?></span></p>
<p><?= parrafos($f['contenido']) ?></p>
<?php if ($puedoBorrar): ?>
<form method="post" action="<?= e($aqui) ?>" data-confirmar="¿Borrar esta firma? No se puede deshacer."><?= campo_sello() ?><input type="hidden" name="accion" value="borrar-firma"><input type="hidden" name="firma" value="<?= (int) $f['id'] ?>"><button type="submit" class="enlace">Borrar firma</button></form>
<?php endif ?>
</div>
</article>
<?php endforeach ?>
</div>
<p class="paginas">
<?php if ($pagina > 0): ?><a class="boton boton-fantasma" href="<?= e($aqui . '&p=' . ($pagina - 1)) ?>#muro" data-suave>Firmas más nuevas</a><?php endif ?>
<?php if ($hayMas): ?><a class="boton boton-fantasma" href="<?= e($aqui . '&p=' . ($pagina + 1)) ?>#muro" data-suave>Firmas anteriores</a><?php endif ?>
</p>
</div></section>
</div>

</div>
</div>
<?php if ($codigo && !$sinCodigo): ?>
<script type="application/json" id="codigo-propio"><?= json_encode($codigo, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE) ?></script>
<?php endif ?>
<?php pie(['cripta']);
