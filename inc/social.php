<?php
// Piezas de lo social: el feed (Comunidad), el bazar de fans y las notificaciones.

const TIPOS_ANUNCIO = ['vendo' => 'Vendo', 'cambio' => 'Cambio', 'busco' => 'Busco'];
const CATEGORIAS_BAZAR = ['cheki' => 'Cheki', 'cd' => 'CD y discos', 'merch' => 'Merch', 'ropa' => 'Ropa y J-fashion', 'revista' => 'Revistas y fotolibros', 'otros' => 'Otros'];
const CAPITULOS_NOMBRE = ['musica' => 'Música', 'conciertos' => 'Conciertos', 'estilo' => 'Estilo', 'videojuegos' => 'Videojuegos', 'aquelarre' => 'Comunidad'];

// Cabecera de una entrada del feed: retrato, nombre y hace cuánto.
function quien_cuando(array $a, string $accion = ''): string
{
    $p = ['username' => $a['username'], 'nombre_visible' => $a['nombre_visible'], 'avatar_path' => $a['avatar_path']];
    return '<header class="entrada-cabeza"><a href="cripta.php?u=' . rawurlencode($a['username']) . '">' . retrato($p, 'retrato-chico') . '</a>'
        . '<p>' . enlace_cripta($p) . ($accion !== '' ? ' <span class="tenue">' . $accion . '</span>' : '')
        . '<br><span class="tenue entrada-cuando">' . fecha_relativa($a['creado_en']) . '</span></p></header>';
}

// Una entrada de actividad que no es publicación (canción, evento, anuncio, hilo).
function entrada_actividad(array $a): string
{
    switch ($a['tipo']) {
        case 'cancion':
            return '<article class="entrada entrada-mini">' . quien_cuando($a, 'invocó una canción')
                . '<a class="entrada-tarjeta" href="tumba.php?id=' . (int) $a['id'] . '">' . funda($a['imagen_path'] ?: null, $a['texto'], $a['extra'], 'funda-chica')
                . '<span><strong>' . e($a['texto']) . '</strong><span class="tenue">' . e($a['extra']) . '</span></span></a></article>';
        case 'evento':
            $verbo = $a['imagen_path'] === 'voy' ? 'va a ver a' : 'tiene en la mira a';
            return '<article class="entrada entrada-mini">' . quien_cuando($a, $verbo)
                . '<a class="entrada-tarjeta entrada-evento" href="evento.php?id=' . (int) $a['id'] . '"><span class="entrada-icono" aria-hidden="true">公演</span>'
                . '<span><strong>' . e($a['texto']) . '</strong><span class="tenue">' . e($a['extra']) . '</span></span></a></article>';
        case 'anuncio':
            $img = url_publica($a['imagen_path']) ?: 'assets/sin-foto.svg';
            return '<article class="entrada entrada-mini">' . quien_cuando($a, 'publicó en el bazar')
                . '<a class="entrada-tarjeta" href="anuncio.php?id=' . (int) $a['id'] . '"><img src="' . e($img) . '" alt="" width="56" height="56" loading="lazy">'
                . '<span><strong><span class="tipo-anuncio tipo-' . e($a['extra']) . '">' . e(TIPOS_ANUNCIO[$a['extra']] ?? '') . '</span> ' . e($a['texto']) . '</strong></span></a></article>';
        case 'hilo':
            return '<article class="entrada entrada-mini">' . quien_cuando($a, 'abrió un hilo en el Foro')
                . '<a class="entrada-tarjeta" href="hilo.php?id=' . (int) $a['id'] . '"><span class="entrada-icono" aria-hidden="true">書</span>'
                . '<span><strong>' . e($a['texto']) . '</strong><span class="tenue">' . e(CAPITULOS_NOMBRE[$a['extra']] ?? '') . ' · ' . (int) $a['cuenta'] . ' respuestas</span></span></a></article>';
    }
    return '';
}

// Pinta una lista de actividad; varias canciones seguidas de la misma persona van juntas.
// $publicacion: cómo pintar una publicación (el feed completo y la portada lo hacen distinto).
function pintar_actividad(array $actividad, callable $publicacion): string
{
    $html = '';
    for ($i = 0; $i < count($actividad);) {
        $a = $actividad[$i];
        if ($a['tipo'] === 'cancion') {
            $grupo = [$a];
            while (($sig = $actividad[$i + count($grupo)] ?? null) && $sig['tipo'] === 'cancion' && $sig['autor_id'] === $a['autor_id']) $grupo[] = $sig;
            $html .= entrada_canciones($grupo);
            $i += count($grupo);
            continue;
        }
        $html .= $a['tipo'] === 'publicacion' ? $publicacion($a) : entrada_actividad($a);
        $i++;
    }
    return $html;
}

// Una o varias canciones invocadas seguidas por la misma persona.
function entrada_canciones(array $grupo): string
{
    if (count($grupo) === 1) return entrada_actividad($grupo[0]);
    $html = '<article class="entrada entrada-mini">' . quien_cuando($grupo[0], 'invocó ' . count($grupo) . ' canciones') . '<div class="entrada-discos">';
    foreach ($grupo as $c) {
        $html .= '<a href="tumba.php?id=' . (int) $c['id'] . '" title="' . e($c['texto'] . ' · ' . $c['extra']) . '">' . funda($c['imagen_path'] ?: null, $c['texto'], $c['extra']) . '<span>' . e($c['texto']) . '</span></a>';
    }
    return $html . '</div></article>';
}

// Una publicación con sus flores y respuestas. $respuestas: las de esta publicación.
function entrada_publicacion(array $a, bool $miFlor, array $respuestas, string $aqui): string
{
    $yo = yo();
    $id = (int) $a['id'];
    $html = '<article class="entrada" id="pub-' . $id . '">' . quien_cuando($a);
    $html .= '<div class="entrada-texto">' . parrafos($a['texto']) . '</div>';
    if ($url = url_publica($a['imagen_path'])) $html .= '<img class="entrada-imagen" src="' . e($url) . '" alt="Imagen de la publicación" loading="lazy">';
    $html .= '<footer class="entrada-pie">';
    if ($yo) {
        $html .= '<form method="post" action="' . e($aqui) . '#pub-' . $id . '" class="en-linea" data-rapido data-si="flor" data-no="quitar-flor" data-cuenta="pub-' . $id . '" data-con-efecto="flor"' . ($miFlor ? '' : ' data-efecto="flor"') . '>' . campo_sello()
            . '<input type="hidden" name="publicacion" value="' . $id . '"><input type="hidden" name="accion" value="' . ($miFlor ? 'quitar-flor' : 'flor') . '">'
            . '<button type="submit" class="flor-boton" aria-pressed="' . ($miFlor ? 'true' : 'false') . '"><img src="assets/lycoris.svg" alt="" width="16" height="22"> <span data-cuenta-de="pub-' . $id . '">' . (int) $a['cuenta'] . '</span><span class="visualmente-oculto"> flores</span></button></form>';
    } else {
        $html .= '<span class="flor-boton"><img src="assets/lycoris.svg" alt="" width="16" height="22"> ' . (int) $a['cuenta'] . '</span>';
    }
    $html .= '<span class="tenue">' . (int) $a['cuenta2'] . ' ' . ($a['cuenta2'] == 1 ? 'respuesta' : 'respuestas') . '</span>';
    if ($yo && ($a['autor_id'] === $yo['id'] || $yo['rol'] === 'admin')) {
        $html .= '<form method="post" action="' . e($aqui) . '" class="en-linea" data-confirmar="¿Borrar esta publicación?">' . campo_sello()
            . '<input type="hidden" name="accion" value="borrar"><input type="hidden" name="publicacion" value="' . $id . '"><button type="submit" class="enlace">Borrar</button></form>';
    }
    $html .= '</footer>';
    if ($respuestas || $yo) {
        $html .= '<div class="respuestas">';
        foreach ($respuestas as $r) {
            $p = persona($r['usuarios']);
            $html .= '<p class="respuesta">' . retrato($p, 'retrato-mini') . ' ' . enlace_cripta($p) . ' ' . e($r['contenido']) . ' <span class="tenue">' . fecha_relativa($r['creado_en']) . '</span></p>';
        }
        if ($yo) {
            $html .= '<form method="post" action="' . e($aqui) . '#pub-' . $id . '" class="responder">' . campo_sello()
                . '<input type="hidden" name="accion" value="responder"><input type="hidden" name="publicacion" value="' . $id . '">'
                . '<label class="visualmente-oculto" for="resp-' . $id . '">Responder</label><input id="resp-' . $id . '" name="contenido" maxlength="300" required placeholder="Responder…" autocomplete="off">'
                . '<button type="submit" class="boton boton-chico boton-fantasma">Enviar</button></form>';
        }
        $html .= '</div>';
    }
    return $html . '</article>';
}

// Tarjeta de un anuncio del bazar.
function tarjeta_anuncio(array $n): string
{
    $img = url_publica($n['imagen_path'] ?? null) ?: 'assets/sin-foto.svg';
    $autor = isset($n['usuarios']) ? persona($n['usuarios']) : null;
    $html = '<a class="anuncio" href="anuncio.php?id=' . (int) $n['id'] . '">'
        . '<span class="anuncio-foto"><img src="' . e($img) . '" alt="" loading="lazy" width="220" height="220"><span class="tipo-anuncio tipo-' . e($n['tipo']) . '">' . e(TIPOS_ANUNCIO[$n['tipo']]) . '</span></span>'
        . '<span class="anuncio-titulo">' . e($n['titulo']) . '</span>';
    if ($n['banda'] !== '') $html .= '<span class="anuncio-banda">' . e($n['banda']) . '</span>';
    $html .= '<span class="anuncio-pie">' . ($n['precio'] !== null ? '<strong>' . precio($n['precio']) . '</strong>' : '<span class="tenue">' . ($n['tipo'] === 'cambio' ? 'para intercambio' : 'precio a tratar') . '</span>')
        . ($n['ciudad'] !== '' ? '<span class="tenue">' . e($n['ciudad']) . '</span>' : '') . '</span>';
    if ($autor) $html .= '<span class="anuncio-autor tenue">de ' . e($autor['nombre_visible'] ?? $autor['username']) . '</span>';
    if (($n['estado'] ?? 'activo') === 'cerrado') $html .= '<span class="agotado">Cerrado</span>';
    return $html . '</a>';
}
