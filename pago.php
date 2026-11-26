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

describir('Precios de NecroSpace: usar la red social es gratis; los vendedores pagan $' . (int) $precios['suscripcion_mxn'] . ' MXN al mes por su puesto y hay paquetes de óbolos desde $19 MXN.');
cabecera('Precios', 'relicario', ['portada', 'zonas', 'relicario']);
escena_zona('relicario', '対価', 'Precios', 'Usar NecroSpace es gratis. Solo cuesta tener un puesto o comprar óbolos.', ['reliquias' => []]);
?>
<section class="marco precios-resumen" data-sombra>
<h2 class="marco-titulo">Cuánto cuesta</h2>
<div class="marco-cuerpo">
<table class="tabla-precios">
<thead><tr><th scope="col">Plan</th><th scope="col">Precio</th><th scope="col">Qué incluye</th></tr></thead>
<tbody>
<tr><th scope="row">Fan</th><td><strong>Gratis</strong></td><td>Perfil con tu propio HTML y CSS, Comunidad, Música, Conciertos, Foro, Biblioteca, Susurros, mensajes, llamadas, salas de voz, bazar y stickers de la comunidad. Más <?= (int) $precios['obolos_bienvenida'] ?> óbolos de bienvenida.</td></tr>
<tr><th scope="row">Vendedor</th><td><strong><?= precio($precios['suscripcion_mxn']) ?></strong> cada <?= (int) $precios['suscripcion_dias'] ?> días</td><td>Un puesto propio en el Mercado con catálogo, fotos y pedidos. NecroSpace cobra <?= (int) $precios['comision_pct'] ?> % de cada venta.</td></tr>
<tr><th scope="row">Óbolos</th><td>Desde <strong><?= precio(min(array_column($precios['paquetes_obolos'], 'mxn'))) ?></strong></td><td>Moneda del sitio para temas, marcos e insignias de la Tienda de temas. También se ganan participando.</td></tr>
</tbody>
</table>
<p class="tenue">Por ahora los cobros se hacen en una caja de prueba (no se cobra dinero real). Los precios los fija la base de datos, no el navegador.</p>
</div>
</section>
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
