<?php
// Lo que comparten todas las páginas: cabecera con el friso, pie, y las piezas
// que se repiten (retratos, velas, estados, fechas).
require_once __DIR__ . '/sesion.php';

// El menú. La Tienda de temas se abre desde tus óbolos (arriba a la derecha).
const ZONAS = [
    'aquelarre' => ['Comunidad', 'aquelarre.php', '集会'],
    'criptas' => ['Perfiles', 'perfiles.php', '名鑑'],
    'eventos' => ['Conciertos', 'eventos.php', '公演'],
    'cementerio' => ['Música', 'cementerio.php', '音楽'],
    'grimorio' => ['Foro', 'grimorio.php', '掲示板'],
    'mercado' => ['Mercado', 'mercado.php', '市場'],
    'galeria' => ['Galería', 'galeria.php', '写真'],
];

// Marcos para el retrato del perfil (imágenes en assets/marcos/).
const MARCOS = [
    '' => 'Sin marco',
    'huesos' => 'Huesos',
    'calaveras' => 'Calaveras',
    'cruces' => 'Cruces',
    'espinas' => 'Espinas',
    'fotocopia' => 'Fotocopia',
    'papel' => 'Papel viejo',
    'tamagotchi' => 'Tamagotchi',
];
// Envuelve un retrato con su marco (si el marco no existe, va sin marco).
function con_marco(string $retrato, ?string $marco): string
{
    if (!$marco || !isset(MARCOS[$marco])) return $retrato;
    return '<span class="con-marco" data-marco="' . e($marco) . '">' . $retrato . '</span>';
}

// Descripción de cada zona para buscadores y redes. Una página puede cambiarla con describir().
const DESCRIPCIONES = [
    'portada' => 'NecroSpace: la red social de los fans del visual kei en Latinoamérica. Arma tu perfil, encuentra con quién ir al próximo live y cambia cheki con otros fans.',
    'aquelarre' => 'La Comunidad de NecroSpace: lo que publica la comunidad visual kei, canciones, lives y tratos entre fans.',
    'eventos' => 'Conciertos de visual kei y rock japonés en Latinoamérica sobre un planeta 3D: Plastic Tree, D\'espairsRay, Versailles y más. Marca a cuáles vas.',
    'cementerio' => 'Música: canciones de visual kei que la comunidad recomienda, con su reseña, muestra de audio y flores.',
    'grimorio' => 'El Foro: foro de la comunidad visual kei de NecroSpace.',
    'mercado' => 'Mercado de NecroSpace: bazar de fans para vender, cambiar o buscar cheki, CDs y merch, y puestos de ropa y arte.',
    'capilla' => 'Confesiones: confesiones anónimas que se apagan solas en 24 horas.',
    'galeria' => 'Galería de NecroSpace: outfits, cheki, fotos de lives y fanart de la comunidad visual kei.',
    'criptas' => 'Un perfil de NecroSpace: perfil al estilo MySpace con banda favorita, honmei, canción y muro.',
    'relicario' => 'la Tienda de temas: temas, insignias y stickers de la comunidad para tu perfil.',
];
function describir(string $texto): void
{
    $GLOBALS['descripcion'] = trim(preg_replace('/\s+/', ' ', $texto));
}

// Mensajes y notificaciones sin leer (se guardan 20 s para no preguntar en cada página).
function pendientes(): array
{
    if (!yo()) return ['mensajes' => 0, 'notificaciones' => 0];
    $cache = $_SESSION['pendientes'] ?? null;
    if ($cache && $cache['hasta'] > time()) return $cache['datos'];
    try {
        $datos = sb_rpc('mis_pendientes') ?: [];
    } catch (ErrorSupabase) {
        $datos = [];
    }
    $datos = ['mensajes' => (int) ($datos['mensajes'] ?? 0), 'notificaciones' => (int) ($datos['notificaciones'] ?? 0)];
    $_SESSION['pendientes'] = ['hasta' => time() + 20, 'datos' => $datos];
    return $datos;
}
function olvidar_pendientes(): void
{
    unset($_SESSION['pendientes']);
}

// Escapa un texto para ponerlo dentro del HTML. TODO lo que escribió una persona pasa por aquí.
function e($texto): string
{
    return htmlspecialchars((string) $texto, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function es_color($valor): bool
{
    return is_string($valor) && preg_match('/^#[0-9a-fA-F]{6}$/', $valor) === 1;
}

// ── Cabecera y pie ──────────────────────────────────────────────────────────
// $css: hojas de css/zonas/ que usa la página, por ejemplo ['portada'].
// Ruta con ?v=fecha del archivo: cuando subes una versión nueva, el navegador la baja sí o sí.
function ver(string $ruta): string
{
    $t = @filemtime(__DIR__ . '/../' . $ruta);
    return $ruta . ($t ? '?v=' . $t : '');
}

function cabecera(string $titulo, string $zona = '', array $css = []): void
{
    $yo = yo();
    $GLOBALS['zona_actual'] = $zona;
    $completo = $titulo === '' ? 'NecroSpace · 死者の都' : $titulo . ' · NecroSpace';
    ?>
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= e($completo) ?></title>
<?php
    // SEO: descripción por zona (o la que mande la página con describir()) y tarjeta para redes.
    $descripcion = $GLOBALS['descripcion'] ?? DESCRIPCIONES[$zona] ?? DESCRIPCIONES['portada'];
    $privada = in_array($zona, ['mensajes', 'notificaciones', 'cuenta'], true) || in_array(basename($_SERVER['SCRIPT_NAME'] ?? ''), ['admin.php', 'caja.php'], true);
    ?>
<meta name="description" content="<?= e(mb_strimwidth($descripcion, 0, 160, '…')) ?>">
<?php if ($privada): ?><meta name="robots" content="noindex"><?php endif ?>
<meta name="theme-color" content="#0A0C0D">
<meta property="og:site_name" content="NecroSpace">
<meta property="og:locale" content="es_MX">
<meta property="og:type" content="website">
<meta property="og:title" content="<?= e($completo) ?>">
<meta property="og:description" content="<?= e(mb_strimwidth($descripcion, 0, 200, '…')) ?>">
<meta property="og:image" content="<?= e((!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? 'localhost') . rtrim(dirname($_SERVER['SCRIPT_NAME'] ?? '/'), '/\\') . '/assets/og.jpg') ?>">
<meta name="twitter:card" content="summary_large_image">
<?php if (sb_configurado()): ?><meta name="sb-url" content="<?= e(rtrim(SUPABASE_URL, '/')) ?>"><meta name="sb-key" content="<?= e(SUPABASE_KEY) ?>"><?php endif ?>
<?php if ($yo): ?><meta name="sello" content="<?= e(sello()) ?>"><?php endif ?>
<?php if ($yo && defined('TURN_USUARIO') && defined('TURN_CLAVE')): ?><meta name="turn" content="<?= e(TURN_USUARIO . ':' . TURN_CLAVE) ?>"><?php endif ?>
<meta name="media-base" content="<?= e(url_publica('x') ? substr(url_publica('x'), 0, -1) : '') ?>">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;1,400&family=Grenze+Gotisch:wght@500;700;800&family=Jacquard+24&family=IM+Fell+English:ital@0;1&family=Shippori+Mincho+B1:wght@500;800&family=UnifrakturMaguntia&display=swap">
<link rel="stylesheet" href="<?= ver('css/base.css') ?>">
<link rel="stylesheet" href="<?= ver('css/componentes.css') ?>">
<link rel="stylesheet" href="<?= ver('css/luz.css') ?>">
<link rel="stylesheet" href="<?= ver('css/ambiente.css') ?>">
<link rel="stylesheet" href="<?= ver('css/mundo.css') ?>">
<link rel="stylesheet" href="<?= ver('css/adornos.css') ?>">
<link rel="stylesheet" href="<?= ver('css/zonas-estilo.css') ?>">
<link rel="stylesheet" href="<?= ver('css/xerox.css') ?>">
<?php foreach ($css as $hoja): ?>
<link rel="stylesheet" href="<?= e(ver('css/zonas/' . $hoja . '.css')) ?>">
<?php endforeach ?>
</head>
<body data-zona="<?= e($zona) ?>"<?= $yo ? ' data-sesion' : '' ?>>
<a class="saltar" href="#contenido">Saltar al contenido</a>
<header id="friso">
<a class="friso-logo" href="index.php"><span class="vela vela-mini" aria-hidden="true"><span class="llama" data-luz="0.6"></span><span class="cera"></span></span>NecroSpace</a>
<nav class="friso-zonas" aria-label="Zonas">
<?php foreach (ZONAS as $id => [$nombre, $href, $kanji]): ?>
<a href="<?= $href ?>"<?= $id === $zona ? ' aria-current="page"' : '' ?>><span class="friso-kanji" lang="ja" aria-hidden="true"><?= $kanji ?></span><?= $nombre ?></a>
<?php endforeach ?>
</nav>
<div class="friso-cuenta">
<?php if ($yo): ?>
<?php $pend = pendientes(); ?>
<a class="friso-icono" href="mensajes.php" title="Mensajes" aria-label="Mensajes<?= $pend['mensajes'] ? ', ' . $pend['mensajes'] . ' sin leer' : '' ?>"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v12H3z M3 6l9 7 9-7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg><?php if ($pend['mensajes']): ?><span class="insignia-num"><?= min(99, $pend['mensajes']) ?></span><?php endif ?></a>
<a class="friso-icono" href="notificaciones.php" title="Notificaciones" aria-label="Notificaciones<?= $pend['notificaciones'] ? ', ' . $pend['notificaciones'] . ' nuevas' : '' ?>"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v2 M6 17V11a6 6 0 0 1 12 0v6l2 2H4z M10 21h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg><?php if ($pend['notificaciones']): ?><span class="insignia-num"><?= min(99, $pend['notificaciones']) ?></span><?php endif ?></a>
<?php if (($yo['rol'] ?? '') === 'admin'): ?><a class="friso-icono" href="admin.php" title="Panel de administrador" aria-label="Panel de administrador"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z M9 12l2 2 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg></a><?php endif ?>
<a class="friso-obolos" href="relicario.php" title="Tus óbolos: gástalos en la Tienda de temas"><?= (int) $yo['obolos'] ?> óbolos</a>
<a class="friso-icono" href="cuenta.php" title="Mi cuenta: sesión y contraseña" aria-label="Mi cuenta: sesión y contraseña"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v10H6z M9 11V8a3 3 0 0 1 6 0v3 M12 15v2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg></a>
<a class="friso-yo" href="cripta.php?u=<?= rawurlencode($yo['username']) ?>" title="Sesión iniciada como @<?= e($yo['username']) ?>"><span class="sesion-luz" aria-hidden="true"></span><span class="friso-yo-nombre"><?= e($yo['nombre_visible']) ?></span><span class="visualmente-oculto"> (sesión iniciada)</span></a>
<form method="post" action="salir.php" class="en-linea"><?= campo_sello() ?><button type="submit" class="enlace">Salir</button></form>
<?php else: ?>
<a class="boton boton-chico" href="entrar.php#entrar">Entrar</a>
<?php endif ?>
</div>
</header>
<div id="avisos" aria-live="polite">
<?php foreach (avisos_pendientes() as [$texto, $tipo]): ?>
<p class="aviso aviso-<?= e($tipo) ?>"<?= $tipo === 'error' ? ' role="alert"' : '' ?>><?= e($texto) ?></p>
<?php endforeach ?>
</div>
<div class="riel" aria-hidden="true"><span class="riel-kanji" lang="ja"><?= ZONAS[$zona][2] ?? ['mensajes' => '手紙', 'notificaciones' => '知らせ', 'relicario' => '装飾', 'entrar' => '入口', 'biblioteca' => '書庫', 'susurros' => '囁き', 'salas' => '声', 'cuenta' => '鍵', 'admin' => '番人'][$zona] ?? '死者の都' ?></span><span class="riel-linea"></span><span class="riel-texto">NECROSPACE · 死者の都 · VISUAL KEI LATINOAMÉRICA</span></div>
<main id="contenido">
<?php
}

// $scripts: módulos de js/ propios de la página, por ejemplo ['portada'].
function pie(array $scripts = []): void
{
    $yo = yo();
    $zona = $GLOBALS['zona_actual'] ?? '';
    $cortas = [
        ['Comunidad', 'aquelarre.php', 'aquelarre'],
        ['Conciertos', 'eventos.php', 'eventos'],
        ['Mensajes', $yo ? 'mensajes.php' : 'entrar.php', 'mensajes'],
        ['Mercado', 'mercado.php', 'mercado'],
        ['Más', 'index.php#puertas', 'portada'],
    ];
    ?>
</main>
<footer id="pie">
<p class="pie-lema">Memento mori</p>
<p class="pie-enlaces"><a href="pago.php">Precios</a> · <a href="<?= $yo ? 'cuenta.php' : 'entrar.php#entrar' ?>"><?= $yo ? 'Mi cuenta' : 'Entrar o crear cuenta' ?></a> · <a href="privacidad.php">Aviso de privacidad</a> · <a href="terminos.php">Términos</a> · <a href="https://github.com/archtech-rff/necrospace" rel="noopener">Código en GitHub</a></p>
<p class="tenue">Proyecto de Portales Web de Edward Reyes y Yoel Moreno. Música de Deezer · mapa de Natural Earth.</p>
</footer>
<nav class="barra-movil" aria-label="Zonas principales">
<?php foreach ($cortas as [$nombre, $href, $id]): ?>
<a href="<?= e($href) ?>"<?= $id === $zona ? ' aria-current="page"' : '' ?>><?= $nombre ?></a>
<?php endforeach ?>
</nav>
<script type="speculationrules">{"prefetch": [{"where": {"and": [{"href_matches": "/*"}, {"not": {"selector_matches": "a[href^='entrar.php'], a[href^='salir.php'], a[href^='captcha.php'], a[href^='recuperar.php'], a[href^='restablecer.php'], a[href^='caja.php'], a[href^='pasarela.php'], a[href^='llamada.php'], a[href^='admin.php'], a[href*='sala='], a[href*='accion='], [data-suave], [download], [target]"}}]}, "eagerness": "conservative"}]}</script>
<script type="module" src="<?= ver('js/pagina.js') ?>"></script>
<?php if ($yo): ?><script type="module" src="<?= ver('js/timbre.js') ?>"></script><?php endif ?>
<?php if (!empty($GLOBALS['hay_mundo'])): ?>
<script type="module" src="<?= ver('js/mundo.js') ?>"></script>
<?php endif ?>
<?php foreach ($scripts as $script): ?>
<script type="module" src="<?= e(ver('js/' . $script . '.js')) ?>"></script>
<?php endforeach ?>
</body>
</html>
<?php
}

// Escena 3D de la zona, de orilla a orilla, con su título encima (como la portada).
// $mundo: nombre de la escena en js/mundos/. $datos: lo que la escena necesita (se manda como JSON).
function escena_zona(string $mundo, string $jp, string $titulo, string $texto = '', array $datos = [], string $pista = ''): void
{
    $GLOBALS['hay_mundo'] = true;
    echo '<section class="escena-zona" aria-label="' . e($titulo) . '">';
    echo '<canvas data-mundo="' . e($mundo) . '" aria-hidden="true"></canvas>';
    echo '<div class="escena-zona-titulo"><span class="tategaki" aria-hidden="true">' . e($jp) . '</span><div>';
    echo '<h1>' . e($titulo) . '</h1>';
    if ($texto !== '') echo '<p>' . e($texto) . '</p>';
    echo '</div></div>';
    if ($pista !== '') echo '<p class="escena-pista">' . e($pista) . '</p>';
    echo hechicero_zona('hechicero-zona hechicero-escena');
    echo '</section>';
    echo '<script type="application/json" id="mundo-datos">' . json_encode($datos, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE) . '</script>';
}

// Los hechiceros de Música: [figura, versión, estilo, círculo, capa del frente].
const HECHIZOS = [
    ['hechicero-encapuchado', 'negro', 'contorno', 'circulo-transmutacion', 'manos-garras'],
    ['hechicero-orbe', 'hueso', 'difuso', 'runas-anillo', 'mano-garra'],
    ['hechicero-espada', 'negro', 'contorno', 'anillo-espinas', 'alas-finas'],
    ['hechicero-grabado', 'hueso', 'difuso', 'atomo', 'clave-alada'],
    ['hechicero-manto', 'negro', 'difuso', 'chispas-anillo', 'mariposas'],
    ['hechicero-rayo', 'hueso', 'difuso', 'anillos-ouroboros', 'manos'],
];

// Escena de Música hecha con capas de imágenes recortadas: cada capa está a otra
// profundidad y el conjunto gira un poco con el ratón, así se ve tridimensional.
// Las canciones flotan en un anillo alrededor del orbe (js/capas.js).
function escena_capas(string $jp, string $titulo, string $texto, array $canciones, string $pista = ''): void
{
    $r = 'assets/recortes/';
    // Cada vez que entras sale otro hechicero (nunca el mismo dos veces seguidas).
    // ?hechicero=N enseña uno en particular, para presentar.
    if (isset($_GET['hechicero'])) {
        $n = (int) $_GET['hechicero'];
    } else {
        $antes = $_SESSION['hechicero'] ?? -1;
        do { $n = random_int(0, count(HECHIZOS) - 1); } while ($n === $antes && count(HECHIZOS) > 1);
        $_SESSION['hechicero'] = $n;
    }
    [$figura, $version, $estilo, $circulo, $frente] = HECHIZOS[(($n % count(HECHIZOS)) + count(HECHIZOS)) % count(HECHIZOS)];
    echo '<section class="capas" aria-label="' . e($titulo) . '">';
    echo '<div class="capas-titulo"><span class="tategaki" aria-hidden="true">' . e($jp) . '</span><div><h1>' . e($titulo) . '</h1>';
    if ($texto !== '') echo '<p>' . e($texto) . '</p>';
    echo '</div></div>';
    echo '<div class="capas-escenario" aria-hidden="true">'
        . '<img class="capa capa-sol" data-z="-420" src="' . $r . 'hueso/calavera-sol.webp" alt="">'
        . '<img class="capa capa-cuervos" data-z="-300" src="' . $r . 'hueso/cuervos-volando.webp" alt="">'
        . '<span class="capa capa-resplandor" data-z="-160"></span>'
        . '<img class="capa capa-circulo" data-z="-140" src="' . $r . 'hueso/' . $circulo . '.webp" alt="">'
        . '<img class="capa capa-trama" data-z="-60" src="' . $r . 'hueso/trama-abanico.webp" alt="">'
        . '<img class="capa capa-hechicero hechicero-' . $estilo . '" data-z="0" src="' . $r . $version . '/' . $figura . '.webp" alt="">'
        . '<span class="capa capa-orbe" data-z="70"></span>'
        . '<img class="capa capa-mano" data-z="150" src="' . $r . 'hueso/' . $frente . '.webp" alt="">'
        . '<img class="capa capa-plumas" data-z="280" src="' . $r . 'hueso/plumas.webp" alt="">'
        . '</div>';
    echo '<ul class="capas-cartas">';
    foreach ($canciones as $c) {
        echo '<li><a class="carta-cancion" href="tumba.php?id=' . (int) $c['id'] . '">'
            . funda($c['portada'] ?? null, $c['titulo'], $c['artista'], 'funda-carta')
            . '<span class="carta-titulo">' . e($c['titulo']) . '</span><span class="carta-artista">' . e($c['artista']) . '</span></a></li>';
    }
    echo '</ul>';
    if ($pista !== '') echo '<p class="escena-pista">' . e($pista) . '</p>';
    echo '</section>';
}

// Hechiceros de las cabezas de zona: solo recortes limpios (en hueso se leen bien
// sobre negro). [figura, círculo de atrás]
const HECHICEROS_ZONA = [
    ['chico-vkei-1', 'circulo-tinta'],
    ['hechicero-encapuchado', 'circulo-transmutacion'],
    ['chico-vkei-2', 'runas-anillo'],
    ['hechicero-espada', 'anillo-espinas'],
    ['chico-vkei-4', 'chispas-anillo'],
];

// El hechicero de una zona: cambia cada día y cada zona tiene uno distinto ese día.
// ?hechicero=N los fuerza (para presentar).
function hechicero_zona(string $clase = 'hechicero-zona'): string
{
    $zona = $GLOBALS['zona_actual'] ?? '';
    $n = isset($_GET['hechicero']) ? (int) $_GET['hechicero'] : (int) date('z') + crc32($zona) % 97;
    $t = count(HECHICEROS_ZONA);
    [$figura, $circulo] = HECHICEROS_ZONA[(($n % $t) + $t) % $t];
    $r = 'assets/recortes/hueso/';
    return '<div class="' . $clase . '" aria-hidden="true">'
        . '<img class="hz-circulo" src="' . $r . $circulo . '.webp" alt="" loading="lazy">'
        . '<img class="hz-figura" src="' . $r . $figura . '.webp" alt="" loading="lazy">'
        . '</div>';
}

// Título grande de una zona, con su nombre en japonés y el hechicero del día.
function zona_cabeza(string $jp, string $titulo, string $texto = ''): void
{
    echo '<header class="zona-cabeza con-hechicero"><span class="jp" aria-hidden="true">' . e($jp) . '</span><h1>' . e($titulo) . '</h1>';
    if ($texto !== '') echo '<p>' . e($texto) . '</p>';
    echo hechicero_zona();
    echo '</header>';
}

// ── Piezas ──────────────────────────────────────────────────────────────────

// Retrato de una persona: su foto, o su inicial si no ha subido una.
function retrato(array $persona, string $clase = ''): string
{
    $nombre = $persona['nombre_visible'] ?? $persona['username'] ?? 'Alma';
    $url = url_publica($persona['avatar_path'] ?? null);
    if ($url) return '<img class="retrato ' . e($clase) . '" src="' . e($url) . '" alt="Retrato de ' . e($nombre) . '" loading="lazy">';
    return '<span class="retrato retrato-vacio ' . e($clase) . '" role="img" aria-label="Retrato de ' . e($nombre) . '">'
        . e(mb_strtoupper(mb_substr(trim($nombre), 0, 1))) . '</span>';
}

// Una vela dibujada. Su altura y su luz dependen de cuánto le queda.
function vela(array $v): string
{
    $inicio = strtotime($v['encendida_en']);
    $fin = strtotime($v['se_apaga_en']);
    $vida = max(0, min(1, ($fin - time()) / max(1, $fin - $inicio)));
    $fuerza = number_format(0.55 + $vida * 0.45, 2, '.', '');
    $estilo = '--alto:' . round(36 + $vida * 104) . 'px;--fuerza:' . $fuerza . ';';
    $datos = $v['vela_datos'] ?? [];
    if (es_color($datos['color'] ?? null)) $estilo .= '--cera:' . $datos['color'] . ';';
    if (es_color($datos['llama'] ?? null)) $estilo .= '--llama-color:' . $datos['llama'] . ';';
    return '<span class="vela" aria-hidden="true" style="' . $estilo . '"><span class="llama" data-luz="' . $fuerza . '"></span><span class="mecha"></span><span class="cera"></span></span>';
}

// Caja de estado. tipo: 'vacio' | 'error'. $accion: HTML de un botón o enlace (opcional).
function estado(string $tipo, string $texto, string $accion = ''): string
{
    return '<div class="estado estado-' . e($tipo) . '" role="' . ($tipo === 'error' ? 'alert' : 'status') . '"><p>' . e($texto) . '</p>' . $accion . '</div>';
}

// El nombre de una persona como enlace a su perfil. $persona trae username y nombre_visible.
function enlace_cripta(array $persona): string
{
    $username = $persona['username'] ?? '';
    return '<a href="cripta.php?u=' . rawurlencode($username) . '">' . e($persona['nombre_visible'] ?? $username) . '</a>';
}

// PostgREST a veces devuelve el perfil como lista de una fila: aquí siempre sale un arreglo plano.
function persona(?array $usuario): array
{
    $perfil = $usuario['perfiles'] ?? [];
    if (isset($perfil[0])) $perfil = $perfil[0];
    return ['username' => $usuario['username'] ?? 'alma'] + ($perfil ?: []);
}

// Texto de varias líneas escrito por una persona: escapado y con sus saltos de línea.
function parrafos($texto): string
{
    return nl2br(e($texto), false);
}

// Un disco con su portada: la funda cuadrada con el CD asomando. Si la canción no
// trae portada, se arma una funda de fotocopia con su título y artista.
function funda(?string $portada, string $titulo, string $artista = '', string $clase = ''): string
{
    $tono = hexdec(substr(md5($titulo . $artista), 0, 2)) % 360;
    $html = '<span class="funda ' . e($clase) . '" style="--tono:' . $tono . '"><span class="funda-cd" aria-hidden="true"></span>';
    if ($portada) {
        $html .= '<img class="funda-portada" src="' . e($portada) . '" alt="" loading="lazy" width="160" height="160">';
    } else {
        $html .= '<span class="funda-portada funda-falsa" aria-hidden="true"><b>' . e(mb_strimwidth($titulo, 0, 40, '…')) . '</b>'
            . ($artista !== '' ? '<i>' . e(mb_strimwidth($artista, 0, 30, '…')) . '</i>' : '') . '</span>';
    }
    return $html . '</span>';
}

// Emojis de los mensajes: se escriben como :nombre: y se ven como imagen (assets/emojis/).
// Solo los de esta lista: cualquier otro :texto: se queda como texto.
const EMOJIS = ['diablito', 'meramera', 'ok', 'nankurunaisa', 'ruki', 'kuh', 'producto', 'addict', 'mente'];
function con_emojis(string $html): string
{
    return preg_replace_callback('/:([a-z]+):/', fn($m) => in_array($m[1], EMOJIS, true)
        ? '<img class="emoji" src="assets/emojis/' . $m[1] . '.webp" alt=":' . $m[1] . ':" title=":' . $m[1] . ':" width="64" height="64" loading="lazy">'
        : $m[0], $html);
}

// ── Fechas ──────────────────────────────────────────────────────────────────

// "hace 2 horas", "ayer"...
function fecha_relativa(string $iso): string
{
    $segundos = time() - strtotime($iso);
    if ($segundos < 60) return 'hace un momento';
    $pasos = [[31536000, 'año', 'años'], [2592000, 'mes', 'meses'], [86400, 'día', 'días'], [3600, 'hora', 'horas'], [60, 'minuto', 'minutos']];
    foreach ($pasos as [$tamano, $uno, $varios]) {
        if ($segundos >= $tamano) {
            $n = (int) round($segundos / $tamano);
            if ($uno === 'día' && $n === 1) return 'ayer';
            return 'hace ' . $n . ' ' . ($n === 1 ? $uno : $varios);
        }
    }
    return 'hace un momento';
}

// "se apaga en 5 h"
function tiempo_restante(string $iso): string
{
    $minutos = max(0, (int) round((strtotime($iso) - time()) / 60));
    if ($minutos < 60) return 'se apaga en ' . max(1, $minutos) . ' min';
    if ($minutos < 48 * 60) return 'se apaga en ' . round($minutos / 60) . ' h';
    return 'se apaga en ' . round($minutos / 1440) . ' días';
}

function precio($monto): string
{
    return '$' . number_format((float) $monto, 2) . ' MXN';
}

// ── Arranque ────────────────────────────────────────────────────────────────
ob_start();

// Si falta llenar inc/config.php, todas las páginas lo dicen en vez de fallar.
if (!sb_configurado()) {
    cabecera('Falta conectar la base de datos');
    ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Falta conectar la base de datos</h2>
<div class="marco-cuerpo">
<p>Abre el archivo <code>inc/config.php</code> y pega ahí la Project URL y la Publishable key de tu proyecto de Supabase.</p>
<p class="tenue">Las encuentras en Supabase, en Settings → API Keys. Los pasos completos están en docs/PASOS.md.</p>
</div>
</section>
<?php
    pie();
    exit;
}

// Si la base no responde a media página, se muestra un aviso completo en vez de una página rota.
set_exception_handler(function (Throwable $error): void {
    while (ob_get_level() > 0) ob_end_clean();
    http_response_code(503);
    cabecera('Algo falló');
    echo estado('error', $error instanceof ErrorSupabase ? $error->getMessage() : 'Algo falló al armar esta página. Recarga en un momento.',
        '<a class="boton boton-fantasma" href="index.php">Volver a la ciudad</a>');
    // a los admins se les dice qué falló, para poder arreglarlo
    try { $quien = yo(); } catch (Throwable) { $quien = null; }
    if (($quien['rol'] ?? '') === 'admin') echo '<p class="tenue" style="text-align:center">Detalle para admins: ' . e(get_class($error) . ': ' . $error->getMessage() . ' (' . basename($error->getFile()) . ':' . $error->getLine() . ')') . '</p>';
    pie();
});

// Resuelve la sesión antes que nada: si el token ya no sirve, la página sigue como visitante.
yo();
