<?php
// Susurros: frases cortas de la gente que flotan por la pantalla. Agarra una para
// leerla de cerca; suéltala y vuelve a flotar (js/susurros.js). Sin JavaScript se
// ven como una lista.
require __DIR__ . '/inc/vista.php';

$yo = yo();

if (es_post()) {
    if (!$yo) redirigir('entrar.php?volver=susurros.php#entrar');
    if (campo('accion') === 'susurrar') {
        intentar(function () {
            $texto = trim(preg_replace('/\s+/u', ' ', campo('texto')));
            if ($texto === '' || mb_strlen($texto) > 140) throw new ErrorSupabase('Un susurro lleva de 1 a 140 caracteres.');
            sb_insertar('susurros', ['texto' => $texto], false);
        }, 'Tu susurro ya flota.');
    }
    if (campo('accion') === 'borrar') {
        intentar(fn() => sb_borrar('susurros', ['id' => 'eq.' . (int) campo('id')]), 'Susurro borrado.');
    }
    redirigir('susurros.php');
}

$sinTabla = false;
try {
    $susurros = sb_leer('susurros', [
        'select' => 'id,texto,creado_en,autor_id,autor:usuarios!susurros_autor_id_fkey(username,perfiles(nombre_visible))',
        'order' => 'creado_en.desc', 'limit' => 45,
    ]);
} catch (ErrorSupabase) {
    $susurros = [];
    $sinTabla = true;
}
$esAdmin = $yo && ($yo['rol'] ?? '') === 'admin';

describir('Susurros de NecroSpace: frases y palabras de la comunidad que flotan por la pantalla.');
cabecera('Susurros', 'susurros', ['portada', 'zonas', 'susurros']);
zona_cabeza('囁き', 'Susurros', 'Frases que la gente deja al aire. Agarra una para leerla; suéltala y vuelve a volar.');
?>
<section class="cielo" id="cielo" aria-label="Susurros flotando">
<ul class="susurros" id="susurros">
<?php foreach ($susurros as $s):
    $a = persona($s['autor']);
    $mio = $yo && ($s['autor_id'] === $yo['id'] || $esAdmin); ?>
<li class="susurro" data-id="<?= (int) $s['id'] ?>">
<span class="susurro-texto"><?= e($s['texto']) ?></span>
<span class="susurro-firma">— <?= enlace_cripta($a) ?>, <?= fecha_relativa($s['creado_en']) ?></span>
<?php if ($mio): ?><form method="post" action="susurros.php" class="susurro-borrar" data-confirmar="¿Borrar este susurro?"><?= campo_sello() ?><input type="hidden" name="accion" value="borrar"><input type="hidden" name="id" value="<?= (int) $s['id'] ?>"><button type="submit" class="enlace">Borrar</button></form><?php endif ?>
</li>
<?php endforeach ?>
</ul>
<?php if (!$susurros): ?><p class="cielo-vacio tenue"><?= $sinTabla ? 'Los susurros todavía no están abiertos en esta base de datos.' : 'El aire está en silencio. Deja el primer susurro.' ?></p><?php endif ?>
<p class="cielo-pista" aria-hidden="true">Arrastra un susurro para leerlo</p>
</section>

<section class="marco susurrar" aria-labelledby="t-susurrar">
<h2 class="marco-titulo" id="t-susurrar">Susurrar algo</h2>
<div class="marco-cuerpo">
<?php if ($sinTabla): ?>
<p class="tenue">Todavía no se puede susurrar.</p>
<?php elseif ($yo): ?>
<form method="post" action="susurros.php" class="susurrar-form">
<?= campo_sello() ?><input type="hidden" name="accion" value="susurrar">
<label for="su-texto" class="visualmente-oculto">Tu susurro</label>
<input type="text" id="su-texto" name="texto" maxlength="140" required placeholder="Una frase, un verso, una palabra que no te sale de la cabeza…" autocomplete="off">
<button type="submit" class="boton">Soltar al aire</button>
</form>
<p class="pista">Hasta 140 caracteres. Se ve con tu nombre.</p>
<?php else: ?>
<p><a href="entrar.php?volver=susurros.php#entrar">Entra</a> para susurrar.</p>
<?php endif ?>
</div>
</section>
<?php pie(['susurros']);
