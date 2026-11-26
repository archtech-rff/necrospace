<?php
// Tienda de temas: lo que se compra con óbolos. Temas para el perfil, insignias y velas que duran más.
require __DIR__ . '/inc/vista.php';

$yo = yo();

if (es_post()) {
    if (!$yo) redirigir('entrar.php?volver=relicario.php#entrar');
    $id = (int) campo('reliquia');
    switch (campo('accion')) {
        case 'comprar':
            intentar(fn() => sb_rpc('comprar_reliquia', ['p_reliquia_id' => $id]), 'Reliquia conseguida. Ya es tuya.');
            break;
        case 'equipar':   // tipo: 'tema' o 'insignia'
            intentar(fn() => sb_rpc('equipar_reliquia', ['p_tipo' => campo('tipo'), 'p_reliquia_id' => $id]), 'Puesta en tu perfil.');
            break;
        case 'quitar':
            intentar(fn() => sb_rpc('equipar_reliquia', ['p_tipo' => campo('tipo'), 'p_reliquia_id' => null]), 'Quitada de tu perfil.');
            break;
    }
    redirigir('relicario.php');
}

$reliquias = sb_leer('reliquias', ['select' => 'id,slug,nombre,descripcion,tipo,precio_obolos,datos', 'activa' => 'eq.true', 'order' => 'precio_obolos.asc,id.asc']);
$mias = [];
$puesto = ['tema' => null, 'insignia' => null];
if ($yo) {
    $mias = array_column(sb_leer('inventario', ['select' => 'reliquia_id', 'usuario_id' => 'eq.' . $yo['id']]), 'reliquia_id');
    $perfil = sb_uno('perfiles', ['select' => 'tema_id,insignia_id', 'usuario_id' => 'eq.' . $yo['id']]);
    $puesto = ['tema' => $perfil['tema_id'] ?? null, 'insignia' => $perfil['insignia_id'] ?? null];
}

$secciones = [
    'tema' => ['Temas de perfil', 'Cambian todos los colores de tu perfil.'],
    'insignia' => ['Insignias', 'Aparecen bajo tu nombre.'],
    'vela' => ['Velas', 'Para confesiones que tardan más en apagarse.'],
];

cabecera('Tienda de temas', 'relicario', ['portada', 'zonas', 'relicario']);
// La escena muestra hasta siete reliquias: primero las que ya tienes.
$enVitrina = $reliquias;
usort($enVitrina, fn($a, $b) => (int) in_array($b['id'], $mias, true) <=> (int) in_array($a['id'], $mias, true));
$enVitrina = array_map(fn($r) => ['id' => $r['id'], 'tipo' => $r['tipo'], 'colores' => array_values(array_filter($r['datos']['vars'] ?? [], 'es_color')), 'color' => $r['datos']['color'] ?? null], array_slice($enVitrina, 0, 7));
escena_zona('relicario', '装飾', 'Tienda de temas', 'Cambia tus óbolos por reliquias: temas para tu perfil, insignias y velas que duran más.', ['reliquias' => $enVitrina], 'Toca una vitrina para ver esa reliquia.');
?>
<section class="marco bolsa" data-sombra>
<h2 class="marco-titulo">Tu bolsa</h2>
<div class="marco-cuerpo">
<?php if ($yo): ?>
<div class="relicario-bolsa"><span class="monedas" aria-hidden="true"><i></i><i></i><i></i></span><div><p class="contador"><?= (int) $yo['obolos'] ?></p>
<p class="tenue">óbolos. <a href="pago.php">Conseguir más</a></p></div></div>
<?php else: ?>
<p>Al crear tu perfil recibes 50 óbolos de bienvenida.</p>
<p><a class="boton" href="entrar.php?volver=relicario.php">Crear mi perfil</a></p>
<?php endif ?>
</div>
</section>

<div class="relicario-sala">
<?php foreach ($secciones as $tipo => [$titulo, $texto]): ?>
<section class="marco" data-sombra>
<h2 class="marco-titulo"><?= $titulo ?></h2>
<div class="marco-cuerpo">
<p class="tenue"><?= $texto ?></p>
<div class="reliquias">
<?php foreach ($reliquias as $r): if ($r['tipo'] !== $tipo) continue;
    $gratis = (int) $r['precio_obolos'] === 0;
    $tengo = $gratis || in_array($r['id'], $mias, true);
    $esPuesta = $tipo !== 'vela' && $puesto[$tipo] === $r['id'];
    $vars = $r['datos']['vars'] ?? []; ?>
<article class="reliquia<?= $esPuesta ? ' reliquia-puesta' : '' ?>" id="reliquia-<?= (int) $r['id'] ?>">
<?php if ($tipo === 'tema'): ?>
<span class="muestra" aria-hidden="true"><?php foreach (['--fondo', '--superficie', '--acento', '--acento-vivo', '--texto'] as $v): ?><i style="background:<?= es_color($vars[$v] ?? null) ? $vars[$v] : 'var(' . $v . ')' ?>"></i><?php endforeach ?></span>
<?php elseif ($tipo === 'vela'): ?>
<span class="vela" aria-hidden="true" style="--alto:54px;<?= es_color($r['datos']['color'] ?? null) ? '--cera:' . $r['datos']['color'] . ';' : '' ?><?= es_color($r['datos']['llama'] ?? null) ? '--llama-color:' . $r['datos']['llama'] . ';' : '' ?>"><span class="llama" data-luz="0.5"></span><span class="mecha"></span><span class="cera"></span></span>
<?php else: ?>
<span class="sello" aria-hidden="true">✠</span>
<?php endif ?>
<h3><?= e($r['nombre']) ?></h3>
<p class="tenue"><?= e($r['descripcion']) ?></p>
<p class="reliquia-precio"><?= $gratis ? 'Gratis' : (int) $r['precio_obolos'] . ' óbolos' ?><?= $tengo && !$gratis ? ' · ya es tuya' : '' ?></p>
<?php if (!$yo): ?>
<?php elseif (!$tengo && $yo['obolos'] < $r['precio_obolos']): ?>
<p class="tenue">Te faltan <?= (int) $r['precio_obolos'] - (int) $yo['obolos'] ?> óbolos.</p>
<?php elseif (!$tengo): ?>
<form method="post" data-confirmar="¿Cambiar <?= (int) $r['precio_obolos'] ?> óbolos por <?= e($r['nombre']) ?>?"><?= campo_sello() ?><input type="hidden" name="accion" value="comprar"><input type="hidden" name="reliquia" value="<?= (int) $r['id'] ?>"><button type="submit" class="boton boton-chico">Conseguir</button></form>
<?php elseif ($tipo === 'vela'): ?>
<a class="boton boton-chico boton-fantasma" href="capilla.php">Usarla en Confesiones</a>
<?php elseif ($esPuesta): ?>
<form method="post"><?= campo_sello() ?><input type="hidden" name="accion" value="quitar"><input type="hidden" name="tipo" value="<?= $tipo ?>"><button type="submit" class="boton boton-chico boton-fantasma">Quitar de mi perfil</button></form>
<?php else: ?>
<form method="post"><?= campo_sello() ?><input type="hidden" name="accion" value="equipar"><input type="hidden" name="tipo" value="<?= $tipo ?>"><input type="hidden" name="reliquia" value="<?= (int) $r['id'] ?>"><button type="submit" class="boton boton-chico">Poner en mi perfil</button></form>
<?php endif ?>
</article>
<?php endforeach ?>
</div>
</div>
</section>
<?php endforeach ?>
</div>
<?php pie();
