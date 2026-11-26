<?php
// Dibuja el código del captcha como PNG. Cada vez que se pide, se crea un código nuevo.
require __DIR__ . '/inc/sesion.php';
require __DIR__ . '/inc/captcha.php';

$codigo = captcha_nuevo((string) ($_GET['f'] ?? 'general'));
session_write_close();

header('Content-Type: image/png');
header('Cache-Control: no-store, max-age=0');
header('X-Robots-Tag: noindex');

$ancho = 200; $alto = 64;
$img = imagecreatetruecolor($ancho, $alto);
imagealphablending($img, true);
imagefilledrectangle($img, 0, 0, $ancho, $alto, imagecolorallocate($img, 18, 20, 22));

// fondo: puntos y rayas tenues para estorbar a los lectores automáticos
for ($i = 0; $i < 260; $i++) {
    $g = random_int(40, 90);
    imagesetpixel($img, random_int(0, $ancho - 1), random_int(0, $alto - 1), imagecolorallocate($img, $g, $g + 6, $g + 4));
}
for ($i = 0; $i < 6; $i++) {
    imagesetthickness($img, random_int(1, 2));
    imageline($img, random_int(0, $ancho), random_int(0, $alto), random_int(0, $ancho), random_int(0, $alto), imagecolorallocate($img, random_int(60, 110), random_int(50, 80), random_int(50, 80)));
}

// cada letra: se dibuja chica, se agranda, se gira y se pega con un poco de desorden
$x = 14;
foreach (str_split($codigo) as $letra) {
    $chica = imagecreatetruecolor(10, 16);
    $negro = imagecolorallocate($chica, 0, 0, 0);
    imagefilledrectangle($chica, 0, 0, 10, 16, $negro);
    imagecolortransparent($chica, $negro);
    $tonos = [[232, 224, 204], [127, 214, 208], [214, 120, 140], [220, 200, 150]];
    [$r, $g, $b] = $tonos[random_int(0, count($tonos) - 1)];
    imagestring($chica, 5, 0, 0, $letra, imagecolorallocate($chica, $r, $g, $b));

    $alta = random_int(40, 48);
    $grande = imagecreatetruecolor(28, $alta);
    imagefilledrectangle($grande, 0, 0, 28, $alta, imagecolorallocate($grande, 0, 0, 0));
    imagecolortransparent($grande, imagecolorallocate($grande, 0, 0, 0));
    imagecopyresized($grande, $chica, 0, 0, 0, 0, 28, $alta, 10, 16);
    $girada = imagerotate($grande, random_int(-28, 28), imagecolorallocate($grande, 0, 0, 0));
    imagecolortransparent($girada, imagecolorallocate($girada, 0, 0, 0));
    imagecopymerge($img, $girada, $x, random_int(0, max(0, $alto - imagesy($girada))), 0, 0, imagesx($girada), imagesy($girada), 100);
    $x += random_int(30, 36);
    imagedestroy($chica); imagedestroy($grande); imagedestroy($girada);
}

// una raya encima de las letras
imagesetthickness($img, 2);
imageline($img, 0, random_int(20, 44), $ancho, random_int(20, 44), imagecolorallocate($img, 150, 140, 120));

imagepng($img);
imagedestroy($img);
