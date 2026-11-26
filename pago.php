<?php
// Lo que se paga con dinero: la suscripción de vendedor y los paquetes de óbolos.
// Los precios los dicta la base de datos (función precios()), no esta página.
require __DIR__ . '/inc/vista.php';

$yo = yo();
$precios = sb_rpc('precios');

// Comprar: se crea el pago pendiente en la base (ella pone el precio) y se va a la caja.
if (es_post() && campo('accion') === 'comprar') {
    if (!$yo) redirigir('entrar.php?volver=pago.php#entrar');
    $pagoId = null;
    $ok = intentar(function () use (&$pagoId) {
        $concepto = campo('concepto') === 'suscripcion' ? 'suscripcion' : 'obolos';
        $pagoId = sb_rpc('iniciar_pago', ['p_concepto' => $concepto, 'p_paquete' => $concepto === 'obolos' ? campo('paquete') : null]);
        if (!is_string($pagoId) || $pagoId === '') throw new ErrorSupabase('No se pudo empezar el pago. Intenta otra vez.');
    });
    redirigir($ok ? 'caja.php?pago=' . rawurlencode($pagoId) : 'pago.php');
}

cabecera('Óbolos y suscripción', 'relicario', ['portada', 'zonas', 'relicario']);
escena_zona('relicario', '対価', 'Óbolos y suscripción', 'Lo único que cuesta dinero en la ciudad.', ['reliquias' => []]);
?>
<section class="marco" data-sombra>
<h2 class="marco-titulo">Paquetes de óbolos</h2>
<div class="marco-cuerpo">
<p class="tenue">Los óbolos se cambian por reliquias en la <a href="relicario.php">Tienda de temas</a>.</p>
<div class="relicario-sala"><div class="reliquias">
<?php foreach ($precios['paquetes_obolos'] as $paquete): ?>
<article class="reliquia">
<span class="sello" aria-hidden="true">◉</span>
<h3><?= e($paquete['nombre']) ?></h3>
<p class="contador"><?= (int) $paquete['obolos'] ?></p>
<p class="reliquia-precio"><?= precio($paquete['mxn']) ?></p>
<form method="post" action="pago.php"><?= campo_sello() ?><input type="hidden" name="accion" value="comprar"><input type="hidden" name="concepto" value="obolos"><input type="hidden" name="paquete" value="<?= e($paquete['id']) ?>"><button type="submit" class="boton boton-chico">Comprar</button></form>
</article>
<?php endforeach ?>
</div></div>
</div>
</section>

<section class="marco" data-sombra>
<h2 class="marco-titulo">Suscripción de vendedor</h2>
<div class="marco-cuerpo">
<p class="contador dinero"><?= precio($precios['suscripcion_mxn']) ?></p>
<p>Cada <?= (int) $precios['suscripcion_dias'] ?> días. Te deja abrir un puesto en el Mercado y vender ahí.</p>
<p class="tenue">NecroSpace se queda con el <?= (int) $precios['comision_pct'] ?> % de cada venta.</p>
<?php if ($yo && $yo['es_vendedor']): ?>
<p>Tu suscripción está vigente hasta el <?= e(date('d/m/Y', strtotime($yo['suscripcion_fin']))) ?>. <a href="mi-tienda.php">Ir a mi puesto</a></p>
<form method="post" action="pago.php"><?= campo_sello() ?><input type="hidden" name="accion" value="comprar"><input type="hidden" name="concepto" value="suscripcion"><button type="submit" class="boton boton-fantasma">Renovar 30 días más</button></form>
<?php elseif ($yo): ?>
<form method="post" action="pago.php"><?= campo_sello() ?><input type="hidden" name="accion" value="comprar"><input type="hidden" name="concepto" value="suscripcion"><button type="submit" class="boton">Hacerme vendedor</button></form>
<?php else: ?>
<p><a class="boton" href="entrar.php?volver=pago.php#entrar">Entra para hacerte vendedor</a></p>
<?php endif ?>
</div>
</section>

<p class="centro tenue">Los pagos están en <strong>modo de prueba</strong>: se usa una tarjeta de prueba y no se cobra dinero real.</p>
<?php pie();
