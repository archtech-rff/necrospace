<?php
// Llegas aquí desde el enlace del correo de "¿Olvidaste tu contraseña?".
// Supabase manda los datos de la sesión de recuperación de una de dos formas:
//   · ?token_hash=…&type=recovery  → el servidor la verifica aquí mismo
//   · #access_token=…&type=recovery → el navegador se los pasa al servidor (js/restablecer.js)
// Con esa sesión se pone la contraseña nueva (con las mismas reglas de siempre).
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/captcha.php';

// 1) Enlace con token_hash: se verifica en el servidor.
if (!empty($_GET['token_hash']) && ($_GET['type'] ?? '') === 'recovery') {
    try {
        sesion_guardar(sb_auth('verify', ['type' => 'recovery', 'token_hash' => (string) $_GET['token_hash']]));
        session_regenerate_id(true);
        $_SESSION['recuperando'] = time();
    } catch (ErrorSupabase) {
        aviso('El enlace ya se usó o venció. Pide otro.', 'error');
        redirigir('recuperar.php');
    }
    redirigir('restablecer.php');
}

// 2) Enlace con #access_token: el navegador manda los datos.
if (es_post() && campo('accion') === 'sesion') {
    header('Content-Type: application/json; charset=utf-8');
    $token = (string) ($_POST['access_token'] ?? '');
    [$codigo] = $token !== '' ? sb_pedir('GET', '/auth/v1/user', null, [], $token) : [401];
    if ($codigo >= 400) { http_response_code(400); echo json_encode(['ok' => false]); exit; }
    sesion_guardar(['access_token' => $token, 'refresh_token' => (string) ($_POST['refresh_token'] ?? ''), 'expires_in' => (int) ($_POST['expires_in'] ?? 3600)]);
    session_regenerate_id(true);
    $_SESSION['recuperando'] = time();
    echo json_encode(['ok' => true]);
    exit;
}

// 3) La contraseña nueva.
if (es_post() && campo('accion') === 'cambiar') {
    $ok = intentar(function () {
        if (!sesion_token() || time() - (int) ($_SESSION['recuperando'] ?? 0) > 3600) throw new ErrorSupabase('El enlace ya venció. Pide otro.');
        $nueva = (string) ($_POST['nueva'] ?? '');
        if ($nueva !== (string) ($_POST['repetir'] ?? '')) throw new ErrorSupabase('La contraseña nueva y su repetición no coinciden.');
        if ($falla = clave_segura($nueva)) throw new ErrorSupabase($falla);
        [$codigo, $datos] = sb_pedir('PUT', '/auth/v1/user', ['password' => $nueva], [], sesion_token());
        if ($codigo >= 400) {
            $texto = strtolower((string) ($datos['msg'] ?? $datos['message'] ?? ''));
            throw new ErrorSupabase(str_contains($texto, 'different') ? 'La contraseña nueva debe ser distinta de la anterior.' : 'No se pudo cambiar la contraseña. Pide otro enlace.');
        }
        unset($_SESSION['recuperando']);
    }, 'Listo: tu contraseña cambió y ya entraste a tu cuenta.');
    redirigir($ok ? 'cuenta.php' : 'restablecer.php');
}

$listo = sesion_token() && !empty($_SESSION['recuperando']);
cabecera('Nueva contraseña', 'entrar', ['portada', 'entrar', 'cuenta']);
zona_cabeza('鍵', 'Nueva contraseña', 'Elige una contraseña que no uses en otro lado.');
?>
<section class="marco entrar" data-sombra id="restablecer" data-listo="<?= $listo ? '1' : '' ?>">
<h2 class="marco-titulo">Pon tu contraseña nueva</h2>
<div class="marco-cuerpo">
<p class="tenue" id="restablecer-estado"<?= $listo ? ' hidden' : '' ?>>Revisando tu enlace…</p>
<form method="post" class="formulario" id="restablecer-form"<?= $listo ? '' : ' hidden' ?>>
<?= campo_sello() ?><input type="hidden" name="accion" value="cambiar">
<div class="campo"><label for="rs-nueva">Contraseña nueva (mínimo 8, con letras y números)</label><div class="clave-fila"><input type="password" id="rs-nueva" name="nueva" minlength="8" maxlength="72" required autocomplete="new-password" data-fuerza="rs-fuerza"><button type="button" class="boton boton-fantasma boton-chico" data-ver-clave="rs-nueva" aria-pressed="false">Ver</button></div><p class="pista fuerza" id="rs-fuerza" aria-live="polite"></p></div>
<div class="campo"><label for="rs-repetir">Repítela</label><input type="password" id="rs-repetir" name="repetir" minlength="8" maxlength="72" required autocomplete="new-password"></div>
<div><button type="submit" class="boton">Guardar contraseña</button></div>
</form>
<p class="tenue" id="restablecer-malo" hidden>Este enlace ya se usó o venció. <a href="recuperar.php">Pide otro</a>.</p>
</div>
</section>
<?php pie(['cuenta', 'restablecer']);
