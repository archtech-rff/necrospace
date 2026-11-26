<?php
// Captcha propio: un código de 5 letras dibujado como imagen (captcha.php).
// En la sesión solo queda su huella (sha256), sirve una vez y vence en 10 minutos.
// Así no depende de una cuenta en otro servicio y funciona en el hosting gratuito.

const CAPTCHA_LETRAS = 'ABCDEFGHJKLMNPRSTUVWXYZ2345678';   // sin 0/O, 1/I, Q ni 9 para no confundir
const CAPTCHA_LARGO = 5;
const CAPTCHA_VIDA = 600;

function captcha_formulario(string $f): string
{
    return preg_match('/^[a-z]{3,12}$/', $f) ? $f : 'general';
}

// Crea un código nuevo para el formulario $f y lo devuelve (solo lo usa captcha.php para dibujarlo).
function captcha_nuevo(string $f): string
{
    $codigo = '';
    for ($i = 0; $i < CAPTCHA_LARGO; $i++) $codigo .= CAPTCHA_LETRAS[random_int(0, strlen(CAPTCHA_LETRAS) - 1)];
    $_SESSION['captcha'][captcha_formulario($f)] = ['huella' => hash('sha256', $codigo), 'creado' => time()];
    return $codigo;
}

// ¿La respuesta es correcta? Se borra al revisarla, acierte o no: cada código sirve una sola vez.
function captcha_valido(string $f, string $respuesta): bool
{
    $f = captcha_formulario($f);
    $dato = $_SESSION['captcha'][$f] ?? null;
    unset($_SESSION['captcha'][$f]);
    if (!$dato || time() - $dato['creado'] > CAPTCHA_VIDA) return false;
    $limpia = strtoupper(preg_replace('/\s+/', '', $respuesta));
    return hash_equals($dato['huella'], hash('sha256', $limpia));
}

// Lanza el error que verá la persona si el captcha o la trampa para bots fallan.
function exigir_captcha(string $f): void
{
    if (trim((string) ($_POST['sitio_web'] ?? '')) !== '') throw new ErrorSupabase('No se pudo enviar el formulario.');   // trampa: solo un bot la llena
    if (!captcha_valido($f, (string) ($_POST['captcha'] ?? ''))) throw new ErrorSupabase('El código de la imagen no coincide. Escribe el nuevo código.');
}

// El bloque del formulario: imagen, botón para otro código, campo y la trampa invisible para bots.
function campo_captcha(string $f): string
{
    $f = captcha_formulario($f);
    $id = 'captcha-' . $f;
    return '<div class="campo captcha">'
        . '<label for="' . $id . '-r">Escribe las letras de la imagen</label>'
        . '<div class="captcha-fila">'
        . '<img id="' . $id . '" class="captcha-imagen" src="captcha.php?f=' . $f . '&amp;n=' . random_int(1, 999999) . '" width="200" height="64" alt="Código de verificación: letras y números torcidos">'
        . '<button type="button" class="boton boton-fantasma boton-chico" data-captcha-otro="' . $id . '">Otro código</button>'
        . '</div>'
        . '<input type="text" id="' . $id . '-r" name="captcha" required maxlength="' . CAPTCHA_LARGO . '" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" class="captcha-respuesta">'
        . '<p class="pista">No distingue mayúsculas. Sirve una vez y vence en 10 minutos.</p>'
        . '</div>'
        . '<div class="trampa" aria-hidden="true"><label>No llenes este campo <input type="text" name="sitio_web" tabindex="-1" autocomplete="off"></label></div>';
}

// Límite de intentos de inicio de sesión: 5 fallos seguidos bloquean 5 minutos en este navegador.
function intentos_bloqueado(): int
{
    $hasta = (int) ($_SESSION['intentos']['hasta'] ?? 0);
    return max(0, $hasta - time());
}

function intento_fallido(): void
{
    $n = (int) ($_SESSION['intentos']['n'] ?? 0) + 1;
    $_SESSION['intentos']['n'] = $n;
    if ($n >= 5) $_SESSION['intentos'] = ['n' => 0, 'hasta' => time() + 300];
}

function intentos_limpiar(): void
{
    unset($_SESSION['intentos']);
}

// La contraseña nueva cumple la regla: 8 o más caracteres, con letras y números.
function clave_segura(string $clave): ?string
{
    if (strlen($clave) < 8) return 'La contraseña debe tener al menos 8 caracteres.';
    if (!preg_match('/[A-Za-z]/', $clave) || !preg_match('/\d/', $clave)) return 'La contraseña debe llevar letras y números.';
    if (strlen($clave) > 72) return 'La contraseña puede tener hasta 72 caracteres.';
    return null;
}
