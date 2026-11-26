<?php
// Mi cuenta: si la sesión está iniciada, con qué correo, desde cuándo y desde dónde;
// cambiar la contraseña y cerrar la sesión aquí o en todos los dispositivos.
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/captcha.php';

$yo = exigir_sesion();

// Lo que sabe Supabase Auth de la cuenta (correo, alta, último acceso). La contraseña nunca viaja de regreso.
function cuenta_auth(): array
{
    [$codigo, $datos] = sb_pedir('GET', '/auth/v1/user', null, [], sesion_token());
    return $codigo < 400 && is_array($datos) ? $datos : [];
}

function fecha_cuenta(?string $iso): string
{
    if (!$iso) return 'sin dato';
    $meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    $f = (new DateTimeImmutable($iso))->setTimezone(new DateTimeZone('America/Mexico_City'));
    return $f->format('j') . ' ' . $meses[(int) $f->format('n') - 1] . ' ' . $f->format('Y, H:i');
}

if (es_post()) {
    $accion = campo('accion');

    if ($accion === 'clave') {
        intentar(function () {
            if ($espera = intentos_bloqueado()) throw new ErrorSupabase('Demasiados intentos fallidos. Espera ' . ceil($espera / 60) . ' min y vuelve a probar.');
            $actual = (string) ($_POST['actual'] ?? '');
            $nueva = (string) ($_POST['nueva'] ?? '');
            if ($nueva !== (string) ($_POST['repetir'] ?? '')) throw new ErrorSupabase('La contraseña nueva y su repetición no coinciden.');
            if ($falla = clave_segura($nueva)) throw new ErrorSupabase($falla);
            if ($nueva === $actual) throw new ErrorSupabase('La contraseña nueva debe ser distinta de la actual.');
            $correo = cuenta_auth()['email'] ?? '';
            if ($correo === '') throw new ErrorSupabase('No se pudo revisar tu cuenta. Inténtalo de nuevo.');
            // primero se comprueba la contraseña actual, entrando otra vez con ella
            try {
                sesion_guardar(sb_auth('token?grant_type=password', ['email' => $correo, 'password' => $actual]));
            } catch (ErrorSupabase) {
                intento_fallido();
                throw new ErrorSupabase('Tu contraseña actual no es correcta.');
            }
            intentos_limpiar();
            [$codigo, $datos] = sb_pedir('PUT', '/auth/v1/user', ['password' => $nueva], [], sesion_token());
            if ($codigo >= 400) {
                $texto = strtolower((string) ($datos['msg'] ?? $datos['message'] ?? ''));
                throw new ErrorSupabase(str_contains($texto, 'different') ? 'La contraseña nueva debe ser distinta de la actual.' : 'No se pudo cambiar la contraseña. Inténtalo de nuevo.');
            }
        }, 'Listo: tu contraseña cambió. Las demás sesiones abiertas seguirán hasta que las cierres abajo.');
        redirigir('cuenta.php');
    }

    if ($accion === 'borrar-cuenta') {
        $ok = intentar(function () {
            $correo = cuenta_auth()['email'] ?? '';
            if (mb_strtolower(campo('confirmar')) !== 'borrar') throw new ErrorSupabase('Escribe BORRAR para confirmar.');
            try { sb_auth('token?grant_type=password', ['email' => $correo, 'password' => (string) ($_POST['clave'] ?? '')]); }
            catch (ErrorSupabase) { throw new ErrorSupabase('Tu contraseña no es correcta.'); }
            sb_rpc('borrar_mi_cuenta');
        });
        if ($ok) {
            sesion_cerrar();
            aviso('Tu cuenta y todo lo que publicaste se borraron. Gracias por haber sido parte de NecroSpace.', 'info');
            redirigir('index.php');
        }
        redirigir('cuenta.php#borrar');
    }

    if ($accion === 'cerrar-todo') {
        try { sb_pedir('POST', '/auth/v1/logout?scope=global', null, [], sesion_token()); } catch (ErrorSupabase) {}
        sesion_cerrar();
        aviso('Cerraste la sesión en todos tus dispositivos. Vuelve a entrar cuando quieras.', 'exito');
        redirigir('entrar.php#entrar');
    }
}

$auth = cuenta_auth();
try { $sanciones = sb_rpc('mis_sanciones') ?: []; } catch (ErrorSupabase) { $sanciones = []; }
$nombres_sancion = ['aviso' => 'Aviso', 'silencio' => 'Silencio', 'quitar_silencio' => 'Se quitó el silencio', 'ban' => 'Suspensión', 'desban' => 'Se quitó la suspensión'];
$sesion = $_SESSION['sb'] ?? [];
$desde = isset($sesion['desde']) ? date('c', (int) $sesion['desde']) : null;

cabecera('Mi cuenta', 'cuenta', ['portada', 'entrar', 'cuenta']);
zona_cabeza('鍵', 'Mi cuenta', 'Tu sesión, tu correo y tu contraseña.');
?>
<section class="marco cuenta-estado" data-sombra>
<h2 class="marco-titulo"><span class="sesion-luz" aria-hidden="true"></span>Sesión iniciada</h2>
<div class="marco-cuerpo">
<p class="cuenta-quien"><?= retrato(persona($yo), 'retrato-chico') ?><span><strong><?= e($yo['nombre_visible']) ?></strong><br><span class="tenue">@<?= e($yo['username']) ?></span></span></p>
<dl class="cuenta-datos">
<dt>Correo</dt><dd><?= e($auth['email'] ?? 'sin dato') ?><?= !empty($auth['email_confirmed_at']) ? ' <span class="etiqueta">confirmado</span>' : '' ?></dd>
<dt>Esta sesión</dt><dd>Empezó <?= $desde ? e(fecha_relativa($desde)) . ' (' . e(fecha_cuenta($desde)) . ')' : 'hace un rato' ?>, en <?= e($sesion['dispositivo'] ?? dispositivo_actual()) ?></dd>
<dt>Último inicio de sesión</dt><dd><?= e(fecha_cuenta($auth['last_sign_in_at'] ?? null)) ?></dd>
<dt>Cuenta creada</dt><dd><?= e(fecha_cuenta($auth['created_at'] ?? null)) ?></dd>
<dt>Tipo de cuenta</dt><dd><?= ($yo['rol'] ?? '') === 'admin' ? 'Administrador' : 'Usuario' ?><?= !empty($yo['es_vendedor']) ? ' · vendedor con puesto' : '' ?></dd>
<dt>Óbolos</dt><dd><?= (int) $yo['obolos'] ?></dd>
</dl>
<p><a class="boton boton-fantasma boton-chico" href="cripta.php?u=<?= rawurlencode($yo['username']) ?>">Ver mi perfil</a> <a class="boton boton-fantasma boton-chico" href="editar-cripta.php">Editar mi perfil</a></p>
</div>
</section>

<?php if ($sanciones || !empty($yo['silenciado_hasta'])): ?>
<section class="marco" data-sombra id="sanciones">
<h2 class="marco-titulo">Avisos de moderación</h2>
<div class="marco-cuerpo">
<?php if (!empty($yo['silenciado_hasta'])): ?><p class="aviso-fijo">Estás silenciado hasta el <?= e(date('d/m/Y H:i', strtotime($yo['silenciado_hasta']))) ?>: puedes ver todo, pero no publicar.</p><?php endif ?>
<ul class="cuenta-lista">
<?php foreach ($sanciones as $s): ?>
<li><strong><?= e($nombres_sancion[$s['accion']] ?? $s['accion']) ?></strong> · <?= e(fecha_cuenta($s['creado_en'])) ?><?= $s['motivo'] !== '' ? ' · ' . e($s['motivo']) : '' ?><?= $s['hasta'] && !str_starts_with($s['hasta'], 'infinity') ? ' · hasta el ' . e(fecha_cuenta($s['hasta'])) : '' ?></li>
<?php endforeach ?>
</ul>
</div>
</section>
<?php endif ?>

<section class="marco" data-sombra id="contrasena">
<h2 class="marco-titulo">Contraseña</h2>
<div class="marco-cuerpo">
<p class="cuenta-clave"><span class="clave-oculta" aria-label="Contraseña oculta">●●●●●●●●</span> <span class="tenue">Última actualización de la cuenta: <?= e(fecha_cuenta($auth['updated_at'] ?? null)) ?></span></p>
<p class="tenue">Tu contraseña la guarda Supabase cifrada (bcrypt). Nadie puede verla, ni nosotros: por eso aquí solo se puede cambiar.</p>
<form method="post" class="formulario">
<?= campo_sello() ?>
<input type="hidden" name="accion" value="clave">
<input type="text" name="usuario" value="<?= e($auth['email'] ?? '') ?>" autocomplete="username" hidden>
<div class="campo"><label for="clave-actual">Contraseña actual</label><div class="clave-fila"><input type="password" id="clave-actual" name="actual" required autocomplete="current-password"><button type="button" class="boton boton-fantasma boton-chico" data-ver-clave="clave-actual" aria-pressed="false">Ver</button></div></div>
<div class="campo"><label for="clave-nueva">Contraseña nueva (mínimo 8, con letras y números)</label><div class="clave-fila"><input type="password" id="clave-nueva" name="nueva" minlength="8" maxlength="72" required autocomplete="new-password" data-fuerza="clave-fuerza"><button type="button" class="boton boton-fantasma boton-chico" data-ver-clave="clave-nueva" aria-pressed="false">Ver</button></div><p class="pista fuerza" id="clave-fuerza" aria-live="polite"></p></div>
<div class="campo"><label for="clave-repetir">Repite la contraseña nueva</label><input type="password" id="clave-repetir" name="repetir" minlength="8" maxlength="72" required autocomplete="new-password"></div>
<div><button type="submit" class="boton">Cambiar contraseña</button></div>
</form>
</div>
</section>

<section class="marco" data-sombra>
<h2 class="marco-titulo">Cerrar sesión</h2>
<div class="marco-cuerpo">
<p>Si entraste en un celular o compu que no es tuyo, ciérrala en todos lados.</p>
<div class="fila">
<form method="post" action="salir.php" class="en-linea"><?= campo_sello() ?><button type="submit" class="boton boton-fantasma">Salir de este dispositivo</button></form>
<form method="post" class="en-linea"><?= campo_sello() ?><input type="hidden" name="accion" value="cerrar-todo"><button type="submit" class="boton">Cerrar en todos los dispositivos</button></form>
</div>
</div>
</section>

<section class="marco" data-sombra id="borrar">
<h2 class="marco-titulo">Borrar mi cuenta</h2>
<div class="marco-cuerpo">
<p>Se borran para siempre tu perfil, tus publicaciones, mensajes, canciones, fotos y todo lo demás. No se puede deshacer. Más detalles en el <a href="privacidad.php">aviso de privacidad</a>.</p>
<form method="post" class="formulario" data-confirmar="¿Seguro? Tu cuenta se borra para siempre.">
<?= campo_sello() ?><input type="hidden" name="accion" value="borrar-cuenta">
<div class="fila">
<div class="campo"><label for="bc-clave">Tu contraseña</label><input type="password" id="bc-clave" name="clave" required autocomplete="current-password"></div>
<div class="campo"><label for="bc-conf">Escribe BORRAR</label><input id="bc-conf" name="confirmar" required autocomplete="off"></div>
</div>
<div><button type="submit" class="boton boton-peligro">Borrar mi cuenta</button></div>
</form>
</div>
</section>

<section class="marco" data-sombra>
<h2 class="marco-titulo">Cómo cuidamos tu cuenta</h2>
<div class="marco-cuerpo">
<ul class="cuenta-lista">
<li>Captcha al crear la cuenta y al entrar, y bloqueo de 5 minutos tras 5 intentos fallidos.</li>
<li>La sesión vive en el servidor; tu navegador solo guarda una cookie que JavaScript no puede leer.</li>
<li>Cada formulario lleva un sello contra envíos falsos desde otros sitios (CSRF).</li>
<li>La base de datos revisa quién pide cada dato: nadie puede ver tus mensajes ni cambiar tu perfil.</li>
</ul>
</div>
</section>
<?php pie(['cuenta']);
