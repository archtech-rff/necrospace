<?php
// Crear cuenta e iniciar sesión.
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/captcha.php';

$volver = $_GET['volver'] ?? $_POST['volver'] ?? '';
if (yo()) redirigir(destino_seguro($volver, 'cripta.php'));

$panel = 'registro';   // qué pestaña se muestra
$nombre = $username = $correo = '';

if (es_post()) {
    $correo = campo('correo');
    $clave = (string) ($_POST['clave'] ?? '');

    if (campo('accion') === 'entrar') {
        $panel = 'entrar';
        $ok = intentar(function () use ($correo, $clave) {
            if ($espera = intentos_bloqueado()) throw new ErrorSupabase('Demasiados intentos fallidos. Espera ' . ceil($espera / 60) . ' min y vuelve a probar.');
            exigir_captcha('entrar');
            try {
                sesion_guardar(sb_auth('token?grant_type=password', ['email' => $correo, 'password' => $clave]));
            } catch (ErrorSupabase $error) {
                intento_fallido();
                throw $error;
            }
        });
        if ($ok) {
            intentos_limpiar();
            session_regenerate_id(true);
            if ($quien = yo(true)) aviso('Sesión iniciada como @' . $quien['username'] . '. Tus datos de acceso están en Mi cuenta.', 'exito');
            redirigir(destino_seguro($volver, 'index.php'));
        }
    } else {
        $nombre = campo('nombre');
        $username = mb_strtolower(campo('username'));
        $confirmar = false;
        $ok = intentar(function () use ($nombre, $username, $correo, $clave, &$confirmar) {
            exigir_captcha('registro');
            if (empty($_POST['acepto'])) throw new ErrorSupabase('Para crear tu cuenta acepta los términos de uso y el aviso de privacidad.');
            if ($nombre === '' || mb_strlen($nombre) > 40) throw new ErrorSupabase('Escribe el nombre que verán los demás (hasta 40 caracteres).');
            if (!preg_match('/^[a-z0-9_]{3,20}$/', $username)) throw new ErrorSupabase('El nombre de usuario lleva de 3 a 20 caracteres: letras minúsculas, números o guion bajo.');
            if ($falla = clave_segura($clave)) throw new ErrorSupabase($falla);
            if (sb_rpc('username_disponible', ['p_username' => $username]) !== true) throw new ErrorSupabase('Ese nombre de usuario ya está tomado. Prueba otro.');
            $datos = sb_auth('signup', [
                'email' => $correo,
                'password' => $clave,
                'data' => ['username' => $username, 'nombre_visible' => $nombre],
            ]);
            if (empty($datos['access_token'])) $confirmar = true;   // el proyecto pide confirmar el correo
            else sesion_guardar($datos);
        });
        if ($ok && !$confirmar) {
            session_regenerate_id(true);
            redirigir('editar-cripta.php?nueva=1');
        }
        if ($ok) {
            aviso('Te mandamos un correo para confirmar tu cuenta. Ábrelo y luego entra aquí.', 'info');
            $panel = 'entrar';
        }
    }
}

cabecera('Entrar', 'entrar', ['portada', 'entrar', 'cuenta']);
escena_zona('mausoleo', '死者の都', 'Entra a la ciudad', 'Crea tu perfil o vuelve al tuyo. Al llegar recibes 50 óbolos.', ['nombre' => 'NecroSpace', 'sub' => '死者の都', 'abrir' => true, 'destino' => '.entrar'], 'Las puertas ya están abiertas.');
?>
<section class="marco entrar" data-sombra>
<div class="pestanas" role="tablist" aria-label="Cuenta">
<button type="button" role="tab" id="tab-registro" aria-controls="panel-registro" aria-selected="<?= $panel === 'registro' ? 'true' : 'false' ?>">Crear mi perfil</button>
<button type="button" role="tab" id="tab-entrar" data-ancla="entrar" aria-controls="panel-entrar" aria-selected="<?= $panel === 'entrar' ? 'true' : 'false' ?>">Entrar</button>
</div>
<div class="marco-cuerpo" id="panel-registro" role="tabpanel" aria-labelledby="tab-registro"<?= $panel === 'registro' ? '' : ' hidden' ?>>
<form method="post" class="formulario">
<?= campo_sello() ?>
<input type="hidden" name="accion" value="registro">
<input type="hidden" name="volver" value="<?= e($volver) ?>">
<div class="campo"><label for="reg-nombre">Nombre que verán los demás</label><input type="text" id="reg-nombre" name="nombre" maxlength="40" required autocomplete="nickname" value="<?= e($nombre) ?>"></div>
<div class="campo"><label for="reg-username">Nombre de usuario (la dirección de tu perfil)</label><input type="text" id="reg-username" name="username" maxlength="20" required pattern="[a-z0-9_]{3,20}" autocomplete="username" autocapitalize="none" spellcheck="false" aria-describedby="reg-username-pista" value="<?= e($username) ?>"><p class="pista" id="reg-username-pista">De 3 a 20 caracteres: letras minúsculas, números o guion bajo.</p></div>
<div class="campo"><label for="reg-correo">Correo</label><input type="email" id="reg-correo" name="correo" required autocomplete="email" value="<?= $panel === 'registro' ? e($correo) : '' ?>"></div>
<div class="campo"><label for="reg-clave">Contraseña (mínimo 8, con letras y números)</label><div class="clave-fila"><input type="password" id="reg-clave" name="clave" minlength="8" maxlength="72" required autocomplete="new-password" data-fuerza="reg-fuerza"><button type="button" class="boton boton-fantasma boton-chico" data-ver-clave="reg-clave" aria-pressed="false">Ver</button></div><p class="pista fuerza" id="reg-fuerza" aria-live="polite"></p></div>
<?= campo_captcha('registro') ?>
<div class="campo"><label class="casilla"><input type="checkbox" name="acepto" value="1" required> Acepto los <a href="terminos.php" target="_blank">términos de uso</a> y el <a href="privacidad.php" target="_blank">aviso de privacidad</a>.</label></div>
<div><button type="submit" class="boton">Crear mi perfil</button></div>
<p class="tenue">Al entrar recibes 50 óbolos de bienvenida.</p>
</form>
</div>
<div class="marco-cuerpo" id="panel-entrar" role="tabpanel" aria-labelledby="tab-entrar"<?= $panel === 'entrar' ? '' : ' hidden' ?>>
<form method="post" class="formulario">
<?= campo_sello() ?>
<input type="hidden" name="accion" value="entrar">
<input type="hidden" name="volver" value="<?= e($volver) ?>">
<div class="campo"><label for="ent-correo">Correo</label><input type="email" id="ent-correo" name="correo" required autocomplete="email" value="<?= $panel === 'entrar' ? e($correo) : '' ?>"></div>
<div class="campo"><label for="ent-clave">Contraseña</label><div class="clave-fila"><input type="password" id="ent-clave" name="clave" required autocomplete="current-password"><button type="button" class="boton boton-fantasma boton-chico" data-ver-clave="ent-clave" aria-pressed="false">Ver</button></div></div>
<?= campo_captcha('entrar') ?>
<div><button type="submit" class="boton">Entrar</button></div>
<p class="tenue"><a href="recuperar.php">¿Olvidaste tu contraseña?</a></p>
</form>
</div>
</section>
<?php pie(['cuenta']);
