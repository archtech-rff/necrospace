<?php
// Un hilo del Foro con sus respuestas.  hilo.php?id=<número>
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/reportes.php';

const CAPITULOS_NOMBRES = ['musica' => 'Música', 'conciertos' => 'Conciertos', 'estilo' => 'Estilo', 'videojuegos' => 'Videojuegos', 'aquelarre' => 'Comunidad'];

$yo = yo();
$id = (int) ($_GET['id'] ?? 0);
$aqui = 'hilo.php?id=' . $id;

$hilo = $id > 0 ? sb_uno('hilos', [
    'select' => 'id,capitulo,titulo,contenido,fijado,cerrado,creado_en,autor_id,autor:usuarios!hilos_autor_id_fkey(username,perfiles(nombre_visible,avatar_path))',
    'id' => 'eq.' . $id,
]) : null;

if (!$hilo) {
    http_response_code(404);
    cabecera('Página arrancada', 'grimorio', ['portada', 'zonas']);
    echo estado('vacio', 'Este hilo no existe. Tal vez arrancaron la página.', '<a class="boton boton-fantasma" href="grimorio.php">Volver al Foro</a>');
    pie();
    exit;
}

$esAdmin = $yo && $yo['rol'] === 'admin';

if (es_post()) {
    if (!$yo) redirigir('entrar.php?volver=' . rawurlencode($aqui) . '#entrar');
    switch (campo('accion')) {
        case 'responder':
            intentar(function () use ($id) {
                $contenido = campo('contenido');
                if ($contenido === '' || mb_strlen($contenido) > 5000) throw new ErrorSupabase('Tu respuesta lleva entre 1 y 5000 caracteres.');
                try {
                    sb_insertar('paginas', ['hilo_id' => $id, 'contenido' => $contenido]);
                } catch (ErrorSupabase $error) {
                    throw new ErrorSupabase($error->getMessage() === 'No tienes permiso para hacer eso.' ? 'Este hilo está cerrado.' : $error->getMessage());
                }
            }, 'Respuesta publicada.');
            break;
        case 'borrar-respuesta':
            intentar(function () {
                if (!sb_borrar('paginas', ['id' => 'eq.' . (int) campo('pagina')])) throw new ErrorSupabase('No puedes borrar esta respuesta.');
            }, 'Respuesta borrada.');
            break;
        case 'borrar-hilo':
            $ok = intentar(function () use ($id) {
                if (!sb_borrar('hilos', ['id' => 'eq.' . $id])) throw new ErrorSupabase('No puedes borrar este hilo.');
            }, 'Hilo borrado.');
            if ($ok) redirigir('grimorio.php?c=' . $hilo['capitulo']);
            break;
        case 'moderar':   // solo admin: la base lo revisa
            intentar(fn() => sb_rpc('moderar_hilo', ['p_hilo_id' => $id, 'p_fijado' => isset($_POST['fijado']), 'p_cerrado' => isset($_POST['cerrado'])]), 'Hilo actualizado.');
            break;
    }
    redirigir($aqui);
}

$paginas = sb_leer('paginas', [
    'select' => 'id,contenido,creado_en,autor_id,autor:usuarios!paginas_autor_id_fkey(username,perfiles(nombre_visible,avatar_path))',
    'hilo_id' => 'eq.' . $id,
    'order' => 'creado_en.asc',
    'limit' => 200,
]);
$autor = persona($hilo['autor']);

cabecera($hilo['titulo'], 'grimorio', ['portada', 'zonas', 'grimorio']);
escena_zona('grimorio', '掲示板', $hilo['titulo'], 'Una página del Foro, capítulo ' . (CAPITULOS_NOMBRES[$hilo['capitulo']] ?? $hilo['capitulo']) . '.', [], 'Toca el libro para leer.');
?>
<div class="libro" data-libro data-pagina="hilo">
<span class="vela libro-vela" aria-hidden="true" style="--alto:74px"><span class="llama" data-luz="0.9"></span><span class="mecha"></span><span class="cera"></span></span>
<a class="cinta cinta-volver" href="grimorio.php?c=<?= e($hilo['capitulo']) ?>" data-pasar="atras"><span>Volver al índice</span></a>

<article class="hoja hoja-izq hilo">
<header class="capitulo-cabeza">
<p class="capitulo-num"><?= $hilo['fijado'] ? 'Fijado · ' : '' ?><?= $hilo['cerrado'] ? 'Cerrado · ' : '' ?><?= fecha_relativa($hilo['creado_en']) ?></p>
<h2 class="capitulo-titulo"><?= e($hilo['titulo']) ?></h2>
<p class="capitulo-lema">Escrito por <?= enlace_cripta($autor) ?></p>
</header>
<p class="capitular"><?= parrafos($hilo['contenido']) ?></p>
<div class="fila">
<?php if ($yo && ($hilo['autor_id'] === $yo['id'] || $esAdmin)): ?>
<form method="post" data-confirmar="¿Borrar este hilo con todas sus respuestas?"><?= campo_sello() ?><input type="hidden" name="accion" value="borrar-hilo"><button type="submit" class="enlace">Borrar hilo</button></form>
<?php endif ?>
<?= boton_reportar('hilo', $id, $aqui) ?>
</div>
<?php if ($esAdmin): ?>
<form method="post" class="fila moderar"><?= campo_sello() ?><input type="hidden" name="accion" value="moderar">
<label class="casilla"><input type="checkbox" name="fijado"<?= $hilo['fijado'] ? ' checked' : '' ?>> Fijado</label>
<label class="casilla"><input type="checkbox" name="cerrado"<?= $hilo['cerrado'] ? ' checked' : '' ?>> Cerrado</label>
<button type="submit" class="boton boton-chico boton-fantasma">Guardar moderación</button></form>
<?php endif ?>
<p class="folio" aria-hidden="true">※</p>
</article>

<section class="hoja hoja-der">
<h2 class="rubrica"><?= count($paginas) ?> <?= count($paginas) === 1 ? 'respuesta' : 'respuestas' ?></h2>
<?php if (!$paginas): ?><p class="tenue">Nadie ha respondido. Escribe la primera respuesta.</p><?php endif ?>
<?php foreach ($paginas as $p): $quien = persona($p['autor']); ?>
<div class="pagina" id="r<?= (int) $p['id'] ?>">
<?= retrato($quien, 'retrato-chico') ?>
<div class="pagina-cuerpo">
<p class="firma-cabeza"><?= enlace_cripta($quien) ?><span class="tenue"><?= fecha_relativa($p['creado_en']) ?></span></p>
<p><?= parrafos($p['contenido']) ?></p>
<div class="fila">
<?php if ($yo && ($p['autor_id'] === $yo['id'] || $esAdmin)): ?>
<form method="post" data-confirmar="¿Borrar esta respuesta?"><?= campo_sello() ?><input type="hidden" name="accion" value="borrar-respuesta"><input type="hidden" name="pagina" value="<?= (int) $p['id'] ?>"><button type="submit" class="enlace">Borrar</button></form>
<?php endif ?>
<?= boton_reportar('pagina', $p['id'], $aqui) ?>
</div>
</div>
</div>
<?php endforeach ?>

<div class="escribir">
<?php if ($hilo['cerrado']): ?>
<p class="tenue">Este hilo está cerrado: ya no recibe respuestas.</p>
<?php elseif (!$yo): ?>
<p class="tenue"><a href="entrar.php?volver=<?= rawurlencode($aqui) ?>#entrar">Entra</a> para responder.</p>
<?php else: ?>
<form method="post" class="formulario">
<?= campo_sello() ?><input type="hidden" name="accion" value="responder">
<div class="campo"><label for="respuesta">Tu respuesta</label><textarea id="respuesta" name="contenido" rows="5" maxlength="5000" required></textarea></div>
<div><button type="submit" class="boton">Responder</button></div>
</form>
<?php endif ?>
</div>
<p class="folio" aria-hidden="true">※</p>
</section>
</div>
<?php pie(['grimorio', 'pluma']);
