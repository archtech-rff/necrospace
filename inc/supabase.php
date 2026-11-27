<?php
// Hablar con Supabase desde PHP, por HTTPS con cURL: base de datos (REST), cuentas (Auth) e imágenes (Storage).
// Cada llamada lleva la Publishable key y, si hay sesión, el token de la persona:
// así la base sabe quién pide y sus reglas (RLS) deciden qué puede ver o cambiar.
// Las pruebas (tests/php) definen datos falsos antes; el sitio usa los de config.php.
// Si todavía no existe config.php (recién clonado de GitHub) se usa el ejemplo y el sitio
// muestra la página de "falta conectar la base de datos".
// En hostings con variables de entorno (Render, Docker) también se pueden dar así.
if (!defined('SUPABASE_URL') && !is_file(__DIR__ . '/config.php') && getenv('SUPABASE_URL') && getenv('SUPABASE_KEY')) {
    define('SUPABASE_URL', getenv('SUPABASE_URL'));
    define('SUPABASE_KEY', getenv('SUPABASE_KEY'));
}
if (!defined('SUPABASE_URL')) require_once __DIR__ . (is_file(__DIR__ . '/config.php') ? '/config.php' : '/config.ejemplo.php');

// Error que ya trae un texto listo para mostrar a la persona.
class ErrorSupabase extends RuntimeException {}

function sb_configurado(): bool
{
    return preg_match('#^https?://#', SUPABASE_URL)
        && !str_contains(SUPABASE_URL, 'TU-PROYECTO')
        && !str_contains(SUPABASE_KEY, 'PEGA-AQUI')
        && strlen(SUPABASE_KEY) > 20;
}

// Una petición a Supabase. Devuelve [código HTTP, datos ya decodificados].
function sb_pedir(string $metodo, string $ruta, $cuerpo = null, array $cabeceras = [], ?string $token = null, ?string $tipo = 'application/json'): array
{
    $cabeceras[] = 'apikey: ' . SUPABASE_KEY;
    if ($token) $cabeceras[] = 'Authorization: Bearer ' . $token;
    // Una sola conexión para todas las peticiones de la página: la primera abre HTTPS
    // (lo más lento) y las demás la reusan. curl_reset borra las opciones, no la conexión.
    static $c = null;
    if ($c === null) $c = curl_init();
    else curl_reset($c);
    curl_setopt_array($c, [
        CURLOPT_URL => rtrim(SUPABASE_URL, '/') . $ruta,
        CURLOPT_CUSTOMREQUEST => $metodo,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_ENCODING => '',            // acepta gzip: llega menos
        CURLOPT_TCP_KEEPALIVE => 1,
    ]);
    if ($cuerpo !== null) {
        $cabeceras[] = 'Content-Type: ' . $tipo;
        curl_setopt($c, CURLOPT_POSTFIELDS, $tipo === 'application/json' ? json_encode($cuerpo, JSON_UNESCAPED_UNICODE) : $cuerpo);
    }
    curl_setopt($c, CURLOPT_HTTPHEADER, $cabeceras);
    $respuesta = curl_exec($c);
    $codigo = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    if ($respuesta === false) throw new ErrorSupabase('No se pudo hablar con la base de datos. Inténtalo de nuevo.');
    return [$codigo, $respuesta === '' ? null : json_decode($respuesta, true)];
}

// De un error de la base a un texto en español.
function sb_texto_error(int $codigo, $datos): string
{
    $clave = is_array($datos) ? (string) ($datos['code'] ?? '') : '';
    $mensaje = is_array($datos) ? (string) ($datos['message'] ?? '') : '';
    if ($clave === 'P0001' && $mensaje !== '') return $mensaje;           // mensajes que escribimos en el SQL
    if ($clave === '23505') return 'Eso ya existe.';
    if ($clave === '23514' || $clave === '23502' || $clave === '22001') return 'Revisa lo que escribiste: falta algo o es demasiado largo.';
    if ($clave === '23503') return 'Eso ya no existe.';
    if ($clave === '42501' || $codigo === 403) return 'No tienes permiso para hacer eso.';
    if ($codigo === 401) return 'Tu sesión se cerró. Vuelve a entrar.';
    return 'Algo falló. Inténtalo de nuevo.';
}

// ── Base de datos ───────────────────────────────────────────────────────────

function sb_rest(string $metodo, string $ruta, $cuerpo = null, array $cabeceras = [])
{
    [$codigo, $datos] = sb_pedir($metodo, '/rest/v1/' . $ruta, $cuerpo, $cabeceras, sesion_token());
    if ($codigo >= 300) throw new ErrorSupabase(sb_texto_error($codigo, $datos), $codigo);   // el código HTTP viaja en el error (300 = consulta ambigua)
    return $datos;
}

// Varias consultas al mismo tiempo (en paralelo), para que la página espere una sola vez.
// $peticiones: clave => ['leer', tabla, consulta] | ['rpc', función, argumentos].
// Devuelve clave => datos, o clave => ErrorSupabase si esa falló (las demás siguen).
// Si el hosting no deja usar curl_multi, se hacen una por una y el resultado es igual.
function sb_varios(array $peticiones): array
{
    $una = function (array $p) {
        try {
            return $p[0] === 'rpc' ? sb_rpc($p[1], $p[2] ?? []) : sb_leer($p[1], $p[2] ?? []);
        } catch (ErrorSupabase $error) {
            return $error;
        }
    };
    // Algunos hostings gratuitos apagan solo parte de curl_multi (InfinityFree quita curl_multi_exec):
    // se revisan todas las funciones que se usan, y si falta una, van una por una.
    $todas = ['curl_multi_init', 'curl_multi_add_handle', 'curl_multi_exec', 'curl_multi_select', 'curl_multi_getcontent', 'curl_multi_remove_handle', 'curl_multi_close'];
    $multi = count($peticiones) > 1 && count(array_filter($todas, 'function_exists')) === count($todas) ? @curl_multi_init() : false;
    if (!$multi) return array_map($una, $peticiones);

    $token = sesion_token();
    $base = rtrim(SUPABASE_URL, '/') . '/rest/v1/';
    $manijas = [];
    foreach ($peticiones as $clave => $p) {
        $cab = ['apikey: ' . SUPABASE_KEY];
        if ($token) $cab[] = 'Authorization: Bearer ' . $token;
        $h = curl_init();
        $opciones = [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_TIMEOUT => 20, CURLOPT_ENCODING => ''];
        if ($p[0] === 'rpc') {
            $cab[] = 'Content-Type: application/json';
            $opciones += [CURLOPT_URL => $base . 'rpc/' . $p[1], CURLOPT_POST => true, CURLOPT_POSTFIELDS => json_encode((object) ($p[2] ?? []), JSON_UNESCAPED_UNICODE)];
        } else {
            $opciones += [CURLOPT_URL => $base . $p[1] . '?' . http_build_query($p[2] ?? [])];
        }
        curl_setopt_array($h, $opciones + [CURLOPT_HTTPHEADER => $cab]);
        curl_multi_add_handle($multi, $h);
        $manijas[$clave] = $h;
    }
    do {
        $estado = curl_multi_exec($multi, $activas);
        if ($activas) curl_multi_select($multi, 1.0);
    } while ($activas && $estado === CURLM_OK);

    $salida = [];
    foreach ($manijas as $clave => $h) {
        $texto = curl_multi_getcontent($h);
        $codigo = (int) curl_getinfo($h, CURLINFO_RESPONSE_CODE);
        curl_multi_remove_handle($multi, $h);
        if ($codigo === 0 || $texto === null) {
            $salida[$clave] = $una($peticiones[$clave]);          // falló la conexión: otra vez, sola
            continue;
        }
        $datos = $texto === '' ? null : json_decode($texto, true);
        $salida[$clave] = $codigo >= 300
            ? new ErrorSupabase(sb_texto_error($codigo, $datos), $codigo)
            : ($peticiones[$clave][0] === 'leer' ? ($datos ?? []) : $datos);
    }
    curl_multi_close($multi);
    return $salida;
}

// El resultado de sb_varios, o lanza su error (para lo que la página sí necesita).
function sb_dato($resultado)
{
    if ($resultado instanceof ErrorSupabase) throw $resultado;
    return $resultado;
}

// Llama una función de la base:  sb_rpc('encender_vela', ['p_mensaje' => 'hola'])
function sb_rpc(string $funcion, array $argumentos = [])
{
    return sb_rest('POST', 'rpc/' . $funcion, (object) $argumentos);
}

// Lee filas:  sb_leer('hilos', ['select' => 'id,titulo', 'capitulo' => 'eq.musica', 'order' => 'creado_en.desc', 'limit' => 20])
function sb_leer(string $tabla, array $consulta = []): array
{
    return sb_rest('GET', $tabla . '?' . http_build_query($consulta)) ?? [];
}

// Lo mismo, pero una sola fila (o null).
function sb_uno(string $tabla, array $consulta = []): ?array
{
    return sb_leer($tabla, $consulta + ['limit' => 1])[0] ?? null;
}

// Inserta una fila y la devuelve. Con $devolver = false no la pide de vuelta
// (para tablas que quien inserta no puede leer, como los reportes).
function sb_insertar(string $tabla, array $fila, bool $devolver = true): array
{
    return sb_rest('POST', $tabla, $fila, ['Prefer: return=' . ($devolver ? 'representation' : 'minimal')]) ?? [];
}

// Devuelve las filas que sí cambiaron (si la lista sale vacía, no se pudo).
function sb_actualizar(string $tabla, array $filtros, array $cambios): array
{
    return sb_rest('PATCH', $tabla . '?' . http_build_query($filtros), $cambios, ['Prefer: return=representation']) ?? [];
}

function sb_borrar(string $tabla, array $filtros): array
{
    return sb_rest('DELETE', $tabla . '?' . http_build_query($filtros), null, ['Prefer: return=representation']) ?? [];
}

// ── Cuentas ─────────────────────────────────────────────────────────────────

function sb_auth(string $ruta, array $cuerpo, ?string $token = null): array
{
    [$codigo, $datos] = sb_pedir('POST', '/auth/v1/' . $ruta, $cuerpo, [], $token);
    if ($codigo >= 400) {
        $texto = strtolower((string) ($datos['msg'] ?? $datos['error_description'] ?? $datos['message'] ?? ''));
        throw new ErrorSupabase(match (true) {
            str_contains($texto, 'invalid login') => 'Correo o contraseña incorrectos.',
            str_contains($texto, 'already registered') => 'Ese correo ya tiene una cuenta. Entra con tu contraseña.',
            str_contains($texto, 'password should be') => 'La contraseña debe tener al menos 6 caracteres.',
            str_contains($texto, 'rate limit') => 'Demasiados intentos. Espera unos minutos y vuelve a probar.',
            str_contains($texto, 'email not confirmed') => 'Falta confirmar tu correo. Revisa tu bandeja de entrada.',
            str_contains($texto, 'validate email'), str_contains($texto, 'invalid format') => 'Escribe un correo válido.',
            str_contains($texto, 'database error') => 'No se pudo crear la cuenta. Prueba con otro nombre de usuario.',
            default => 'No se pudo completar. Inténtalo de nuevo.',
        });
    }
    return $datos ?? [];
}

// ── Imágenes (bucket público "media", carpeta = id de la persona) ───────────

function url_publica(?string $ruta): ?string
{
    if (!$ruta) return null;
    return rtrim(SUPABASE_URL, '/') . '/storage/v1/object/public/media/' . implode('/', array_map('rawurlencode', explode('/', $ruta)));
}

// URL pública de una grabación del Escenario (bucket "grabaciones").
function url_grabacion(?string $ruta): ?string
{
    if (!$ruta) return null;
    return rtrim(SUPABASE_URL, '/') . '/storage/v1/object/public/grabaciones/' . implode('/', array_map('rawurlencode', explode('/', $ruta)));
}

// Pide una URL firmada para que el navegador suba un archivo directo a Storage
// (sin pasar por este servidor, que tiene límite de tamaño). La firma solo sirve
// para esa ruta y la base revisa que sea mi carpeta.
function sb_firmar_subida(string $cubeta, string $ruta): string
{
    [$codigo, $datos] = sb_pedir('POST', '/storage/v1/object/upload/sign/' . $cubeta . '/' . $ruta, [], [], sesion_token());
    if ($codigo >= 400 || empty($datos['url'])) throw new ErrorSupabase('No se pudo preparar la subida. Inténtalo de nuevo.');
    return rtrim(SUPABASE_URL, '/') . '/storage/v1' . $datos['url'];
}

// ¿Ya existe ese archivo público? (para confirmar que la subida terminó)
function sb_existe_publico(string $url): bool
{
    $c = curl_init($url);
    curl_setopt_array($c, [CURLOPT_NOBODY => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_TIMEOUT => 10]);
    curl_exec($c);
    $codigo = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    curl_close($c);
    return $codigo >= 200 && $codigo < 300;
}

// Sube la imagen de un campo <input type="file"> a mi carpeta. Devuelve su ruta, o null si no se eligió archivo.
function sb_subir_imagen(string $campo, string $nombre, string $miId): ?string
{
    $archivo = $_FILES[$campo] ?? null;
    if (!$archivo || $archivo['error'] === UPLOAD_ERR_NO_FILE) return null;
    if ($archivo['error'] !== UPLOAD_ERR_OK || $archivo['size'] > 2 * 1024 * 1024) {
        throw new ErrorSupabase('La imagen pesa más de 2 MB. Elige una más ligera.');
    }
    // El tipo se revisa leyendo el archivo, no creyendo lo que dice el navegador.
    $tipos = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp', 'image/gif' => 'gif'];
    $tipo = (new finfo(FILEINFO_MIME_TYPE))->file($archivo['tmp_name']);
    if (!isset($tipos[$tipo])) throw new ErrorSupabase('La imagen debe ser PNG, JPG, WEBP o GIF.');
    $ruta = $miId . '/' . $nombre . '-' . time() . '.' . $tipos[$tipo];
    [$codigo] = sb_pedir('POST', '/storage/v1/object/media/' . $ruta, file_get_contents($archivo['tmp_name']), [], sesion_token(), $tipo);
    if ($codigo >= 400) throw new ErrorSupabase('No se pudo subir la imagen. Inténtalo de nuevo.');
    return $ruta;
}
