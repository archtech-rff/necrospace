<?php
// Cerrar sesión.
require __DIR__ . '/inc/vista.php';

if (es_post()) sesion_cerrar();
redirigir('index.php');
