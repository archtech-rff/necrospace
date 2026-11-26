<?php
// PASARELA DE PRUEBA. En producción esta página NO existe en NecroSpace: es la página de
// Mercado Pago (o Stripe) a la que la caja manda a la persona. Aquí la simulamos para la
// demostración con sus mismos métodos: tarjeta (tarjetas de prueba), OXXO y SPEI.
// No se cobra dinero real; los datos de tarjeta solo se revisan (formato) y nunca se guardan.
// Al terminar, la "pasarela" avisa al servidor y la base confirma el pago (pagar_prueba → confirmar_pago).
require __DIR__ . '/inc/vista.php';

$yo = exigir_sesion();
$id = (string) ($_GET['pago'] ?? '');
$metodo = (string) ($_GET['metodo'] ?? 'tarjeta');
if (!in_array($metodo, ['tarjeta', 'oxxo', 'spei'], true)) $metodo = 'tarjeta';
$pago = preg_match('/^[0-9a-f-]{36}$/', $id) ? sb_uno('pagos', ['select' => 'id,concepto,monto,obolos,estado', 'id' => 'eq.' . $id]) : null;
if (!$pago || $pago['estado'] !== 'pendiente') redirigir('caja.php?pago=' . rawurlencode($id));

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

// Referencia OXXO y CLABE de prueba, siempre las mismas para este pago.
function digitos(string $semilla, int $n): string
{
    $h = '';
    for ($i = 0; strlen($h) < $n; $i++) $h .= sprintf('%u', crc32($semilla . $i));
    return substr($h, 0, $n);
}
$referencia = implode(' ', str_split(digitos('oxxo' . $pago['id'], 14), 4));
$clabe = '646180' . digitos('spei' . $pago['id'], 12);

// La pasarela responde: aprobado o rechazado. La base es quien entrega lo comprado.
function cerrar_pago(array $pago, bool $aprobado, string $como): never
{
    $resultado = null;
    $ok = intentar(function () use ($pago, $aprobado, &$resultado) {
        $resultado = sb_rpc('pagar_prueba', ['p_pago_id' => $pago['id'], 'p_aprobado' => $aprobado]);
    });
    if ($ok && !empty($resultado['ok'])) {
        aviso(($como ? $como . ': ' : '') . ($pago['concepto'] === 'suscripcion' ? 'pago aprobado. Ya eres vendedor por 30 días; abre tu puesto.' : 'pago aprobado. ' . (int) $pago['obolos'] . ' óbolos ya están en tu bolsa.'), 'exito');
        redirigir($pago['concepto'] === 'suscripcion' ? 'mi-tienda.php' : 'relicario.php');
    }
    if ($ok) aviso('La tarjeta fue rechazada (así responde la tarjeta de prueba de rechazo). No se hizo ningún cargo.', 'error');
    redirigir('pago.php');
}

if (es_post()) {
    $accion = campo('accion');
    $volver = 'pasarela.php?pago=' . rawurlencode($pago['id']) . '&metodo=' . $metodo;
    if ($accion === 'tarjeta') {
        $numero = preg_replace('/\D/', '', campo('numero'));
        $vence = campo('vence');
        $error = null;
        if (mb_strlen(campo('titular')) < 3) $error = 'Escribe el nombre como aparece en la tarjeta.';
        elseif (strlen($numero) !== 16 || !luhn_valido($numero)) $error = 'El número de tarjeta no es válido. Usa la tarjeta de prueba 4242 4242 4242 4242.';
        elseif (!preg_match('/^(0[1-9]|1[0-2])\/(\d{2})$/', $vence, $m) || (int) ('20' . $m[2] . $m[1]) < (int) date('Ym')) $error = 'La fecha de vencimiento debe ser futura, con el formato MM/AA.';
        elseif (!preg_match('/^\d{3,4}$/', campo('cvv'))) $error = 'El código de seguridad lleva 3 o 4 números.';
        elseif ($numero !== TARJETA_APRUEBA && $numero !== TARJETA_RECHAZA) $error = 'En modo de prueba solo funcionan las tarjetas de prueba.';
        if ($error) { aviso($error, 'error'); redirigir($volver); }
        cerrar_pago($pago, $numero === TARJETA_APRUEBA, 'Tarjeta');
    }
    if ($accion === 'oxxo') cerrar_pago($pago, true, 'OXXO');
    if ($accion === 'spei') cerrar_pago($pago, true, 'SPEI');
    redirigir($volver);
}

$que = $pago['concepto'] === 'suscripcion' ? 'Suscripción de vendedor (30 días)' : 'Paquete de ' . (int) $pago['obolos'] . ' óbolos';
cabecera('Pasarela de pago', 'relicario', ['portada', 'zonas', 'relicario']);
?>
<div class="pasarela">
<p class="pasarela-modo">MODO PRUEBA · simula la página de Mercado Pago · no se cobra dinero real</p>
<div class="pasarela-tarjeta">
<header class="pasarela-cabeza">
<span class="pasarela-candado" aria-hidden="true">🔒</span>
<div><p class="pasarela-comercio">Pagando a <strong>NecroSpace</strong></p><p class="pasarela-concepto"><?= e($que) ?></p></div>
<p class="pasarela-total"><?= precio($pago['monto']) ?></p>
</header>
<nav class="pasarela-metodos" aria-label="Método de pago">
<?php foreach (['tarjeta' => 'Tarjeta', 'oxxo' => 'OXXO', 'spei' => 'SPEI'] as $clave => $nombre): ?>
<a href="pasarela.php?pago=<?= e(rawurlencode($pago['id'])) ?>&amp;metodo=<?= $clave ?>"<?= $clave === $metodo ? ' aria-current="page"' : '' ?>><?= $nombre ?></a>
<?php endforeach ?>
</nav>

<?php if ($metodo === 'tarjeta'): ?>
<form method="post" class="pasarela-form" autocomplete="off" data-recargar>
<?= campo_sello() ?><input type="hidden" name="accion" value="tarjeta">
<label>Nombre en la tarjeta<input type="text" name="titular" maxlength="60" required autocomplete="off"></label>
<label>Número de tarjeta<input type="text" name="numero" inputmode="numeric" maxlength="19" required placeholder="4242 4242 4242 4242" autocomplete="off"></label>
<div class="pasarela-fila">
<label>Vence (MM/AA)<input type="text" name="vence" inputmode="numeric" maxlength="5" required placeholder="12/29" pattern="(0[1-9]|1[0-2])/[0-9]{2}" autocomplete="off"></label>
<label>CVV<input type="text" name="cvv" inputmode="numeric" maxlength="4" required placeholder="123" pattern="[0-9]{3,4}" autocomplete="off"></label>
</div>
<button type="submit" class="pasarela-boton">Pagar <?= precio($pago['monto']) ?></button>
<p class="pasarela-nota">Prueba: <code>4242 4242 4242 4242</code> se aprueba · <code>4000 0000 0000 0002</code> se rechaza. Cualquier fecha futura y CVV.</p>
</form>
<?php elseif ($metodo === 'oxxo'): ?>
<div class="pasarela-form">
<p>Muestra esta referencia en la caja de cualquier OXXO y paga en efectivo:</p>
<p class="pasarela-dato"><?= e($referencia) ?></p>
<p class="pasarela-nota">Monto exacto: <?= precio($pago['monto']) ?> · vence en 48 horas · OXXO cobra su propia comisión en tienda.</p>
<form method="post" data-recargar><?= campo_sello() ?><input type="hidden" name="accion" value="oxxo"><button type="submit" class="pasarela-boton">Simular pago en tienda</button></form>
</div>
<?php else: ?>
<div class="pasarela-form">
<p>Desde la app de tu banco, transfiere por SPEI a esta CLABE (es única para esta compra):</p>
<p class="pasarela-dato"><?= e(implode(' ', str_split($clabe, 3))) ?></p>
<p class="pasarela-nota">Banco: STP · Beneficiario: NecroSpace · Monto: <?= precio($pago['monto']) ?> · se acredita en minutos.</p>
<form method="post" data-recargar><?= campo_sello() ?><input type="hidden" name="accion" value="spei"><button type="submit" class="pasarela-boton">Simular transferencia recibida</button></form>
</div>
<?php endif ?>
<p class="pasarela-pie"><a href="caja.php?pago=<?= e(rawurlencode($pago['id'])) ?>">Cancelar y volver a NecroSpace</a></p>
</div>
</div>
<?php pie();
