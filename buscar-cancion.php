<?php
// Búsqueda en vivo: el buscador de Hechicería pregunta aquí mientras escribes
// y recibe la lista en JSON, sin recargar la página.   buscar-cancion.php?q=texto
require __DIR__ . '/inc/sesion.php';
require __DIR__ . '/inc/musica.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

if (!sb_configurado() || !yo()) {
    http_response_code(401);
    echo json_encode(['error' => 'Entra para invocar canciones.']);
    exit;
}
$q = trim((string) ($_GET['q'] ?? ''));
if (mb_strlen($q) < 2 || mb_strlen($q) > 80) {
    echo json_encode(['canciones' => []]);
    exit;
}
$canciones = array_map(fn($c) => [
    'deezer_id' => $c['deezer_id'],
    'titulo' => $c['titulo'],
    'artista' => $c['artista'],
    'album' => $c['album'],
    'portada' => $c['portada_url'],
    'muestra' => $c['muestra'],
], deezer_buscar($q));
echo json_encode(['canciones' => $canciones], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
