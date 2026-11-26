<?php
// ¿Olvidaste tu contraseña? Supabase manda un correo con un enlace de un solo uso que
// lleva a restablecer.php. Siempre se contesta lo mismo, exista o no la cuenta: así nadie
// puede averiguar qué correos están registrados.
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/captcha.php';

if (yo()) redirigir('cuenta.php#contrasena');

$enviado = false;
if (es_post()) {
    $correo = campo('correo');
    $ok = intentar(function () use ($correo) {
        exigir_captcha('recuperar');
        if (!filter_var($correo, FILTER_VALIDATE_EMAIL)) throw new ErrorSupabase('Escribe un correo válido.');
        $esquema = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https://' : 'http://';
        $volver = $esquema . ($_SERVER['HTTP_HOST'] ?? 'localhost') . rtrim(dirname($_SERVER['SCRIPT_NAME'] ?? '/'), '/\\') . '/restablecer.php';
        try {
            sb_auth('recover?' . http_build_query(['redirect_to' => $volver]), ['email' => $correo]);
        } catch (ErrorSupabase $error) {
            // límite de correos: eso sí se dice; cualquier otra cosa se calla (no revelar si existe)
            if (str_contains($error->getMessage(), 'Demasiados')) throw $error;
        }
    });
    if ($ok) $enviado = true;
}

cabecera('Recuperar contraseña', 'entrar', ['portada', 'entrar', 'cuenta']);
zona_cabeza('鍵', 'Recuperar contraseña', 'Te mandamos un enlace a tu correo para poner una nueva.');
?>
<section class="marco entrar" data-sombra>
<h2 class="marco-titulo">¿Olvidaste tu contraseña?</h2>
<div class="marco-cuerpo">
<?php if ($enviado): ?>
<p>Si hay una cuenta con ese correo, ya te llegó un mensaje de NecroSpace con un enlace para poner una contraseña nueva. Revisa también la carpeta de spam.</p>
<p class="tenue">El enlace sirve una sola vez y vence en una hora.</p>
<p><a class="boton boton-fantasma" href="entrar.php#entrar">Volver a entrar</a></p>
<?php else: ?>
<form method="post" class="formulario">
<?= campo_sello() ?>
<div class="campo"><label for="rec-correo">Correo de tu cuenta</label><input type="email" id="rec-correo" name="correo" required autocomplete="email"></div>
<?= campo_captcha('recuperar') ?>
<div><button type="submit" class="boton">Mandarme el enlace</button></div>
<p class="tenue"><a href="entrar.php#entrar">Ya me acordé: entrar</a></p>
</form>
<?php endif ?>
</div>
</section>
<?php pie(['cuenta']);
