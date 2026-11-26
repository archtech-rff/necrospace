<?php
// Panel de administración. Solo entra quien tiene rol 'admin'; además, cada función de la
// base (admin_*) revisa el rol otra vez, así que nadie puede saltarse esta página.
// Pestañas: resumen · usuarios (con mini perfil) · reportes · eventos · puestos · base de datos · bitácora
require __DIR__ . '/inc/vista.php';

$yo = exigir_sesion();
if ($yo['rol'] !== 'admin') {
    http_response_code(403);
    cabecera('Solo admins', '', ['portada', 'zonas']);
    echo estado('error', 'Esta página es solo para quienes cuidan la ciudad.', '<a class="boton boton-fantasma" href="index.php">Volver a la ciudad</a>');
    pie();
    exit;
}

const PESTANAS = [
    'resumen' => 'Resumen', 'usuarios' => 'Usuarios', 'reportes' => 'Reportes', 'eventos' => 'Eventos',
    'puestos' => 'Puestos', 'base' => 'Base de datos', 'bitacora' => 'Bitácora',
];
$tab = array_key_exists($_GET['tab'] ?? '', PESTANAS) ? $_GET['tab'] : 'resumen';
$uid = preg_match('/^[0-9a-f-]{36}$/', $_GET['u'] ?? '') ? $_GET['u'] : null;

// Para regresar a donde estaba después de cada acción.
function aqui(array $extra = []): string
{
    $q = array_filter(array_merge(['tab' => $_GET['tab'] ?? null, 'u' => $_GET['u'] ?? null, 'filtro' => $_GET['filtro'] ?? null,
        'orden' => $_GET['orden'] ?? null, 'q' => $_GET['q'] ?? null, 't' => $_GET['t'] ?? null, 'b' => $_GET['b'] ?? null], $extra),
        fn($v) => $v !== null && $v !== '');
    return 'admin.php' . ($q ? '?' . http_build_query($q) : '');
}

$consulta = null;
$errorConsulta = null;
$sql = '';
if (es_post()) {
    $motivo = campo('motivo');
    switch (campo('accion')) {
        case 'reporte':   // estado: 'resuelto' o 'descartado'
            intentar(fn() => sb_rpc('resolver_reporte', ['p_reporte_id' => (int) campo('reporte'), 'p_estado' => campo('estado')]), 'Reporte cerrado.');
            break;
        case 'evento':    // estado: 'aprobado' o 'rechazado'
            intentar(fn() => sb_rpc('moderar_evento', ['p_evento' => (int) campo('evento'), 'p_estado' => campo('estado')]),
                campo('estado') === 'aprobado' ? 'Evento aprobado: ya aparece en el planeta.' : 'Evento rechazado.');
            break;
        case 'suspender':
            intentar(fn() => sb_rpc('suspender_tienda', ['p_tienda_id' => (int) campo('tienda'), 'p_suspendida' => campo('suspendida') === '1']), 'Puesto actualizado.');
            break;
        case 'editar':
            $cambios = [];
            foreach (['nombre_visible', 'username', 'epitafio', 'bio', 'rol'] as $c) if (isset($_POST[$c])) $cambios[$c] = campo($c);
            $cambios['bio'] = (string) ($_POST['bio'] ?? '');
            if (isset($_POST['obolos']) && $_POST['obolos'] !== '') $cambios['obolos'] = (int) $_POST['obolos'];
            $cambios['color_acento'] = es_color(campo('color')) ? campo('color') : '';
            foreach (['quitar_avatar', 'quitar_banner', 'quitar_codigo'] as $c) if (!empty($_POST[$c])) $cambios[$c] = true;
            // solo lo que cambió de verdad
            $antes = json_decode((string) ($_POST['antes'] ?? '{}'), true) ?: [];
            foreach ($cambios as $k => $v) if (array_key_exists($k, $antes) && (string) $antes[$k] === (string) $v) unset($cambios[$k]);
            if (($antes['color_acento'] ?? '') === '' && ($cambios['color_acento'] ?? '') === '#7fd6d0') unset($cambios['color_acento']);
            if (!$cambios) { aviso('No cambiaste nada.', 'info'); break; }
            intentar(fn() => sb_rpc('admin_editar_usuario', ['p_id' => campo('usuario'), 'p_cambios' => $cambios, 'p_motivo' => $motivo]), 'Datos del usuario guardados.');
            break;
        case 'sancion':
            $dias = $_POST['dias'] ?? '';
            intentar(fn() => sb_rpc('admin_sancionar', ['p_id' => campo('usuario'), 'p_tipo' => campo('tipo'), 'p_motivo' => $motivo, 'p_dias' => $dias === '' ? null : (int) $dias]),
                ['aviso' => 'Aviso enviado.', 'silencio' => 'Usuario silenciado.', 'quitar_silencio' => 'Silencio quitado.', 'ban' => 'Usuario baneado: ya no puede entrar.', 'desban' => 'Baneo quitado.'][campo('tipo')] ?? 'Listo.');
            break;
        case 'borrar-contenido':
            intentar(fn() => sb_rpc('admin_borrar_contenido', ['p_tipo' => campo('tipo'), 'p_id' => campo('id'), 'p_motivo' => $motivo]), 'Contenido borrado.');
            break;
        case 'borrar-usuario':
            $ok = intentar(fn() => sb_rpc('admin_borrar_usuario', ['p_id' => campo('usuario'), 'p_motivo' => $motivo]), 'Cuenta borrada con todo su contenido.');
            if ($ok) redirigir('admin.php?tab=usuarios');
            break;
        case 'consulta':
            $sql = (string) ($_POST['sql'] ?? '');
            try { $consulta = sb_rpc('admin_consulta', ['p_sql' => $sql]); }
            catch (ErrorSupabase $e) { $errorConsulta = $e->getMessage(); }
            $tab = 'base';
            break;
    }
    if (campo('accion') !== 'consulta') redirigir(aqui());
}

// ── Datos de la pestaña ──
$resumen = null;
try { $resumen = sb_rpc('admin_resumen'); } catch (ErrorSupabase) {}
$sinSql16 = $resumen === null;

if ($tab === 'resumen') {
    try { $ingresos = sb_rpc('ingresos'); } catch (ErrorSupabase) { $ingresos = null; }
    try { $estadisticas = sb_rpc('admin_estadisticas', ['p_dias' => 14]); } catch (ErrorSupabase) { $estadisticas = null; }   // falta 18
}
if ($tab === 'usuarios' && !$sinSql16) {
    $usuarios = sb_rpc('admin_usuarios', ['p_buscar' => (string) ($_GET['q'] ?? ''), 'p_filtro' => (string) ($_GET['filtro'] ?? 'todos'), 'p_orden' => (string) ($_GET['orden'] ?? 'reportes')]) ?: [];
    $ficha = null;
    if ($uid) { try { $ficha = sb_rpc('admin_usuario', ['p_id' => $uid]); } catch (ErrorSupabase $e) { aviso($e->getMessage(), 'error'); } }
}
if ($tab === 'reportes') {
    $reportes = sb_leer('reportes', [
        'select' => 'id,tipo,objetivo_id,motivo,creado_en,quien:usuarios!reportes_reportante_id_fkey(username,perfiles(nombre_visible))',
        'estado' => 'eq.pendiente', 'order' => 'creado_en.asc', 'limit' => 100,
    ]);
}
if ($tab === 'eventos') {
    $propuestos = sb_leer('eventos', [
        'select' => 'id,banda,titulo,fecha,hora,lugar,ciudad,pais,enlace,descripcion,creado_en,quien:usuarios!eventos_propuesto_por_fkey(username,perfiles(nombre_visible))',
        'estado' => 'eq.propuesto', 'order' => 'fecha.asc', 'limit' => 100,
    ]);
}
if ($tab === 'puestos') {
    $tiendas = sb_leer('tiendas', ['select' => 'id,slug,nombre,activa,suspendida,dueno:usuarios!tiendas_dueno_id_fkey(id,username)', 'order' => 'creado_en.desc', 'limit' => 100]);
}
if ($tab === 'base' && !$sinSql16) {
    $tablas = sb_rpc('admin_tablas') ?: [];
    $tablaVer = null;
    if (!empty($_GET['t'])) {
        try { $tablaVer = sb_rpc('admin_tabla', ['p_tabla' => (string) $_GET['t'], 'p_buscar' => (string) ($_GET['b'] ?? ''), 'p_pagina' => max(1, (int) ($_GET['p'] ?? 1))]); }
        catch (ErrorSupabase $e) { aviso($e->getMessage(), 'error'); }
    }
}
if ($tab === 'bitacora' && !$sinSql16) $bitacora = sb_rpc('admin_bitacora', ['p_limite' => 150]) ?: [];

// Dónde ver lo que se reportó.
function enlace_reportado(string $tipo, string $id): ?string
{
    return match ($tipo) {
        'tumba' => 'tumba.php?id=' . (int) $id,
        'hilo' => 'hilo.php?id=' . (int) $id,
        'producto' => 'producto.php?id=' . (int) $id,
        'vela' => 'capilla.php',
        'evento' => 'evento.php?id=' . (int) $id,
        'anuncio' => 'anuncio.php?id=' . (int) $id,
        'publicacion' => 'aquelarre.php#pub-' . (int) $id,
        'usuario' => 'cripta.php?u=' . rawurlencode($id),
        default => null,
    };
}

// Gráfica de barras de una sola serie (un valor por día), en SVG. Pasar el puntero sobre
// una barra muestra el día y el número.
function grafica_dias(string $titulo, array $dias, string $campo): string
{
    $valores = array_map(fn($d) => (int) $d[$campo], $dias);
    $max = max(1, ...$valores);
    $total = array_sum($valores);
    $n = count($valores);
    $ancho = 320; $alto = 120; $base = 100; $paso = $ancho / max(1, $n); $barra = max(4, $paso - 6);
    $svg = '<svg viewBox="0 0 ' . $ancho . ' ' . $alto . '" class="grafica" role="img" aria-label="' . e($titulo . ': ' . $total . ' en ' . $n . ' días') . '">';
    foreach ([0.5, 1] as $f) $svg .= '<line x1="0" x2="' . $ancho . '" y1="' . ($base - 86 * $f) . '" y2="' . ($base - 86 * $f) . '" class="grafica-guia"/>';
    foreach ($valores as $i => $v) {
        $h = $v ? max(3, 86 * $v / $max) : 0;
        $x = $i * $paso + ($paso - $barra) / 2;
        $dia = date('d/m', strtotime($dias[$i]['dia']));
        $svg .= '<g class="grafica-punto"><title>' . e($dia . ': ' . $v) . '</title><rect x="' . round($x, 1) . '" y="0" width="' . round($paso, 1) . '" height="' . $base . '" fill="transparent"/>';
        if ($h) $svg .= '<path class="grafica-barra" d="M' . round($x, 1) . ',' . $base . 'V' . round($base - $h + 3, 1) . 'q0,-3 3,-3h' . round($barra - 6, 1) . 'q3,0 3,3V' . $base . 'Z"/>';
        $svg .= '</g>';
    }
    $svg .= '<line x1="0" x2="' . $ancho . '" y1="' . $base . '" y2="' . $base . '" class="grafica-eje"/>';
    $svg .= '<text x="0" y="116" class="grafica-texto">' . e(date('d/m', strtotime($dias[0]['dia']))) . '</text>';
    $svg .= '<text x="' . $ancho . '" y="116" text-anchor="end" class="grafica-texto">hoy</text>';
    $svg .= '<text x="' . $ancho . '" y="' . ($base - 89) . '" text-anchor="end" class="grafica-texto">máx. ' . $max . '</text>';
    return '<figure class="grafica-caja"><figcaption><strong>' . e($titulo) . '</strong><span>' . $total . ' en ' . $n . ' días</span></figcaption>' . $svg . '</figure>';
}

// Barras horizontales: cuánto hay de cada cosa.
function grafica_totales(array $totales): string
{
    arsort($totales);
    $max = max(1, ...array_values($totales));
    $h = '<div class="totales">';
    foreach ($totales as $nombre => $n) {
        $h .= '<div class="total-fila" title="' . e($nombre . ': ' . $n) . '"><span>' . e($nombre) . '</span><span class="total-barra"><span style="width:' . round(100 * $n / $max, 1) . '%"></span></span><strong>' . (int) $n . '</strong></div>';
    }
    return $h . '</div>';
}

function celda($v): string
{
    if ($v === null) return '<span class="tenue">null</span>';
    if (is_bool($v)) return $v ? 'true' : 'false';
    if (is_array($v)) $v = json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $v = (string) $v;
    return '<span title="' . e(mb_strimwidth($v, 0, 600, '…')) . '">' . e(mb_strimwidth($v, 0, 80, '…')) . '</span>';
}

function tabla_resultados(array $filas): string
{
    if (!$filas) return estado('vacio', 'Sin filas.');
    $cols = array_keys($filas[0]);
    $h = '<div class="db-tabla"><table><thead><tr>';
    foreach ($cols as $c) $h .= '<th scope="col">' . e($c) . '</th>';
    $h .= '</tr></thead><tbody>';
    foreach ($filas as $f) {
        $h .= '<tr>';
        foreach ($cols as $c) $h .= '<td>' . celda($f[$c] ?? null) . '</td>';
        $h .= '</tr>';
    }
    return $h . '</tbody></table></div>';
}

function chip_estado(array $u): string
{
    $h = '';
    if (!empty($u['en_linea'])) $h .= '<span class="chip chip-linea"><span class="sesion-luz" aria-hidden="true"></span>En línea</span>';
    elseif (!empty($u['visto_en'])) $h .= '<span class="chip">Visto ' . e(fecha_relativa($u['visto_en'])) . '</span>';
    else $h .= '<span class="chip">Sin actividad</span>';
    if (!empty($u['baneado_hasta']) && (str_starts_with($u['baneado_hasta'], 'infinity') || strtotime($u['baneado_hasta']) > time())) $h .= '<span class="chip chip-mal">Baneado</span>';
    if (!empty($u['silenciado_hasta']) && strtotime($u['silenciado_hasta']) > time()) $h .= '<span class="chip chip-medio">Silenciado</span>';
    if (($u['rol'] ?? '') === 'admin') $h .= '<span class="chip chip-admin">Admin</span>';
    return $h;
}

cabecera('Administración', 'admin', ['portada', 'zonas', 'relicario', 'admin']);
zona_cabeza('番人', 'Administración', 'Usuarios, reportes, eventos, puestos y la base de datos.');
?>
<nav class="admin-pestanas" aria-label="Secciones del panel">
<?php foreach (PESTANAS as $id => $nombre): $n = ['reportes' => $resumen['reportes'] ?? 0, 'eventos' => $resumen['eventos'] ?? 0][$id] ?? 0; ?>
<a href="admin.php?tab=<?= $id ?>"<?= $id === $tab ? ' aria-current="page"' : '' ?>><?= $nombre ?><?php if ($n): ?> <span class="insignia-num"><?= (int) $n ?></span><?php endif ?></a>
<?php endforeach ?>
</nav>

<?php if ($sinSql16): ?>
<p class="aviso-fijo">Falta correr <code>supabase/16_admin.sql</code> en Supabase para ver usuarios, base de datos y bitácora.</p>
<?php endif ?>

<?php if ($tab === 'resumen'): ?>
<?php if ($resumen): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">La ciudad ahora</h2>
<div class="marco-cuerpo">
<div class="ingresos admin-numeros">
<a href="admin.php?tab=usuarios"><strong><?= (int) $resumen['usuarios'] ?></strong>usuarios</a>
<a href="admin.php?tab=usuarios&amp;filtro=en_linea"><strong><?= (int) $resumen['en_linea'] ?></strong>en línea ahora</a>
<a href="admin.php?tab=usuarios&amp;orden=recientes"><strong><?= (int) $resumen['nuevos'] ?></strong>nuevos esta semana</a>
<a href="admin.php?tab=reportes"><strong><?= (int) $resumen['reportes'] ?></strong>reportes pendientes</a>
<a href="admin.php?tab=usuarios&amp;filtro=sancionados"><strong><?= (int) $resumen['baneados'] + (int) $resumen['silenciados'] ?></strong>con sanción vigente</a>
<a href="admin.php?tab=eventos"><strong><?= (int) $resumen['eventos'] ?></strong>eventos por revisar</a>
<div><strong><?= (int) $resumen['publicaciones_hoy'] ?></strong>publicaciones hoy</div>
<div><strong><?= (int) $resumen['mensajes_hoy'] ?></strong>mensajes hoy</div>
</div>
</div>
</section>
<?php endif ?>
<?php if (!empty($estadisticas['dias'])): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Actividad de las últimas dos semanas</h2>
<div class="marco-cuerpo">
<div class="graficas">
<?= grafica_dias('Usuarios nuevos', $estadisticas['dias'], 'usuarios') ?>
<?= grafica_dias('Publicaciones', $estadisticas['dias'], 'publicaciones') ?>
<?= grafica_dias('Mensajes', $estadisticas['dias'], 'mensajes') ?>
<?= grafica_dias('Reportes', $estadisticas['dias'], 'reportes') ?>
</div>
<h3 class="mp-sub">Contenido en la ciudad</h3>
<?= grafica_totales($estadisticas['zonas']) ?>
<p class="tenue">Pasa el puntero sobre una barra para ver el número de ese día. Los datos completos están en la pestaña Base de datos.</p>
</div>
</section>
<?php endif ?>
<?php if (!empty($ingresos)): ?>
<section class="marco">
<h2 class="marco-titulo">Lo que ha ganado NecroSpace</h2>
<div class="marco-cuerpo">
<div class="ingresos">
<div><strong><?= precio($ingresos['total']) ?></strong>en total</div>
<div><strong><?= precio($ingresos['suscripciones']) ?></strong>por suscripciones de vendedor</div>
<div><strong><?= precio($ingresos['obolos']) ?></strong>por paquetes de óbolos</div>
<div><strong><?= (int) $ingresos['vendedores'] ?></strong>vendedores con suscripción vigente</div>
</div>
<p class="tenue">Pagos aprobados: <?= (int) $ingresos['pagos'] ?>. Los pagos están en modo de prueba. Además, cada venta en un puesto deja una comisión a NecroSpace.</p>
</div>
</section>
<?php endif ?>
<?php endif ?>

<?php if ($tab === 'usuarios' && !$sinSql16): ?>
<?php if (!empty($ficha)): $u = $ficha['usuario']; $p = $ficha['perfil']; $per = ['username' => $u['username'], 'nombre_visible' => $p['nombre_visible'], 'avatar_path' => $p['avatar_path']]; ?>
<section class="marco mini-perfil" data-sombra id="mini-perfil">
<h2 class="marco-titulo">Mini perfil</h2>
<div class="marco-cuerpo">
<div class="mp-cabeza">
<?= retrato($per, 'retrato-chico') ?>
<div>
<p class="mp-nombre"><?= e($p['nombre_visible']) ?> <span class="tenue">@<?= e($u['username']) ?></span></p>
<p><?= chip_estado($u + ['en_linea' => $u['en_linea'] ?? false]) ?></p>
</div>
<p class="mp-acciones"><a class="boton boton-chico boton-fantasma" href="cripta.php?u=<?= rawurlencode($u['username']) ?>">Ver perfil</a> <a class="boton boton-chico boton-fantasma" href="mensajes.php?con=nuevo&amp;u=<?= rawurlencode($u['username']) ?>">Escribirle</a> <a class="boton boton-chico boton-fantasma" href="<?= e(aqui(['u' => ''])) ?>">Cerrar</a></p>
</div>
<dl class="cuenta-datos mp-datos">
<dt>Correo</dt><dd><?= e($ficha['correo'] ?? 'sin dato') ?></dd>
<dt>Cuenta creada</dt><dd><?= e(date('d/m/Y H:i', strtotime($u['creado_en']))) ?></dd>
<dt>Último inicio de sesión</dt><dd><?= $ficha['ultimo_acceso'] ? e(date('d/m/Y H:i', strtotime($ficha['ultimo_acceso']))) : 'sin dato' ?></dd>
<dt>Última actividad</dt><dd><?= $u['visto_en'] ? e(fecha_relativa($u['visto_en'])) : 'nunca' ?></dd>
<dt>Puesto</dt><dd><?= $ficha['tienda'] ? '<a href="tienda.php?t=' . rawurlencode($ficha['tienda']['slug']) . '">' . e($ficha['tienda']['nombre']) . '</a>' . ($ficha['tienda']['suspendida'] ? ' (suspendido)' : '') : 'no tiene' ?></dd>
<dt>Actividad</dt><dd><?php $c = $ficha['conteos']; ?><?= (int) $c['publicaciones'] ?> publicaciones · <?= (int) $c['mensajes'] ?> mensajes · <?= (int) $c['canciones'] ?> canciones · <?= (int) $c['hilos'] + (int) $c['paginas'] ?> en el foro · <?= (int) $c['anuncios'] ?> anuncios · <?= (int) $c['grabaciones'] ?> grabaciones · <?= (int) $c['susurros'] ?> susurros · <?= (int) $c['seguidores'] ?> seguidores</dd>
</dl>

<div class="mp-columnas">
<form method="post" action="<?= e(aqui()) ?>" class="formulario mp-caja">
<h3>Editar sus datos</h3>
<?= campo_sello() ?><input type="hidden" name="accion" value="editar"><input type="hidden" name="usuario" value="<?= e($u['id']) ?>">
<input type="hidden" name="antes" value="<?= e(json_encode(['nombre_visible' => $p['nombre_visible'], 'username' => $u['username'], 'epitafio' => $p['epitafio'], 'bio' => $p['bio'], 'rol' => $u['rol'], 'obolos' => $u['obolos'], 'color_acento' => (string) $p['color_acento']], JSON_UNESCAPED_UNICODE)) ?>">
<div class="fila">
<div class="campo"><label for="mp-nombre">Nombre visible</label><input id="mp-nombre" name="nombre_visible" maxlength="40" value="<?= e($p['nombre_visible']) ?>"></div>
<div class="campo"><label for="mp-user">Usuario</label><input id="mp-user" name="username" maxlength="20" pattern="[a-z0-9_]{3,20}" value="<?= e($u['username']) ?>"></div>
</div>
<div class="campo"><label for="mp-epi">Epitafio</label><input id="mp-epi" name="epitafio" maxlength="160" value="<?= e($p['epitafio']) ?>"></div>
<div class="campo"><label for="mp-bio">Bio</label><textarea id="mp-bio" name="bio" rows="3" maxlength="2000"><?= e($p['bio']) ?></textarea></div>
<div class="fila">
<div class="campo"><label for="mp-rol">Rol</label><select id="mp-rol" name="rol"><option value="usuario"<?= $u['rol'] === 'usuario' ? ' selected' : '' ?>>Usuario</option><option value="admin"<?= $u['rol'] === 'admin' ? ' selected' : '' ?>>Admin</option></select></div>
<div class="campo"><label for="mp-obolos">Óbolos</label><input id="mp-obolos" name="obolos" type="number" min="0" max="1000000" value="<?= (int) $u['obolos'] ?>"></div>
<div class="campo"><label for="mp-color">Color</label><input id="mp-color" name="color" type="color" value="<?= e($p['color_acento'] ?: '#7fd6d0') ?>"></div>
</div>
<fieldset class="mp-quitar"><legend>Quitar</legend>
<label><input type="checkbox" name="quitar_avatar" value="1"> Foto de perfil</label>
<label><input type="checkbox" name="quitar_banner" value="1"> Portada</label>
<label><input type="checkbox" name="quitar_codigo" value="1"> Su HTML/CSS propio</label>
</fieldset>
<div class="campo"><label for="mp-mot1">Motivo (queda en la bitácora)</label><input id="mp-mot1" name="motivo" maxlength="500"></div>
<div><button type="submit" class="boton boton-chico">Guardar cambios</button></div>
</form>

<div class="mp-caja">
<form method="post" action="<?= e(aqui()) ?>" class="formulario">
<h3>Sanción</h3>
<?= campo_sello() ?><input type="hidden" name="accion" value="sancion"><input type="hidden" name="usuario" value="<?= e($u['id']) ?>">
<div class="fila">
<div class="campo"><label for="mp-tipo">Qué hacer</label><select id="mp-tipo" name="tipo">
<option value="aviso">Darle un aviso</option>
<option value="silencio">Silenciar (no publica)</option>
<option value="ban">Banear (no entra)</option>
<option value="quitar_silencio">Quitar silencio</option>
<option value="desban">Quitar baneo</option>
</select></div>
<div class="campo"><label for="mp-dias">Días</label><input id="mp-dias" name="dias" type="number" min="0" max="3650" placeholder="vacío = siempre"></div>
</div>
<div class="campo"><label for="mp-mot2">Motivo (lo verá la persona)</label><input id="mp-mot2" name="motivo" maxlength="500"></div>
<div><button type="submit" class="boton boton-chico">Aplicar</button></div>
<p class="tenue">Silencio y baneo duran los días que pongas. Un baneo sin días es para siempre.</p>
</form>
<form method="post" action="<?= e(aqui()) ?>" class="formulario mp-peligro" data-confirmar="¿Borrar la cuenta de @<?= e($u['username']) ?> con TODO su contenido? No se puede deshacer.">
<h3>Borrar cuenta</h3>
<?= campo_sello() ?><input type="hidden" name="accion" value="borrar-usuario"><input type="hidden" name="usuario" value="<?= e($u['id']) ?>">
<div class="campo"><label for="mp-mot3">Motivo</label><input id="mp-mot3" name="motivo" maxlength="500" required minlength="3"></div>
<div><button type="submit" class="boton boton-chico boton-peligro">Borrar cuenta</button></div>
</form>
</div>
</div>

<h3 class="mp-sub">Reportes que ha recibido (<?= count($ficha['reportes']) ?>)</h3>
<?php if (!$ficha['reportes']): ?><p class="tenue">Ninguno.</p><?php endif ?>
<ul class="mp-lista">
<?php foreach ($ficha['reportes'] as $r): $ver = enlace_reportado($r['tipo'], (string) $r['objetivo_id']); ?>
<li><span class="chip<?= $r['estado'] === 'pendiente' ? ' chip-mal' : '' ?>"><?= e($r['estado']) ?></span> <?= e(ucfirst($r['tipo'])) ?> #<?= e($r['objetivo_id']) ?><?php if ($ver): ?> · <a href="<?= e($ver) ?>">ver</a><?php endif ?> · «<?= e($r['motivo']) ?>» <span class="tenue">por @<?= e($r['quien'] ?? '?') ?>, <?= e(fecha_relativa($r['creado_en'])) ?></span></li>
<?php endforeach ?>
</ul>

<h3 class="mp-sub">Lo último que publicó</h3>
<?php if (!$ficha['contenido']): ?><p class="tenue">Nada todavía.</p><?php endif ?>
<ul class="mp-lista">
<?php foreach ($ficha['contenido'] as $c): ?>
<li><span class="chip"><?= e($c['tipo']) ?></span> <?= e(mb_strimwidth((string) $c['texto'], 0, 120, '…')) ?> <span class="tenue"><?= e(fecha_relativa($c['creado_en'])) ?></span>
<form method="post" action="<?= e(aqui()) ?>" class="en-linea" data-confirmar="¿Borrar esto?"><?= campo_sello() ?><input type="hidden" name="accion" value="borrar-contenido"><input type="hidden" name="tipo" value="<?= e($c['tipo']) ?>"><input type="hidden" name="id" value="<?= e($c['id']) ?>"><input type="hidden" name="motivo" value="Borrado desde el mini perfil"><button type="submit" class="enlace">Borrar</button></form></li>
<?php endforeach ?>
</ul>

<h3 class="mp-sub">Historial de moderación</h3>
<?php if (!$ficha['bitacora']): ?><p class="tenue">Limpio.</p><?php endif ?>
<ul class="mp-lista">
<?php foreach ($ficha['bitacora'] as $b): ?>
<li><span class="chip"><?= e($b['accion']) ?></span> <?= e($b['motivo']) ?> <span class="tenue">por @<?= e($b['admin_user']) ?>, <?= e(fecha_relativa($b['creado_en'])) ?></span></li>
<?php endforeach ?>
</ul>
</div>
</section>
<?php endif ?>

<section class="marco" data-sombra>
<h2 class="marco-titulo">Usuarios (<?= count($usuarios) ?>)</h2>
<div class="marco-cuerpo">
<form method="get" action="admin.php" class="fila admin-filtros" data-recargar>
<input type="hidden" name="tab" value="usuarios">
<input type="search" name="q" value="<?= e($_GET['q'] ?? '') ?>" placeholder="Buscar por nombre o usuario" aria-label="Buscar usuario">
<select name="filtro" aria-label="Filtro" data-enviar>
<?php foreach (['todos' => 'Todos', 'en_linea' => 'En línea', 'reportados' => 'Con reportes', 'sancionados' => 'Sancionados', 'admins' => 'Admins'] as $k => $v): ?>
<option value="<?= $k ?>"<?= ($_GET['filtro'] ?? 'todos') === $k ? ' selected' : '' ?>><?= $v ?></option>
<?php endforeach ?>
</select>
<select name="orden" aria-label="Orden" data-enviar>
<?php foreach (['reportes' => 'Más reportados', 'actividad' => 'Actividad reciente', 'recientes' => 'Cuentas nuevas', 'nombre' => 'Nombre'] as $k => $v): ?>
<option value="<?= $k ?>"<?= ($_GET['orden'] ?? 'reportes') === $k ? ' selected' : '' ?>><?= $v ?></option>
<?php endforeach ?>
</select>
<button type="submit" class="boton boton-chico">Ver</button>
</form>
<?php if (!$usuarios): ?><?= estado('vacio', 'Nadie coincide con ese filtro.') ?><?php endif ?>
<div class="admin-usuarios">
<?php foreach ($usuarios as $u): ?>
<a class="admin-usuario<?= $uid === $u['id'] ? ' activo' : '' ?>" href="<?= e(aqui(['u' => $u['id']])) ?>#mini-perfil">
<?= retrato(['username' => $u['username'], 'nombre_visible' => $u['nombre_visible'], 'avatar_path' => $u['avatar_path']], 'retrato-chico') ?>
<span class="au-nombre"><strong><?= e($u['nombre_visible']) ?></strong><span class="tenue">@<?= e($u['username']) ?> · <?= (int) $u['obolos'] ?> óbolos</span><span class="au-chips"><?= chip_estado($u) ?></span></span>
<span class="au-reportes<?= $u['reportes'] ? ' hay' : '' ?>" title="Reportes recibidos (pendientes: <?= (int) $u['pendientes'] ?>)"><?= (int) $u['reportes'] ?><small>reportes</small></span>
</a>
<?php endforeach ?>
</div>
</div>
</section>
<?php endif ?>

<?php if ($tab === 'reportes'): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Reportes pendientes</h2>
<div class="marco-cuerpo">
<?php if (!$reportes): ?><?= estado('vacio', 'No hay reportes pendientes. La ciudad duerme tranquila.') ?><?php endif ?>
<?php foreach ($reportes as $r): $quien = persona($r['quien']); $ver = enlace_reportado($r['tipo'], $r['objetivo_id']); ?>
<article class="pedido">
<p class="firma-cabeza"><span><?= e(ucfirst($r['tipo'])) ?> #<?= e($r['objetivo_id']) ?><?php if ($ver): ?> · <a href="<?= e($ver) ?>">ver</a><?php endif ?></span><span class="tenue">por <?= e($quien['nombre_visible'] ?? $quien['username']) ?> · <?= fecha_relativa($r['creado_en']) ?></span></p>
<p><?= e($r['motivo']) ?></p>
<div class="fila">
<form method="post" action="<?= e(aqui()) ?>"><?= campo_sello() ?><input type="hidden" name="accion" value="reporte"><input type="hidden" name="reporte" value="<?= (int) $r['id'] ?>"><input type="hidden" name="estado" value="resuelto"><button type="submit" class="boton boton-chico">Ya lo atendí</button></form>
<form method="post" action="<?= e(aqui()) ?>"><?= campo_sello() ?><input type="hidden" name="accion" value="reporte"><input type="hidden" name="reporte" value="<?= (int) $r['id'] ?>"><input type="hidden" name="estado" value="descartado"><button type="submit" class="boton boton-chico boton-fantasma">Descartar</button></form>
<?php if (!in_array($r['tipo'], ['usuario', 'tienda'], true)): ?>
<form method="post" action="<?= e(aqui()) ?>" data-confirmar="¿Borrar lo reportado?"><?= campo_sello() ?><input type="hidden" name="accion" value="borrar-contenido"><input type="hidden" name="tipo" value="<?= e($r['tipo']) ?>"><input type="hidden" name="id" value="<?= e($r['objetivo_id']) ?>"><input type="hidden" name="motivo" value="<?= e('Reporte: ' . $r['motivo']) ?>"><button type="submit" class="boton boton-chico boton-peligro">Borrar contenido</button></form>
<?php endif ?>
</div>
</article>
<?php endforeach ?>
</div>
</section>
<?php endif ?>

<?php if ($tab === 'eventos'): ?>
<section class="marco" data-sombra id="eventos">
<h2 class="marco-titulo">Eventos por revisar</h2>
<div class="marco-cuerpo">
<?php if (!$propuestos): ?><?= estado('vacio', 'No hay eventos propuestos.') ?><?php endif ?>
<?php foreach ($propuestos as $ev): $quien = persona($ev['quien']); ?>
<article class="pedido">
<p class="firma-cabeza"><span><strong><?= e($ev['banda']) ?></strong><?= $ev['titulo'] !== '' ? ' · ' . e($ev['titulo']) : '' ?></span><span class="tenue">propuso <?= e($quien['nombre_visible'] ?? $quien['username']) ?> · <?= fecha_relativa($ev['creado_en']) ?></span></p>
<p><?= e($ev['fecha']) ?><?= $ev['hora'] ? ' ' . e(substr($ev['hora'], 0, 5)) : '' ?> · <?= e($ev['lugar']) ?>, <?= e($ev['ciudad']) ?> (<?= e($ev['pais']) ?>)</p>
<?php if ($ev['enlace']): ?><p><a href="<?= e($ev['enlace']) ?>" target="_blank" rel="noopener nofollow">Revisar el enlace oficial ↗</a></p><?php else: ?><p class="tenue">Sin enlace: búscalo antes de aprobar.</p><?php endif ?>
<?php if ($ev['descripcion'] !== ''): ?><p class="tenue"><?= e($ev['descripcion']) ?></p><?php endif ?>
<div class="fila">
<form method="post" action="<?= e(aqui()) ?>"><?= campo_sello() ?><input type="hidden" name="accion" value="evento"><input type="hidden" name="evento" value="<?= (int) $ev['id'] ?>"><input type="hidden" name="estado" value="aprobado"><button type="submit" class="boton boton-chico">Aprobar</button></form>
<form method="post" action="<?= e(aqui()) ?>"><?= campo_sello() ?><input type="hidden" name="accion" value="evento"><input type="hidden" name="evento" value="<?= (int) $ev['id'] ?>"><input type="hidden" name="estado" value="rechazado"><button type="submit" class="boton boton-chico boton-fantasma">Rechazar</button></form>
</div>
</article>
<?php endforeach ?>
</div>
</section>
<?php endif ?>

<?php if ($tab === 'puestos'): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Puestos</h2>
<div class="marco-cuerpo">
<?php if (!$tiendas): ?><?= estado('vacio', 'Todavía no hay puestos.') ?><?php endif ?>
<?php foreach ($tiendas as $t): ?>
<form method="post" action="<?= e(aqui()) ?>" class="top-fila"><?= campo_sello() ?><input type="hidden" name="accion" value="suspender"><input type="hidden" name="tienda" value="<?= (int) $t['id'] ?>"><input type="hidden" name="suspendida" value="<?= $t['suspendida'] ? '0' : '1' ?>">
<a href="tienda.php?t=<?= rawurlencode($t['slug']) ?>"><?= e($t['nombre']) ?></a>
<?php if (!empty($t['dueno'])): ?><a class="tenue" href="admin.php?tab=usuarios&amp;u=<?= e($t['dueno']['id']) ?>#mini-perfil">@<?= e($t['dueno']['username']) ?></a><?php endif ?>
<span class="tenue"><?= $t['suspendida'] ? 'Suspendido' : ($t['activa'] ? 'Abierto' : 'Cerrado por su dueño') ?></span>
<button type="submit" class="boton boton-chico boton-fantasma"><?= $t['suspendida'] ? 'Quitar suspensión' : 'Suspender' ?></button></form>
<?php endforeach ?>
</div>
</section>
<?php endif ?>

<?php if ($tab === 'base' && !$sinSql16): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Base de datos</h2>
<div class="marco-cuerpo">
<p class="tenue">PostgreSQL en Supabase. Toca una tabla para ver sus filas. Todo lo de aquí es de solo lectura: los cambios se hacen desde el mini perfil o cada pestaña, y quedan en la bitácora.</p>
<div class="db-lista">
<?php foreach ($tablas as $t): ?>
<a href="admin.php?tab=base&amp;t=<?= e($t['tabla']) ?>"<?= ($_GET['t'] ?? '') === $t['tabla'] ? ' aria-current="page"' : '' ?>><span><?= e($t['tabla']) ?></span><strong><?= (int) $t['filas'] ?></strong></a>
<?php endforeach ?>
</div>
</div>
</section>
<?php if (!empty($tablaVer)): $pag = max(1, (int) ($_GET['p'] ?? 1)); $paginas = max(1, (int) ceil($tablaVer['total'] / 25)); ?>
<section class="marco" data-sombra id="tabla">
<h2 class="marco-titulo">Tabla <?= e($tablaVer['tabla']) ?> · <?= (int) $tablaVer['total'] ?> filas</h2>
<div class="marco-cuerpo">
<form method="get" action="admin.php#tabla" class="fila admin-filtros" data-recargar>
<input type="hidden" name="tab" value="base"><input type="hidden" name="t" value="<?= e($tablaVer['tabla']) ?>">
<input type="search" name="b" value="<?= e($_GET['b'] ?? '') ?>" placeholder="Buscar en cualquier columna" aria-label="Buscar en la tabla">
<button type="submit" class="boton boton-chico">Buscar</button>
</form>
<?= tabla_resultados($tablaVer['filas']) ?>
<p class="db-paginas">Página <?= $pag ?> de <?= $paginas ?>
<?php if ($pag > 1): ?> · <a href="admin.php?tab=base&amp;t=<?= e(rawurlencode($tablaVer['tabla'])) ?>&amp;b=<?= e(rawurlencode($_GET['b'] ?? '')) ?>&amp;p=<?= $pag - 1 ?>#tabla">anterior</a><?php endif ?>
<?php if ($pag < $paginas): ?> · <a href="admin.php?tab=base&amp;t=<?= e(rawurlencode($tablaVer['tabla'])) ?>&amp;b=<?= e(rawurlencode($_GET['b'] ?? '')) ?>&amp;p=<?= $pag + 1 ?>#tabla">siguiente</a><?php endif ?></p>
</div>
</section>
<?php endif ?>
<section class="marco" data-sombra id="consola">
<h2 class="marco-titulo">Consola SQL (solo lectura)</h2>
<div class="marco-cuerpo">
<form method="post" action="admin.php?tab=base#consola" class="formulario" data-recargar>
<?= campo_sello() ?><input type="hidden" name="accion" value="consulta">
<div class="campo"><label for="sql">Consulta (SELECT o WITH; máximo 200 filas y 3 segundos)</label>
<textarea id="sql" name="sql" rows="4" spellcheck="false" class="db-sql"><?= e($sql ?: "select u.username, p.nombre_visible, u.obolos, u.visto_en\nfrom usuarios u join perfiles p on p.usuario_id = u.id\norder by u.obolos desc") ?></textarea></div>
<div class="fila"><button type="submit" class="boton boton-chico">Ejecutar</button>
<span class="tenue">Ejemplos: <button type="button" class="enlace" data-sql="select banda, count(*) as fechas from eventos where estado = 'aprobado' group by banda order by 2 desc">conciertos por banda</button> · <button type="button" class="enlace" data-sql="select tipo, estado, count(*) from reportes group by 1, 2 order by 3 desc">reportes por tipo</button> · <button type="button" class="enlace" data-sql="select concepto, estado, count(*), sum(monto) from pagos group by 1, 2">pagos</button></span></div>
</form>
<?php if ($errorConsulta): ?><p class="aviso-fijo">Error: <?= e($errorConsulta) ?></p><?php endif ?>
<?php if (is_array($consulta)): ?><p class="tenue"><?= count($consulta) ?> filas</p><?= tabla_resultados($consulta) ?><?php endif ?>
</div>
</section>
<?php endif ?>

<?php if ($tab === 'bitacora' && !$sinSql16): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Bitácora de moderación</h2>
<div class="marco-cuerpo">
<?php if (!$bitacora): ?><?= estado('vacio', 'Todavía no hay acciones de moderación.') ?><?php endif ?>
<ul class="mp-lista">
<?php foreach ($bitacora as $b): ?>
<li><span class="chip"><?= e($b['accion']) ?></span> <strong>@<?= e($b['usuario'] ?: '—') ?></strong> <?= e($b['motivo']) ?><?= $b['detalle'] && $b['detalle'] !== [] ? ' <span class="tenue">' . e(json_encode($b['detalle'], JSON_UNESCAPED_UNICODE)) . '</span>' : '' ?> <span class="tenue">· por @<?= e($b['admin_user']) ?>, <?= e(fecha_relativa($b['creado_en'])) ?></span><?php if ($b['usuario_id'] && $b['accion'] !== 'borrar_cuenta'): ?> · <a href="admin.php?tab=usuarios&amp;u=<?= e($b['usuario_id']) ?>#mini-perfil">abrir</a><?php endif ?></li>
<?php endforeach ?>
</ul>
</div>
</section>
<?php endif ?>
<?php pie(['admin']);
