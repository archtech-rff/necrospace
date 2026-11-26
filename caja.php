<?php
// Caja de pago en MODO DE PRUEBA.  caja.php?pago=<id>
// Se paga con una tarjeta de prueba; no se cobra dinero real. Los datos de la
// tarjeta solo se revisan aquí (formato) y nunca se guardan ni llegan a la base.
// Quien aprueba y entrega lo comprado es la base (pagar_prueba → confirmar_pago).
require __DIR__ . '/inc/vista.php';

$yo = exigir_sesion();
$id = (string) ($_GET['pago'] ?? '');
$pago = preg_match('/^[0-9a-f-]{36}$/', $id) ? sb_uno('pagos', ['select' => 'id,concepto,monto,obolos,estado', 'id' => 'eq.' . $id]) : null;

// Tarjetas de prueba (las mismas que usan las pasarelas en modo sandbox).
const TARJETA_APRUEBA = '4242424242424242';
const TARJETA_RECHAZA = '4000000000000002';

function luhn_valido(string $numero): bool
{
    $suma = 0;
    foreach (array_reverse(str_split($numero)) as $i => $d) {
        $d = (int) $d;
        if ($i % 2) { $d *= 2; if ($d > 9) $d -= 9; }
        $suma += $d;
    }
    return $suma % 10 === 0;
}

if ($pago && es_post() && campo('accion') === 'pagar') {
    $numero = preg_replace('/\D/', '', campo('numero'));
    $vence = campo('vence');
    $cvv = campo('cvv');
    $error = null;
    if (mb_strlen(campo('titular')) < 3) $error = 'Escribe el nombre como aparece en la tarjeta.';
    elseif (strlen($numero) !== 16 || !luhn_valido($numero)) $error = 'El número de tarjeta no es válido. Usa la tarjeta de prueba 4242 4242 4242 4242.';
    elseif (!preg_match('/^(0[1-9]|1[0-2])\/(\d{2})$/', $vence, $m) || (int) ('20' . $m[2] . $m[1]) < (int) date('Ym')) $error = 'La fecha de vencimiento debe ser futura, con el formato MM/AA.';
    elseif (!preg_match('/^\d{3,4}$/', $cvv)) $error = 'El código de seguridad lleva 3 o 4 números.';
    elseif ($numero !== TARJETA_APRUEBA && $numero !== TARJETA_RECHAZA) $error = 'En modo de prueba solo funcionan las tarjetas de prueba que aparecen abajo.';

    if ($error) {
        aviso($error, 'error');
        redirigir('caja.php?pago=' . rawurlencode($pago['id']));
    }
    $resultado = null;
    $ok = intentar(function () use ($pago, $numero, &$resultado) {
        $resultado = sb_rpc('pagar_prueba', ['p_pago_id' => $pago['id'], 'p_aprobado' => $numero === TARJETA_APRUEBA]);
    });
    if ($ok && !empty($resultado['ok'])) {
        aviso($pago['concepto'] === 'suscripcion' ? 'Pago aprobado: ya eres vendedor por 30 días. Abre tu puesto.' : 'Pago aprobado: ' . (int) $pago['obolos'] . ' óbolos ya están en tu bolsa.', 'exito');
        redirigir($pago['concepto'] === 'suscripcion' ? 'mi-tienda.php' : 'relicario.php');
    }
    if ($ok) aviso('La tarjeta fue rechazada (así responde la tarjeta de prueba de rechazo). No se hizo ningún cargo.', 'error');
    redirigir('pago.php');
}

cabecera('Caja', 'relicario', ['portada', 'zonas', 'relicario']);
zona_cabeza('会計', 'Caja', 'Modo de prueba: no se cobra dinero real.');

if (!$pago) {
    echo estado('vacio', 'Este pago no existe o no es tuyo.', '<a class="boton boton-fantasma" href="pago.php">Ver paquetes y suscripción</a>');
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
<p><strong>Tarjetas de prueba</strong></p>
<p>Se aprueba: <code>4242 4242 4242 4242</code></p>
<p>Se rechaza: <code>4000 0000 0000 0002</code></p>
<p class="tenue">Cualquier nombre, cualquier fecha futura (MM/AA) y cualquier código de 3 números.</p>
</div>
</div>
</section>

<section class="marco">
<h2 class="marco-titulo">Pagar con tarjeta</h2>
<div class="marco-cuerpo">
<?php if ($pago['estado'] === 'pendiente'): ?>
<form method="post" action="caja.php?pago=<?= e(rawurlencode($pago['id'])) ?>" class="formulario" autocomplete="off">
<?= campo_sello() ?><input type="hidden" name="accion" value="pagar">
<div class="campo"><label for="titular">Nombre en la tarjeta</label><input type="text" id="titular" name="titular" maxlength="60" required autocomplete="off"></div>
<div class="campo"><label for="numero">Número de tarjeta</label><input type="text" id="numero" name="numero" inputmode="numeric" maxlength="19" required placeholder="4242 4242 4242 4242" autocomplete="off"></div>
<div class="fila">
<div class="campo"><label for="vence">Vence (MM/AA)</label><input type="text" id="vence" name="vence" inputmode="numeric" maxlength="5" required placeholder="12/29" pattern="(0[1-9]|1[0-2])/[0-9]{2}" autocomplete="off"></div>
<div class="campo"><label for="cvv">Código</label><input type="text" id="cvv" name="cvv" inputmode="numeric" maxlength="4" required placeholder="123" pattern="[0-9]{3,4}" autocomplete="off"></div>
</div>
<div><button type="submit" class="boton">Pagar <?= precio($pago['monto']) ?></button></div>
<p class="tenue">Los datos de la tarjeta no se guardan.</p>
</form>
<?php else: ?>
<?= estado('vacio', $pago['estado'] === 'aprobado' ? 'Este pago ya está aprobado.' : 'Este pago ya se cerró. Empieza otro.', '<a class="boton boton-fantasma" href="pago.php">Volver a paquetes y suscripción</a>') ?>
<?php endif ?>
</div>
</section>
</div>
<?php pie();
