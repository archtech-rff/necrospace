<?php
// Mensajes que me llegaron y no he leído, para el aviso estilo MSN de js/msn.js.
//   avisos.php?inicio=1      → solo el id del último mensaje (para no anunciar lo viejo)
//   avisos.php?desde=345     → los que llegaron después de ese id
const YO_LIGERO = true;
require __DIR__ . '/inc/sesion.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
$yo = sb_configurado() ? yo() : null;
session_write_close();
if (!$yo) { http_response_code(401); echo '{}'; exit; }

try {
    if (!empty($_GET['inicio'])) {
        $u = sb_leer('mensajes', ['select' => 'id', 'order' => 'id.desc', 'limit' => 1]);
        echo json_encode(['ultimo' => (int) ($u[0]['id'] ?? 0)]);
        exit;
    }
    $filas = sb_leer('mensajes', [
        'select' => 'id,conversacion_id,contenido,autor:usuarios!mensajes_autor_id_fkey(username,perfiles(nombre_visible,avatar_path))',
        'autor_id' => 'neq.' . $yo['id'], 'leido_en' => 'is.null', 'id' => 'gt.' . (int) ($_GET['desde'] ?? 0),
        'order' => 'id.asc', 'limit' => 5,
    ]);
    echo json_encode(['mensajes' => array_map(function ($m) {
        $p = $m['autor']['perfiles'][0] ?? $m['autor']['perfiles'] ?? [];
        return ['id' => (int) $m['id'], 'con' => (int) $m['conversacion_id'], 'contenido' => mb_substr($m['contenido'], 0, 200),
            'nombre' => $p['nombre_visible'] ?? $m['autor']['username'] ?? 'Alguien', 'avatar_path' => $p['avatar_path'] ?? null];
    }, $filas)], JSON_UNESCAPED_UNICODE);
} catch (ErrorSupabase) {
    http_response_code(502);
    echo '{}';
}
