<?php
// Página que no existe.
require __DIR__ . '/inc/vista.php';

http_response_code(404);
cabecera('Callejón sin salida', '', ['portada']);
escena_zona('mausoleo', '迷子', 'Callejón sin salida', 'Esta página no existe o la enterraron hace tiempo.', ['nombre' => 'Aquí no hay nadie', 'sub' => '404']);
echo '<p class="centro"><a class="boton" href="index.php">Volver a la ciudad</a></p>';
pie();
