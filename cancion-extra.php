<?php
// Datos extra de una canción invocada, en JSON. Los pide js/tumba.js después de que
// la página ya cargó, para no hacerla esperar.   cancion-extra.php?id=<tumba>
require __DIR__ . '/inc/sesion.php';
require __DIR__ . '/inc/musica.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: private, max-age=3600');

$id = (int) ($_GET['id'] ?? 0);
if ($id <= 0 || !sb_configurado()) { http_response_code(404); echo '{}'; exit; }

// se guarda en la sesión: volver a la misma canción no repite las consultas
$cache = $_SESSION['cancion_extra'] ?? [];
if (!isset($cache[$id])) {
    try {
        $t = sb_uno('tumbas', ['select' => 'deezer_id,titulo,artista', 'id' => 'eq.' . $id]);
    } catch (ErrorSupabase) {
        $t = null;
    }
    if (!$t) { http_response_code(404); echo '{}'; exit; }
    session_write_close();   // que la sesión no se quede bloqueada mientras contestan las APIs
    $cache[$id] = cancion_extra((int) $t['deezer_id'], $t['titulo'], $t['artista']);
    @session_start();
    $_SESSION['cancion_extra'] = array_slice($cache, -20, null, true);
}
echo json_encode($cache[$id], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
