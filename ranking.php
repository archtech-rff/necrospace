<?php
// Ranking semanal de canciones de NecroSpace, como las listas de Oricon:
// lo que más flores recibe esta semana sube; flechas contra la semana pasada.
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/ranking.php';

$lista = ranking_semanal(30);
$ini = $lista ? strtotime($lista[0]['desde']) : strtotime('monday this week');
$meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
$rango = date('j', $ini) . ' ' . $meses[(int) date('n', $ini) - 1] . ' – ' . date('j', $ini + 6 * 86400) . ' ' . $meses[(int) date('n', $ini + 6 * 86400) - 1] . ' ' . date('Y', $ini + 6 * 86400);

describir('Ranking semanal de NecroSpace: las canciones con más flores de la semana, estilo Oricon.');
cabecera('Ranking semanal', 'cementerio', ['portada', 'zonas', 'cementerio', 'ranking']);
?>
<section class="rk-cabeza">
<p class="rk-sello" lang="ja">週間ランキング</p>
<h1>NecroSpace <span>Oricon</span></h1>
<p class="rk-semana">Semana del <?= e($rango) ?> · se actualiza con cada flor</p>
</section>
<section class="marco rk-marco" data-sombra>
<div class="marco-cuerpo">
<?php if (!$lista): ?>
<?= estado('vacio', 'Todavía no hay canciones en el ranking. Invoca una en Música y déjale flores.', '<a class="boton" href="cementerio.php#invocar">Ir a Música</a>') ?>
<?php else: ?>
<ol class="rk-lista"><?php foreach ($lista as $r) echo ranking_fila($r); ?></ol>
<p class="tenue rk-nota">Puntos = flores de esta semana × 5 + flores de siempre. ▲▼ comparan contra la semana pasada; NEW es lo que entró esta semana.</p>
<?php endif ?>
</div>
</section>
<?php pie();
