<?php
// Foro: el foro. Cada capítulo junta los hilos de un tema.
require __DIR__ . '/inc/vista.php';

const CAPITULOS = [
    'musica' => ['Música', '音楽', 'Discos, bandas y descubrimientos.'],
    'conciertos' => ['Conciertos', '公演', 'Tocadas, lives y quién va.'],
    'estilo' => ['Estilo', '装い', 'Ropa, maquillaje y peinados.'],
    'videojuegos' => ['Videojuegos', '遊戯', 'Lo que estás jugando.'],
    'aquelarre' => ['Comunidad', '集会', 'Todo lo demás: preséntate y platica.'],
];

$yo = yo();
$capitulo = isset(CAPITULOS[$_GET['c'] ?? '']) ? $_GET['c'] : 'musica';

if (es_post() && campo('accion') === 'abrir') {
    if (!$yo) redirigir('entrar.php?volver=grimorio.php#entrar');
    $nuevo = null;
    $donde = isset(CAPITULOS[campo('capitulo')]) ? campo('capitulo') : 'musica';
    $ok = intentar(function () use (&$nuevo, $donde) {
        $titulo = campo('titulo');
        $contenido = campo('contenido');
        if (mb_strlen($titulo) < 3 || mb_strlen($titulo) > 120) throw new ErrorSupabase('El título lleva entre 3 y 120 caracteres.');
        if ($contenido === '' || mb_strlen($contenido) > 5000) throw new ErrorSupabase('Escribe algo en tu hilo (hasta 5000 caracteres).');
        $nuevo = sb_insertar('hilos', ['capitulo' => $donde, 'titulo' => $titulo, 'contenido' => $contenido])[0] ?? null;
    }, 'Hilo abierto.');
    redirigir($ok && $nuevo ? 'hilo.php?id=' . $nuevo['id'] : 'grimorio.php?c=' . $donde);
}

$hilos = sb_leer('hilos', [
    'select' => 'id,titulo,fijado,cerrado,paginas_count,ultima_actividad,autor:usuarios!hilos_autor_id_fkey(username,perfiles(nombre_visible,avatar_path))',
    'capitulo' => 'eq.' . $capitulo,
    'order' => 'fijado.desc,ultima_actividad.desc',
    'limit' => 50,
]);
[$nombre, $jp, $texto] = CAPITULOS[$capitulo];

$orden = array_keys(CAPITULOS);
$numero = array_search($capitulo, $orden, true);          // 0, 1, 2… para saber hacia dónde pasa la hoja
$romanos = ['I', 'II', 'III', 'IV', 'V'];

cabecera('Foro', 'grimorio', ['portada', 'zonas', 'grimorio']);
escena_zona('grimorio', '掲示板', 'Foro', 'El libro donde todos escriben. Elige un capítulo y pasa la hoja.', ['capitulos' => array_column(CAPITULOS, 0)], 'Toca el libro para abrirlo.');
?>
<div class="libro" data-libro data-pagina="<?= $numero ?>">
<span class="vela libro-vela" aria-hidden="true" style="--alto:74px"><span class="llama" data-luz="0.9"></span><span class="mecha"></span><span class="cera"></span></span>
<span class="cinta" aria-hidden="true"></span>

<section class="hoja hoja-izq">
<header class="portadilla">
<span class="jp" aria-hidden="true">掲示板</span>
<p class="portadilla-titulo">Foro</p>
<p>El libro donde todos escriben.</p>
</header>

<nav class="indice" aria-label="Capítulos">
<h2 class="rubrica">Índice</h2>
<ol>
<?php foreach ($orden as $n => $id): [$nom, $j] = CAPITULOS[$id]; ?>
<li><a href="grimorio.php?c=<?= $id ?>" data-pasar="<?= $n ?>"<?= $id === $capitulo ? ' aria-current="page"' : '' ?>><span class="indice-num"><?= $romanos[$n] ?></span><span class="indice-nombre"><?= $nom ?></span><span class="indice-puntos" aria-hidden="true"></span><span class="jp" aria-hidden="true"><?= $j ?></span></a></li>
<?php endforeach ?>
</ol>
</nav>

<details class="escribir" id="abrir" open>
<summary class="rubrica">Escribir una página nueva</summary>
<?php if (!$yo): ?>
<p class="tenue"><a href="entrar.php?volver=<?= rawurlencode('grimorio.php?c=' . $capitulo) ?>#entrar">Entra</a> para escribir en el libro.</p>
<?php else: ?>
<form method="post" class="formulario">
<?= campo_sello() ?><input type="hidden" name="accion" value="abrir">
<div class="campo"><label for="capitulo">Capítulo</label><select id="capitulo" name="capitulo">
<?php foreach (CAPITULOS as $id => [$n]): ?><option value="<?= $id ?>"<?= $id === $capitulo ? ' selected' : '' ?>><?= $n ?></option><?php endforeach ?>
</select></div>
<div class="campo"><label for="titulo">Título</label><input type="text" id="titulo" name="titulo" minlength="3" maxlength="120" required></div>
<div class="campo"><label for="escrito">Qué quieres decir</label><textarea id="escrito" name="contenido" rows="6" maxlength="5000" required></textarea></div>
<div><button type="submit" class="boton">Abrir hilo</button></div>
</form>
<?php endif ?>
</details>
<p class="folio" aria-hidden="true"><?= mb_strtolower($romanos[$numero]) ?></p>
</section>

<section class="hoja hoja-der">
<header class="capitulo-cabeza">
<p class="capitulo-num">Capítulo <?= $romanos[$numero] ?> · <span class="jp" aria-hidden="true"><?= $jp ?></span></p>
<h2 class="capitulo-titulo"><?= $nombre ?></h2>
<p class="capitulo-lema"><?= $texto ?></p>
</header>
<?php if (!$hilos): ?>
<p class="capitular">Este capítulo sigue en blanco. Ninguna pluma lo ha tocado todavía: abre el primer hilo desde la página de al lado.</p>
<?php else: ?>
<ul class="hilos">
<?php foreach ($hilos as $h): $autor = persona($h['autor']); ?>
<li class="hilo-fila<?= $h['fijado'] ? ' hilo-fijado' : '' ?>">
<div class="hilo-datos">
<a class="hilo-titulo" href="hilo.php?id=<?= (int) $h['id'] ?>" data-pasar="adelante"><?= e($h['titulo']) ?></a>
<span class="tenue"><?= $h['fijado'] ? 'Fijado · ' : '' ?><?= $h['cerrado'] ? 'Cerrado · ' : '' ?>por <?= e($autor['nombre_visible'] ?? $autor['username']) ?> · <?= fecha_relativa($h['ultima_actividad']) ?></span>
</div>
<span class="hilo-cuenta" title="<?= (int) $h['paginas_count'] ?> <?= $h['paginas_count'] == 1 ? 'respuesta' : 'respuestas' ?>"><?= (int) $h['paginas_count'] ?><span class="tenue"><?= $h['paginas_count'] == 1 ? 'respuesta' : 'respuestas' ?></span></span>
</li>
<?php endforeach ?>
</ul>
<?php endif ?>
<p class="folio" aria-hidden="true"><?= mb_strtolower($romanos[$numero]) ?>'</p>
</section>
</div>
<?php pie(['grimorio', 'pluma']);
