<?php
// Confesiones: confesiones anónimas. Cada una es una vela que se apaga sola;
// otras personas pueden avivarla para que dure más.
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/reportes.php';

$yo = yo();

if (es_post()) {
    if (!$yo) redirigir('entrar.php?volver=capilla.php#entrar');
    switch (campo('accion')) {
        case 'encender':
            intentar(function () {
                $tipo = campo('vela');
                sb_rpc('encender_vela', ['p_mensaje' => campo('mensaje'), 'p_reliquia_id' => $tipo === '' ? null : (int) $tipo]);
            }, 'Tu vela ya arde. Nadie sabrá que es tuya.');
            break;
        case 'avivar':
            intentar(fn() => sb_rpc('avivar_vela', ['p_vela_id' => (int) campo('vela')]), 'Avivaste la llama: durará más.');
            break;
        case 'apagar':
            intentar(fn() => sb_rpc('apagar_vela', ['p_vela_id' => (int) campo('vela')]), 'Apagaste tu vela.');
            break;
    }
    redirigir('capilla.php');
}

$velas = sb_rpc('velas_vivas') ?? [];
$precios = sb_rpc('precios');

// Tipos de vela que puedo encender: las gratis y las que tengo en mi inventario.
$tipos = [];
if ($yo) {
    $mias = array_column(sb_leer('inventario', ['select' => 'reliquia_id', 'usuario_id' => 'eq.' . $yo['id']]), 'reliquia_id');
    foreach (sb_leer('reliquias', ['select' => 'id,nombre,precio_obolos,datos', 'tipo' => 'eq.vela', 'activa' => 'eq.true', 'order' => 'precio_obolos.asc']) as $r) {
        if ((int) $r['precio_obolos'] === 0 || in_array($r['id'], $mias, true)) $tipos[] = $r;
    }
}

cabecera('Confesiones', 'capilla', ['portada', 'zonas', 'capilla']);
// La escena solo recibe lo que dibuja: id, fechas y color de cada vela. Nunca el mensaje ni el autor.
$paraEscena = array_map(fn($v) => ['id' => $v['id'], 'encendida_en' => $v['encendida_en'], 'se_apaga_en' => $v['se_apaga_en'], 'vela_datos' => ['color' => $v['vela_datos']['color'] ?? null]], $velas);
escena_zona('capilla', '告白', 'Confesiones', 'Confiesa lo que no le dices a nadie. Tu vela arde sin tu nombre y se apaga sola.', ['velas' => $paraEscena],
    $velas ? 'Toca una vela del altar para leer su confesión.' : '');
?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Encender una vela</h2>
<div class="marco-cuerpo">
<?php if (!$yo): ?>
<p class="tenue"><a href="entrar.php?volver=capilla.php#entrar">Entra</a> para encender una vela. Nadie verá quién la encendió.</p>
<?php else: ?>
<form method="post" class="formulario">
<?= campo_sello() ?><input type="hidden" name="accion" value="encender">
<div class="campo"><label for="mensaje">Tu confesión</label><textarea id="mensaje" name="mensaje" rows="3" maxlength="280" required data-contar="mensaje-cuenta"></textarea><p class="pista" id="mensaje-cuenta"></p></div>
<?php if ($tipos): ?>
<div class="campo"><label for="tipo-vela">Vela</label><select id="tipo-vela" name="vela">
<option value="">Vela de sebo (<?= (int) $precios['vela_horas'] ?> horas)</option>
<?php foreach ($tipos as $t): ?><option value="<?= (int) $t['id'] ?>"><?= e($t['nombre']) ?> (<?= (int) ($t['datos']['horas'] ?? $precios['vela_horas']) ?> horas)</option><?php endforeach ?>
</select></div>
<?php endif ?>
<div><button type="submit" class="boton">Encender vela</button></div>
<p class="tenue">Dura <?= (int) $precios['vela_horas'] ?> horas. Puedes tener hasta <?= (int) $precios['vela_max_vivas'] ?> encendidas. Cada persona que la avive le suma <?= (int) $precios['avivar_horas'] ?> horas.</p>
</form>
<?php endif ?>
</div>
</section>

<?php if (!$velas): ?>
<?= estado('vacio', 'El altar está a oscuras. Enciende la primera vela.') ?>
<?php else: ?>
<div class="capilla">
<div class="vitral" aria-hidden="true"></div>
<div class="altar" data-cerillo>
<?php foreach ($velas as $v): ?>
<figure class="confesion<?= $v['es_mia'] ? ' confesion-mia' : '' ?>" id="vela-<?= (int) $v['id'] ?>">
<?= vela($v) ?>
<blockquote data-sombra><?= parrafos($v['mensaje']) ?></blockquote>
<figcaption>
<span class="tenue"><?= tiempo_restante($v['se_apaga_en']) ?><?= $v['avivadas'] > 0 ? ' · avivada ' . (int) $v['avivadas'] . ($v['avivadas'] == 1 ? ' vez' : ' veces') : '' ?><?= $v['es_mia'] ? ' · es tuya' : '' ?></span>
<?php if ($yo && $v['es_mia']): ?>
<form method="post" data-confirmar="¿Apagar tu vela? La confesión desaparece."><?= campo_sello() ?><input type="hidden" name="accion" value="apagar"><input type="hidden" name="vela" value="<?= (int) $v['id'] ?>"><button type="submit" class="enlace">Apagar</button></form>
<?php elseif ($yo && !$v['ya_avive']): ?>
<form method="post"><?= campo_sello() ?><input type="hidden" name="accion" value="avivar"><input type="hidden" name="vela" value="<?= (int) $v['id'] ?>"><button type="submit" class="boton boton-chico boton-fantasma">Avivar</button></form>
<?php elseif ($yo): ?>
<span class="tenue">Ya la avivaste</span>
<?php endif ?>
<?php if (!$v['es_mia']): ?><?= boton_reportar('vela', $v['id'], 'capilla.php') ?><?php endif ?>
</figcaption>
</figure>
<?php endforeach ?>
</div>
</div>
<?php endif ?>
<?php pie();
