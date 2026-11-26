<?php
// Mensajes que llegaron después del último que ya se ve. Lo pregunta js/mensajes.js
// cada pocos segundos para que la conversación se actualice sola.
//   mensajes-nuevos.php?con=12&desde=345
require __DIR__ . '/inc/sesion.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$yo = sb_configurado() ? yo() : null;
$con = (int) ($_GET['con'] ?? 0);
if (!$yo || $con <= 0) {
    http_response_code(401);
    echo json_encode(['error' => 'Entra para ver tus mensajes.']);
    exit;
}
try {
    // RLS solo deja leer mensajes de conversaciones propias
    $nuevos = sb_leer('mensajes', ['select' => 'id,autor_id,contenido,creado_en', 'conversacion_id' => 'eq.' . $con, 'id' => 'gt.' . (int) ($_GET['desde'] ?? 0), 'order' => 'id.asc', 'limit' => 50]);
    if (array_filter($nuevos, fn($m) => $m['autor_id'] !== $yo['id'])) {
        sb_rpc('leer_conversacion', ['p_conversacion' => $con]);
        unset($_SESSION['pendientes']);
    }
    echo json_encode(['mensajes' => array_map(fn($m) => [
        'id' => (int) $m['id'], 'mio' => $m['autor_id'] === $yo['id'], 'contenido' => $m['contenido'], 'creado_en' => $m['creado_en'],
    ], $nuevos)], JSON_UNESCAPED_UNICODE);
} catch (ErrorSupabase $error) {
    http_response_code(502);
    echo json_encode(['error' => $error->getMessage()]);
}
