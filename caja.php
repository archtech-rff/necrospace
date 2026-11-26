<?php
// Caja: resumen de la compra y elección del método de pago (tarjeta, OXXO o SPEI).
// El cobro NO se hace en esta página: se continúa a la pasarela (pasarela.php), que en
// producción es la página de Mercado Pago o Stripe. Así el número de tarjeta nunca pasa
// por nuestro servidor; solo recibimos el aviso de que el pago se aprobó.
// Quien aprueba y entrega lo comprado es la base (pagar_prueba → confirmar_pago).
require __DIR__ . '/inc/vista.php';

$yo = exigir_sesion();
$id = (string) ($_GET['pago'] ?? '');
$pago = preg_match('/^[0-9a-f-]{36}$/', $id) ? sb_uno('pagos', ['select' => 'id,concepto,monto,obolos,estado', 'id' => 'eq.' . $id]) : null;

const METODOS = [
    'tarjeta' => ['Tarjeta de débito o crédito', 'Visa, Mastercard o American Express. Se aprueba al momento.'],
    'oxxo' => ['Efectivo en OXXO', 'Te damos una referencia y pagas en cualquier OXXO. Se acredita al pagar.'],
    'spei' => ['Transferencia SPEI', 'Desde la app de tu banco a una CLABE única para esta compra.'],
];

cabecera('Caja', 'relicario', ['portada', 'zonas', 'relicario']);
zona_cabeza('会計', 'Caja', 'Modo de prueba: no se cobra dinero real.');

if (!$pago) {
    echo estado('vacio', 'Este pago no existe o no es tuyo.', '<a class="boton boton-fantasma" href="pago.php">Ver precios</a>');
    pie();
    exit;
}
$que = $pago['concepto'] === 'suscripcion' ? 'Suscripción de vendedor (30 días)' : 'Paquete de ' . (int) $pago['obolos'] . ' óbolos';
?>
<div class="caja">
<section class="marco">
<h2 class="marco-titulo">Tu compra</h2>
<div class="marco-cuerpo">
<table class="detalles">
<tr><th scope="row">Concepto</th><td><?= e($que) ?></td></tr>
<tr><th scope="row">Total</th><td><strong><?= precio($pago['monto']) ?></strong></td></tr>
<tr><th scope="row">Estado</th><td><?= e(['pendiente' => 'Por pagar', 'aprobado' => 'Pagado', 'rechazado' => 'Rechazado', 'cancelado' => 'Cancelado'][$pago['estado']] ?? $pago['estado']) ?></td></tr>
</table>
<div class="caja-prueba">
<p><strong>Cómo protegemos tu pago</strong></p>
<ul class="caja-seguro">
<li>Pagas en la página de la pasarela, no en NecroSpace: tus datos bancarios nunca pasan por nuestro servidor.</li>
<li>El precio lo pone la base de datos, no tu navegador, y el pago solo se confirma desde el servidor.</li>
<li>Una sola pasarela con los tres métodos que más se usan en México: menos código, menos llaves y menos riesgo.</li>
</ul>
</div>
</div>
</section>

<section class="marco">
<h2 class="marco-titulo">¿Cómo quieres pagar?</h2>
<div class="marco-cuerpo">
<?php if ($pago['estado'] === 'pendiente'): ?>
<form method="get" action="pasarela.php" class="formulario metodos" data-recargar>
<input type="hidden" name="pago" value="<?= e($pago['id']) ?>">
<?php foreach (METODOS as $clave => [$nombre, $texto]): ?>
<label class="metodo"><input type="radio" name="metodo" value="<?= $clave ?>"<?= $clave === 'tarjeta' ? ' checked' : '' ?> required><span class="metodo-icono metodo-<?= $clave ?>" aria-hidden="true"></span><span><strong><?= e($nombre) ?></strong><br><span class="tenue"><?= e($texto) ?></span></span></label>
<?php endforeach ?>
<div><button type="submit" class="boton">Continuar al pago seguro</button></div>
<p class="tenue">En producción la pasarela es Mercado Pago (Checkout Pro). Hoy es una pasarela de prueba.</p>
</form>
<?php else: ?>
<?= estado('vacio', $pago['estado'] === 'aprobado' ? 'Este pago ya está aprobado.' : 'Este pago ya se cerró. Empieza otro.', '<a class="boton boton-fantasma" href="pago.php">Volver a precios</a>') ?>
<?php endif ?>
</div>
</section>
</div>
<?php pie();
