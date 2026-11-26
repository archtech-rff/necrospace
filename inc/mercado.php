<?php
// Piezas que comparten las páginas del Mercado.
// Cómo se ve cada local en la calle del Mercado (columna tiendas.fachada, 10_puestos.sql).
const FACHADAS = [
    'toldo' => 'Toldo de rayas',
    'neon' => 'Letrero de neón',
    'gotica' => 'Capilla gótica',
    'yatai' => 'Puesto japonés (yatai)',
    'flyers' => 'Pared de flyers',
];

// Un local de la calle: letrero con su nombre, vitrina con hasta 3 productos y la puerta.
// $t: slug, nombre, logo_path y, si existen, fachada y color. $vitrina: productos del local.
function fachada(array $t, array $vitrina = [], bool $grande = false): string
{
    $estilo = isset(FACHADAS[$t['fachada'] ?? '']) ? $t['fachada'] : 'toldo';
    $color = es_color($t['color'] ?? null) ? $t['color'] : '#c2253a';
    $html = '<a class="local local-' . $estilo . ($grande ? ' local-grande' : '') . '" href="tienda.php?t=' . rawurlencode($t['slug']) . '" style="--local:' . $color . '">'
        . '<span class="local-techo" aria-hidden="true"></span>'
        . '<span class="local-letrero">' . e($t['nombre']) . '</span>'
        . '<span class="local-vitrina">';
    $fotos = array_slice(array_filter($vitrina, fn($p) => !empty($p['imagen_path'])), 0, 3);
    if ($fotos) {
        foreach ($fotos as $p) $html .= '<img src="' . e(url_publica($p['imagen_path'])) . '" alt="" loading="lazy">';
    } elseif ($logo = url_publica($t['logo_path'] ?? null)) {
        $html .= '<img src="' . e($logo) . '" alt="" loading="lazy">';
    } else {
        $html .= '<span class="local-vacio" aria-hidden="true">' . ($vitrina ? count($vitrina) . (count($vitrina) === 1 ? ' cosa' : ' cosas') : 'próximamente') . '</span>';
    }
    return $html . '</span><span class="local-puerta" aria-hidden="true"></span></a>';
}

const CATEGORIAS = ['ropa' => 'Ropa', 'accesorios' => 'Accesorios', 'musica' => 'Música', 'arte' => 'Arte', 'maquillaje' => 'Maquillaje', 'otros' => 'Otros'];

// Tarjeta de un producto en una lista. $p trae id, nombre, precio, stock, imagen_path, categoria y (opcional) tienda.
function tarjeta_producto(array $p, bool $conCategoria = false): string
{
    $imagen = url_publica($p['imagen_path'] ?? null) ?: 'assets/sin-foto.svg';
    $html = '<a class="producto" data-sombra href="producto.php?id=' . (int) $p['id'] . '">'
        . '<img src="' . e($imagen) . '" alt="" loading="lazy" width="240" height="240">'
        . '<span class="producto-nombre">' . e($p['nombre']) . '</span>'
        . '<span class="producto-precio">' . precio($p['precio']) . '</span>';
    if (!empty($p['tienda'])) $html .= '<span class="tenue">' . e($p['tienda']['nombre']) . '</span>';
    if ($conCategoria) $html .= '<span class="producto-categoria">' . e(CATEGORIAS[$p['categoria'] ?? ''] ?? 'Otros') . '</span>';
    if ((int) $p['stock'] === 0) $html .= '<span class="agotado">Agotado</span>';
    return $html . '</a>';
}
