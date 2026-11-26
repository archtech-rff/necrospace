<?php
// Recibe el formulario de "Reportar".
require __DIR__ . '/inc/vista.php';

$yo = exigir_sesion();
if (es_post()) {
    intentar(function () {
        $motivo = campo('motivo');
        if (mb_strlen($motivo) < 3 || mb_strlen($motivo) > 500) throw new ErrorSupabase('Cuenta en pocas palabras qué está mal (de 3 a 500 caracteres).');
        try {
            sb_insertar('reportes', ['tipo' => campo('tipo'), 'objetivo_id' => campo('objetivo'), 'motivo' => $motivo], false);
        } catch (ErrorSupabase $error) {
            throw new ErrorSupabase($error->getMessage() === 'Eso ya existe.' ? 'Ya habías reportado esto. Un admin lo va a revisar.' : $error->getMessage());
        }
    }, 'Reporte enviado. Un admin lo va a revisar.');
}
redirigir(destino_seguro($_POST['volver'] ?? '', 'index.php'));
