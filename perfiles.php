<?php
// Perfiles: el directorio de la gente, como la página de "gente nueva" de MySpace pero
// en collage: cada perfil es un cheki pegado con cinta, con su marco, su banda y su honmei.
require __DIR__ . '/inc/vista.php';

$yo = yo();
$q = mb_strtolower(trim((string) ($_GET['q'] ?? '')));
$ciudad = trim((string) ($_GET['ciudad'] ?? ''));

$campos = 'nombre_visible,avatar_path,epitafio,honmei,banda_favorita,ciudad';
try {
    $filas = sb_leer('usuarios', ['select' => 'username,creado_en,perfiles(' . $campos . ',marco)', 'order' => 'creado_en.desc', 'limit' => 200]);
} catch (ErrorSupabase) {
    $filas = sb_leer('usuarios', ['select' => 'username,creado_en,perfiles(' . $campos . ')', 'order' => 'creado_en.desc', 'limit' => 200]);   // sin 08_marcos.sql
}
// estado tipo MSN (19_msn_y_ranking.sql); si falta, no se muestra
$estados = [];
try { foreach (sb_leer('usuarios', ['select' => 'username,perfiles(estado)', 'limit' => 200]) as $f) $estados[$f['username']] = (string) (($f['perfiles'][0] ?? $f['perfiles'] ?? [])['estado'] ?? ''); } catch (ErrorSupabase) {}
$gente = [];
foreach ($filas as $f) {
    $p = $f['perfiles'][0] ?? $f['perfiles'] ?? [];
    $gente[] = $p + ['username' => $f['username'], 'creado_en' => $f['creado_en'], 'estado' => $estados[$f['username']] ?? ''];
}
$ciudades = array_values(array_unique(array_filter(array_map(fn($g) => trim($g['ciudad'] ?? ''), $gente))));
sort($ciudades);
$filtrados = array_values(array_filter($gente, function ($g) use ($q, $ciudad) {
    if ($ciudad !== '' && trim($g['ciudad'] ?? '') !== $ciudad) return false;
    if ($q === '') return true;
    $texto = mb_strtolower(implode(' ', [$g['username'], $g['nombre_visible'] ?? '', $g['banda_favorita'] ?? '', $g['honmei'] ?? '']));
    return str_contains($texto, $q);
}));

$stickers = ['murcielago', 'rosa', 'cruz', 'mariposa', 'luna', 'estrella', 'corazon', 'lycoris', 'pluma', 'cadena'];

describir('Perfiles de NecroSpace: la gente de la escena visual kei en Latinoamérica, con su banda, su honmei y su ciudad.');
cabecera('Perfiles', 'criptas', ['cripta']);
zona_cabeza('名鑑', 'Perfiles', 'La gente de la escena: busca por nombre, banda, honmei o ciudad y entra a su perfil.');
?>
<form class="perfiles-buscar" method="get" action="perfiles.php" role="search">
<label class="visualmente-oculto" for="pq">Buscar</label>
<input type="search" id="pq" name="q" value="<?= e($q) ?>" placeholder="Nombre, banda u honmei: Plastic Tree, Ruki, Mana…">
<label class="visualmente-oculto" for="pc">Ciudad</label>
<select id="pc" name="ciudad"><option value="">Todas las ciudades</option>
<?php foreach ($ciudades as $c): ?><option<?= $c === $ciudad ? ' selected' : '' ?>><?= e($c) ?></option><?php endforeach ?>
</select>
<button type="submit" class="boton">Buscar</button>
<?php if ($yo): ?><a class="boton boton-fantasma" href="cripta.php?u=<?= rawurlencode($yo['username']) ?>">Mi perfil</a><?php else: ?><a class="boton boton-fantasma" href="entrar.php">Crear el mío</a><?php endif ?>
</form>

<?php if ($q === '' && $ciudad === '' && $gente): ?>
<section class="recien" aria-labelledby="recien-t">
<h2 id="recien-t">Recién llegados <span lang="ja">新入り</span></h2>
<div class="recien-fila">
<?php foreach (array_slice($gente, 0, 8) as $g): ?>
<a href="cripta.php?u=<?= rawurlencode($g['username']) ?>" title="<?= e($g['nombre_visible'] ?? $g['username']) ?>"><?= retrato($g, 'retrato-medio') ?><span><?= e($g['nombre_visible'] ?? $g['username']) ?></span></a>
<?php endforeach ?>
</div>
</section>
<?php endif ?>

<?php if (!$filtrados): ?>
<?= estado('vacio', $gente ? 'Nadie coincide con esa búsqueda. Prueba con otra banda o ciudad.' : 'Todavía no hay perfiles. Sé la primera alma.', '<a class="boton boton-fantasma" href="perfiles.php">Ver a todos</a>') ?>
<?php else: ?>
<ul class="collage" aria-label="Perfiles">
<?php foreach ($filtrados as $i => $g):
    $h = crc32($g['username']);
    $giro = (($h % 9) - 4) * 0.8;
    $sticker = $stickers[$h % count($stickers)];
    $grande = $i % 7 === 0; ?>
<li class="cheki<?= $grande ? ' cheki-grande' : '' ?>" style="--giro: <?= $giro ?>deg">
<a href="cripta.php?u=<?= rawurlencode($g['username']) ?>">
<span class="cheki-cinta" aria-hidden="true"></span>
<span class="cheki-foto"><?= con_marco(retrato($g, 'retrato-grande'), $g['marco'] ?? '') ?></span>
<span class="cheki-nombre"><?= e($g['nombre_visible'] ?? $g['username']) ?></span>
<span class="cheki-usuario">@<?= e($g['username']) ?></span>
<?php if (($g['banda_favorita'] ?? '') !== ''): ?><span class="cheki-dato">♪ <?= e($g['banda_favorita']) ?></span><?php endif ?>
<?php if (($g['honmei'] ?? '') !== ''): ?><span class="cheki-dato"><span lang="ja">最愛</span> <?= e($g['honmei']) ?></span><?php endif ?>
<?php if (($g['ciudad'] ?? '') !== ''): ?><span class="cheki-dato">✝ <?= e($g['ciudad']) ?></span><?php endif ?>
<?php if (($g['estado'] ?? '') !== ''): ?><span class="msn-estado cheki-estado"><?= e(mb_strimwidth($g['estado'], 0, 60, '…')) ?></span><?php endif ?>
<?php if (($g['epitafio'] ?? '') !== ''): ?><span class="cheki-nota">“<?= e(mb_strimwidth($g['epitafio'], 0, 70, '…')) ?>”</span><?php endif ?>
<img class="cheki-sticker" src="assets/stickers/<?= $sticker ?>.svg" alt="" width="44" height="44" loading="lazy">
</a>
</li>
<?php endforeach ?>
</ul>
<?php endif ?>
<?php pie();
