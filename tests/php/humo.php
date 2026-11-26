<?php
// Prueba de humo: abre todas las páginas públicas del sitio YA CORRIENDO y revisa
// que respondan bien y sin errores de PHP. Sirve para probar local o ya publicado.
//
//   php tests/php/humo.php http://localhost/necropolis
//   php tests/php/humo.php https://tu-sitio.infinityfreeapp.com

$base = rtrim($argv[1] ?? 'http://localhost/necropolis', '/');
$paginas = [
    'index.php' => 200, 'aquelarre.php' => 200, 'eventos.php' => 200, 'cementerio.php' => 200,
    'grimorio.php' => 200, 'mercado.php' => 200, 'bazar.php' => 200, 'capilla.php' => 200,
    'relicario.php' => 200, 'entrar.php' => 200, 'oraculo.php' => 301, 'no-existe.php' => 404,
    'mensajes.php' => 303,                       // pide cuenta: manda a entrar
    'buscar-cancion.php?q=mizer' => 401,         // pide cuenta: responde JSON 401
    'inc/config.php' => 404,                     // los archivos internos no se ven desde fuera (Apache: .htaccess)
];
$malas = ['Fatal error', 'Warning:', 'Notice:', 'Deprecated:', 'Parse error', 'Uncaught'];

$bien = 0;
foreach ($paginas as $pagina => $esperado) {
    $c = curl_init("$base/$pagina");
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => false, CURLOPT_TIMEOUT => 20]);
    $html = (string) curl_exec($c);
    $codigo = curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    curl_close($c);
    $problemas = [];
    $equivale = ($esperado === 303 && $codigo === 302)
        || ($esperado === 404 && $codigo === 403)
        || ($esperado === 404 && str_starts_with($pagina, 'inc/') && $codigo === 200 && trim($html) === '');   // php -S no lee .htaccess, pero no muestra nada
    if ($codigo !== $esperado && !$equivale) $problemas[] = "respondió $codigo (esperaba $esperado)";
    foreach ($malas as $m) if (str_contains($html, $m)) $problemas[] = "tiene \"$m\"";
    if ($codigo === 200 && !$equivale && !str_contains($html, '</html>')) $problemas[] = 'la página quedó cortada';
    if ($problemas) {
        echo "  ✘ $pagina — " . implode(', ', $problemas) . "\n";
    } else {
        echo "  ✔ $pagina ($codigo)\n";
        $bien++;
    }
}
$total = count($paginas);
echo "\n$bien de $total páginas bien.\n";
exit($bien === $total ? 0 : 1);
