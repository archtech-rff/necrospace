<?php
// Sesión: quién está dentro. PHP guarda el token de Supabase en la sesión del servidor;
// al navegador solo le llega una cookie que no se puede leer desde JavaScript.
require_once __DIR__ . '/supabase.php';
date_default_timezone_set('America/Mexico_City');

session_name('necropolis');
session_set_cookie_params([
    'httponly' => true,
    'samesite' => 'Lax',
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
]);
session_start();

// El token vigente, o null si no hay sesión. Si está por vencer, pide uno nuevo.
function sesion_token(): ?string
{
    $s = $_SESSION['sb'] ?? null;
    if (!$s) return null;
    if ($s['vence'] - 60 < time()) {
        try {
            sesion_guardar(sb_auth('token?grant_type=refresh_token', ['refresh_token' => $s['refresco']]));
        } catch (ErrorSupabase) {
            unset($_SESSION['sb']);
            return null;
        }
    }
    return $_SESSION['sb']['token'];
}

// Guarda lo que devuelve Supabase al entrar o registrarse.
function sesion_guardar(array $datos): void
{
    $_SESSION['sb'] = [
        'token' => $datos['access_token'],
        'refresco' => $datos['refresh_token'],
        'vence' => time() + (int) ($datos['expires_in'] ?? 3600),
        // cuándo y desde qué navegador empezó esta sesión (se conserva al renovar el token)
        'desde' => $_SESSION['sb']['desde'] ?? time(),
        'dispositivo' => $_SESSION['sb']['dispositivo'] ?? dispositivo_actual(),
    ];
}

// "Chrome en Android", a partir del navegador que hace la petición.
function dispositivo_actual(): string
{
    $ua = (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');
    $navegador = match (true) {
        str_contains($ua, 'Edg/') => 'Edge',
        str_contains($ua, 'OPR/') => 'Opera',
        str_contains($ua, 'SamsungBrowser') => 'Samsung Internet',
        str_contains($ua, 'Firefox/') => 'Firefox',
        str_contains($ua, 'Chrome/'), str_contains($ua, 'CriOS/') => 'Chrome',
        str_contains($ua, 'Safari/') => 'Safari',
        default => 'un navegador',
    };
    $sistema = match (true) {
        str_contains($ua, 'Android') => 'Android',
        str_contains($ua, 'iPhone'), str_contains($ua, 'iPad') => 'iPhone/iPad',
        str_contains($ua, 'Windows') => 'Windows',
        str_contains($ua, 'Mac OS') => 'Mac',
        str_contains($ua, 'Linux') => 'Linux',
        default => 'otro sistema',
    };
    return $navegador . ' en ' . $sistema;
}

function sesion_cerrar(): void
{
    if ($token = $_SESSION['sb']['token'] ?? null) {
        try { sb_pedir('POST', '/auth/v1/logout', null, [], $token); } catch (ErrorSupabase) {}
    }
    $_SESSION = [];
    session_regenerate_id(true);
}

// Mi resumen (id, username, rol, obolos, nombre_visible, es_vendedor, tienda...) o null.
function yo(bool $forzar = false): ?array
{
    static $yo = false;
    if ($yo !== false && !$forzar) return $yo;
    $yo = null;
    // Las consultas automáticas (avisos, feed) llegan cada rato: reusan el resumen de hace
    // menos de 60 s guardado en la sesión, para no pedirle lo mismo a la base cada vez.
    if (defined('YO_LIGERO') && sesion_token() && !$forzar && isset($_SESSION['yo_cache']) && time() - $_SESSION['yo_cache'][0] < 60) {
        return $yo = $_SESSION['yo_cache'][1];
    }
    if (sb_configurado() && sesion_token()) {
        try {
            $yo = sb_rpc('mi_resumen') ?: null;
            if (!$yo) unset($_SESSION['sb']);                          // la cuenta ya no existe
            // cuenta baneada: se cierra la sesión y se dice por qué y hasta cuándo
            if ($yo && !empty($yo['baneado_hasta'])) {
                $hasta = str_starts_with((string) $yo['baneado_hasta'], 'infinity') ? 'para siempre' : 'hasta el ' . date('d/m/Y', strtotime($yo['baneado_hasta']));
                sesion_cerrar();
                aviso('Tu cuenta está suspendida ' . $hasta . '. Motivo: ' . ($yo['ban_motivo'] ?: 'sin motivo') . '.', 'error');
                $yo = null;
            }
            // "en línea": un latido cada minuto como máximo
            if ($yo) $_SESSION['yo_cache'] = [time(), $yo];
            if ($yo && time() - (int) ($_SESSION['latido'] ?? 0) > 60) {
                $_SESSION['latido'] = time();
                try { sb_rpc('latido'); } catch (ErrorSupabase) {}
            }
        } catch (ErrorSupabase $error) {
            if ($error->getCode() === 401) unset($_SESSION['sb']);     // el token ya no sirve: sesión cerrada
            // cualquier otro fallo (la base no contesta) no cierra la sesión
        }
    }
    return $yo;
}

// Para páginas que piden cuenta: si no hay sesión, manda a entrar y regresa aquí después.
function exigir_sesion(): array
{
    $yo = yo();
    if (!$yo) {
        $aqui = basename($_SERVER['SCRIPT_NAME']) . (empty($_SERVER['QUERY_STRING']) ? '' : '?' . $_SERVER['QUERY_STRING']);
        redirigir('entrar.php?volver=' . rawurlencode($aqui) . '#entrar');
    }
    return $yo;
}

function redirigir(string $a): never
{
    if (es_rapido()) responder_rapido($a);
    header('Location: ' . $a, true, 303);
    exit;
}

// Acciones rápidas (flores, seguir): el navegador ya cambió el botón al instante y solo
// necesita saber si se guardó. En vez de redirigir y armar la página entera, se contesta
// un JSON corto con los avisos. Así no se recarga nada y tarda una sola petición.
function es_rapido(): bool
{
    return ($_SERVER['HTTP_X_NECRO'] ?? '') === 'rapido';
}

function responder_rapido(?string $ir = null): never
{
    $avisos = avisos_pendientes();
    $error = array_filter($avisos, fn($a) => $a[1] === 'error');
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['ok' => !$error, 'avisos' => $avisos, 'ir' => $ir], JSON_UNESCAPED_UNICODE);
    exit;
}

// A dónde volver: solo páginas de este mismo sitio.
function destino_seguro(?string $volver, string $porDefecto): string
{
    return preg_match('/^[a-z0-9-]+\.php(\?[\w=&%.~-]*)?$/iD', (string) $volver) ? $volver : $porDefecto;
}

// ── Avisos que sobreviven a una redirección ─────────────────────────────────
// tipo: 'exito' | 'error' | 'info'
function aviso(string $texto, string $tipo = 'info'): void
{
    $_SESSION['avisos'][] = [$texto, $tipo];
}

function avisos_pendientes(): array
{
    $avisos = $_SESSION['avisos'] ?? [];
    unset($_SESSION['avisos']);
    return $avisos;
}

// ── Formularios ─────────────────────────────────────────────────────────────
// Cada formulario lleva un sello secreto: así otra página no puede mandar formularios a tu nombre.
function sello(): string
{
    return $_SESSION['sello'] ??= bin2hex(random_bytes(24));
}

function campo_sello(): string
{
    return '<input type="hidden" name="sello" value="' . sello() . '">';
}

// ¿Llegó un formulario válido? Si el sello no coincide, se ignora y se avisa.
function es_post(): bool
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') return false;
    if (!hash_equals(sello(), (string) ($_POST['sello'] ?? ''))) {
        aviso('El formulario caducó. Vuelve a intentarlo.', 'error');
        if (es_rapido()) responder_rapido();
        return false;
    }
    // Silenciado por moderación: puede navegar, pero no publicar (la base también lo frena).
    $libres = ['salir.php', 'entrar.php', 'cuenta.php', 'notificaciones.php', 'reportar.php', 'pago.php', 'caja.php', 'pasarela.php', 'admin.php', 'llamada.php'];
    $quien = yo();
    if ($quien && !empty($quien['silenciado_hasta']) && !in_array(basename($_SERVER['SCRIPT_NAME'] ?? ''), $libres, true)) {
        aviso('Estás silenciado por moderación hasta el ' . date('d/m/Y H:i', strtotime($quien['silenciado_hasta'])) . '. Puedes ver todo, pero no publicar. Detalles en Mi cuenta.', 'error');
        if (es_rapido()) responder_rapido();
        return false;
    }
    return true;
}

// Texto de un campo del formulario, sin espacios a los lados.
function campo(string $nombre): string
{
    return trim((string) ($_POST[$nombre] ?? ''));
}

// Corre una acción de formulario: si falla, guarda el aviso de error. Devuelve si salió bien.
function intentar(callable $accion, ?string $exito = null): bool
{
    try {
        $accion();
        if ($exito) aviso($exito, 'exito');
        return true;
    } catch (ErrorSupabase $error) {
        aviso($error->getMessage(), 'error');
        return false;
    }
}
