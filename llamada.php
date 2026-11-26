<?php
// Llamadas entre dos personas que se escriben. Contesta JSON para js/timbre.js.
//   GET  llamada.php?entrante=1          ¿alguien me llama?
//   GET  llamada.php?ver=<id>            ¿ya contestaron? (para quien llama)
//   POST accion=llamar&con=<id>&video=0|1
//   POST accion=estado&id=<id>&estado=en_curso|rechazada|terminada
require __DIR__ . '/inc/sesion.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function responder_json(int $codigo, array $datos): never
{
    http_response_code($codigo);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if (!sb_configurado() || !sesion_token()) responder_json(401, ['error' => 'Entra para llamar.']);
// no se necesita esperar a la sesión mientras contesta la base
$sello = sello();
$token = sesion_token();
session_write_close();

try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        if (isset($_GET['entrante'])) responder_json(200, ['llamada' => sb_rpc('llamada_entrante') ?: null]);
        if (isset($_GET['ver'])) {
            $id = (string) $_GET['ver'];
            if (!preg_match('/^[0-9a-f-]{36}$/', $id)) responder_json(422, ['error' => 'Llamada no válida.']);
            responder_json(200, sb_rpc('llamada_ver', ['p_llamada' => $id]) ?: ['estado' => 'terminada']);
        }
        responder_json(404, ['error' => 'No existe.']);
    }
    if (!hash_equals($sello, (string) ($_POST['sello'] ?? ''))) responder_json(400, ['error' => 'Tu sesión caducó. Recarga la página.']);
    switch ($_POST['accion'] ?? '') {
        case 'llamar':
            responder_json(200, sb_rpc('llamar', ['p_conversacion' => (int) ($_POST['con'] ?? 0), 'p_video' => ($_POST['video'] ?? '0') === '1']));
        case 'estado':
            $id = (string) ($_POST['id'] ?? '');
            $estado = (string) ($_POST['estado'] ?? '');
            if (!preg_match('/^[0-9a-f-]{36}$/', $id)) responder_json(422, ['error' => 'Llamada no válida.']);
            responder_json(200, sb_rpc('llamada_estado', ['p_llamada' => $id, 'p_estado' => $estado]));
    }
    responder_json(404, ['error' => 'No existe.']);
} catch (ErrorSupabase $error) {
    responder_json($error->getCode() === 401 ? 401 : 422, ['error' => $error->getMessage()]);
}
