<?php
// Pruebas de PHP de NecroSpace. No necesitan servidor, base de datos ni internet:
// revisan las funciones que deciden seguridad, formatos y reglas del sitio.
//
//   php tests/php/correr.php
//
// (En Windows con XAMPP:  C:\xampp\php\php.exe tests\php\correr.php)

// Datos falsos: así cargar el sitio no intenta hablar con Supabase.
const SUPABASE_URL = 'http://127.0.0.1:9';
const SUPABASE_KEY = 'sb_publishable_solo_para_pruebas_000000';
$_SERVER['REQUEST_METHOD'] = 'GET';

ob_start();
require __DIR__ . '/../../inc/vista.php';
require __DIR__ . '/../../inc/musica.php';
require __DIR__ . '/../../inc/eventos.php';
require __DIR__ . '/../../inc/social.php';
ob_end_clean();
restore_exception_handler();

// ── Mini marco de pruebas ───────────────────────────────────────────────────
$pruebas = [];
function prueba(string $nombre, callable $fn): void { $GLOBALS['pruebas'][] = [$nombre, $fn]; }
function igual($obtenido, $esperado, string $nota = ''): void
{
    if ($obtenido !== $esperado) throw new Exception(($nota ? "$nota: " : '') . 'esperaba ' . var_export($esperado, true) . ' y salió ' . var_export($obtenido, true));
}
function cierto(bool $condicion, string $nota): void { if (!$condicion) throw new Exception($nota); }

// ── Seguridad ───────────────────────────────────────────────────────────────
prueba('e() escapa HTML (contra XSS)', function () {
    igual(e('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
    igual(e("O'Brien"), 'O&#039;Brien');
});

prueba('parrafos() escapa y respeta saltos de línea', function () {
    igual(parrafos("hola\n<b>x</b>"), "hola<br>\n&lt;b&gt;x&lt;/b&gt;");
});

prueba('destino_seguro() no deja redirigir a otros sitios', function () {
    igual(destino_seguro('cripta.php?u=yoel', 'index.php'), 'cripta.php?u=yoel');
    igual(destino_seguro('https://malo.com', 'index.php'), 'index.php', 'sitio externo');
    igual(destino_seguro('//malo.com/x.php', 'index.php'), 'index.php', 'sin protocolo');
    igual(destino_seguro('../inc/config.php', 'index.php'), 'index.php', 'subir carpetas');
    igual(destino_seguro("cripta.php\nLocation: x", 'index.php'), 'index.php', 'salto de línea');
    igual(destino_seguro(null, 'index.php'), 'index.php');
});

prueba('es_color() solo acepta #rrggbb', function () {
    cierto(es_color('#7FD6D0'), '#7FD6D0 es válido');
    cierto(!es_color('red'), 'red no');
    cierto(!es_color('#fff;background:url(x)'), 'inyección de CSS no');
    cierto(!es_color(null), 'null no');
});

prueba('el sello (CSRF) es largo, aleatorio y estable en la sesión', function () {
    $a = sello();
    igual(strlen($a), 48);
    igual(sello(), $a, 'mismo sello en la misma sesión');
    cierto(str_contains(campo_sello(), $a), 'el campo oculto lo lleva');
});

prueba('Deezer: solo se aceptan portadas y muestras de Deezer', function () {
    $c = deezer_cancion(['id' => 3, 'title' => 'Cage', 'artist' => ['name' => 'DIR EN GREY'], 'album' => ['title' => 'Arche', 'cover_medium' => 'https://e-cdns-images.dzcdn.net/a.jpg'], 'preview' => 'javascript:alert(1)']);
    igual($c['portada_url'], 'https://e-cdns-images.dzcdn.net/a.jpg');
    igual($c['muestra'], null, 'javascript: rechazado');
    $malo = deezer_cancion(['id' => 4, 'title' => 'x', 'album' => ['cover_medium' => 'https://malo.example/a.jpg']]);
    igual($malo['portada_url'], null, 'dominio ajeno rechazado');
});

prueba('Deezer: los textos largos se recortan a 200', function () {
    igual(mb_strlen(deezer_cancion(['id' => 1, 'title' => str_repeat('ñ', 300)])['titulo']), 200);
});

// ── Formatos ────────────────────────────────────────────────────────────────
prueba('precio() en pesos', function () {
    igual(precio(650), '$650.00 MXN');
    igual(precio('1234.5'), '$1,234.50 MXN');
});

prueba('fecha_relativa()', function () {
    igual(fecha_relativa(date('c')), 'hace un momento');
    igual(fecha_relativa(date('c', time() - 3 * 3600)), 'hace 3 horas');
    igual(fecha_relativa(date('c', time() - 86400)), 'ayer');
});

prueba('fecha_larga() del concierto de Plastic Tree', function () {
    igual(fecha_larga('2027-03-28'), 'domingo 28 de marzo de 2027');
});

prueba('cuenta_regresiva()', function () {
    $hoy = hoy_mx();
    igual(cuenta_regresiva($hoy), '¡Es hoy!');
    igual(cuenta_regresiva(date('Y-m-d', strtotime($hoy . ' +1 day'))), 'Es mañana');
    igual(cuenta_regresiva(date('Y-m-d', strtotime($hoy . ' +10 days'))), 'Faltan 10 días');
    igual(cuenta_regresiva('2000-01-01'), 'Ya pasó');
});

// ── Reglas y datos ──────────────────────────────────────────────────────────
prueba('todas las ciudades del mapa tienen coordenadas válidas', function () {
    cierto(count(CIUDADES) >= 40, 'hay pocas ciudades');
    foreach (CIUDADES as $clave => [$nombre, $pais, $lat, $lon]) {
        cierto(preg_match('/^[a-z-]+$/', $clave) === 1, "clave rara: $clave");
        cierto($lat >= -90 && $lat <= 90 && $lon >= -180 && $lon <= 180, "coordenadas fuera de rango: $nombre");
    }
    igual(CIUDADES['cdmx'][0], 'Ciudad de México');
});

prueba('eventos_para_mapa() solo manda lo necesario', function () {
    $mapa = eventos_para_mapa([['id' => '7', 'banda' => 'Plastic Tree', 'ciudad' => 'CDMX', 'pais' => 'México', 'lat' => '19.4', 'lon' => '-99.1', 'fecha' => '2027-03-28', 'descripcion' => 'secreto']]);
    igual($mapa[0]['id'], 7);
    igual($mapa[0]['lat'], 19.4);
    cierto(!isset($mapa[0]['descripcion']), 'no debe mandar la descripción');
});

prueba('el feed junta canciones seguidas de la misma persona', function () {
    $c = fn($id, $autor) => ['tipo' => 'cancion', 'id' => $id, 'autor_id' => $autor, 'username' => 'u', 'nombre_visible' => 'U', 'avatar_path' => null, 'texto' => "T$id", 'extra' => 'A', 'imagen_path' => null, 'creado_en' => date('c')];
    $html = pintar_actividad([$c(1, 'a'), $c(2, 'a'), $c(3, 'b')], fn() => '');
    igual(substr_count($html, '<article'), 2, 'dos entradas (a con 2 canciones, b con 1)');
    cierto(str_contains($html, 'invocó 2 canciones'), 'agrupa las de a');
});

prueba('las tarjetas del bazar escapan lo que escribió el usuario', function () {
    $html = tarjeta_anuncio(['id' => 1, 'tipo' => 'vendo', 'titulo' => '<img src=x onerror=alert(1)>', 'banda' => '', 'precio' => null, 'ciudad' => '', 'imagen_path' => null]);
    cierto(!str_contains($html, '<img src=x'), 'el título se coló como HTML');
    cierto(str_contains($html, 'precio a tratar'), 'sin precio dice "a tratar"');
});

prueba('ningún archivo PHP tiene errores de sintaxis', function () {
    $raiz = dirname(__DIR__, 2);
    $archivos = array_merge(glob("$raiz/*.php"), glob("$raiz/inc/*.php"));
    foreach ($archivos as $archivo) {
        exec(escapeshellarg(PHP_BINARY) . ' -l ' . escapeshellarg($archivo) . ' 2>&1', $salida, $codigo);
        cierto($codigo === 0, 'error de sintaxis en ' . basename($archivo));
    }
});

// ── Correr ──────────────────────────────────────────────────────────────────
$bien = 0;
foreach ($pruebas as [$nombre, $fn]) {
    try {
        $fn();
        echo "  ✔ $nombre\n";
        $bien++;
    } catch (Throwable $error) {
        echo "  ✘ $nombre\n      → {$error->getMessage()}\n";
    }
}
$total = count($pruebas);
echo "\n$bien de $total pruebas pasaron.\n";
exit($bien === $total ? 0 : 1);
