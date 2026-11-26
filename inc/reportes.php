<?php
// Botón "Reportar" que se pone en tumbas, hilos, respuestas, productos y tiendas.
// El formulario llega a reportar.php y el reporte lo revisa un admin en admin.php.
function boton_reportar(string $tipo, $id, string $volver): string
{
    if (!yo()) return '';
    return '<details class="reportar"><summary>Reportar</summary>'
        . '<form method="post" action="reportar.php" class="formulario">' . campo_sello()
        . '<input type="hidden" name="tipo" value="' . e($tipo) . '"><input type="hidden" name="objetivo" value="' . e($id) . '">'
        . '<input type="hidden" name="volver" value="' . e($volver) . '">'
        . '<label>¿Qué está mal? <input type="text" name="motivo" minlength="3" maxlength="500" required></label>'
        . '<div><button type="submit" class="boton boton-chico">Enviar reporte</button></div></form></details>';
}
