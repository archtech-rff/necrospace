<?php
// Libros: Open Library (openlibrary.org), un catálogo abierto, gratis y sin llave.
// La búsqueda la hace el servidor; los estantes temáticos los pide el navegador
// directo (Open Library permite CORS), así la página no espera.
const OPENLIBRARY = 'https://openlibrary.org';
const OL_PORTADAS = 'https://covers.openlibrary.org';

// Estantes temáticos: [tema de Open Library, nombre, japonés]
const ESTANTES = [
    ['gothic_fiction', 'Novela gótica', 'ゴシック'],
    ['vampires', 'Vampiros', '吸血鬼'],
    ['japanese_literature', 'Literatura japonesa', '日本文学'],
    ['horror', 'Terror', '恐怖'],
    ['poetry', 'Poesía', '詩'],
];
const ESTADOS_LIBRO = ['quiero' => 'Quiero leerlo', 'leyendo' => 'Leyendo', 'leido' => 'Leído'];

function ol_portada(?int $id, string $tam = 'M'): ?string
{
    return $id ? OL_PORTADAS . '/b/id/' . $id . '-' . $tam . '.jpg' : null;
}

function libros_buscar(string $q): ?array
{
    $c = curl_init(OPENLIBRARY . '/search.json?' . http_build_query([
        'q' => $q, 'limit' => 24, 'fields' => 'key,title,author_name,cover_i,first_publish_year,language',
    ]));
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 12,
        CURLOPT_USERAGENT => 'NecroSpace/1.0 (proyecto escolar; https://necrospace.42web.io)']);
    $r = curl_exec($c);
    curl_close($c);
    $datos = $r ? json_decode($r, true) : null;
    if (!is_array($datos)) return null;   // Open Library no contestó
    $libros = [];
    foreach ($datos['docs'] ?? [] as $d) {
        if (!preg_match('#^/works/OL[0-9]+W$#', (string) ($d['key'] ?? '')) || empty($d['title'])) continue;
        $libros[] = [
            'ol_key' => $d['key'],
            'titulo' => mb_substr((string) $d['title'], 0, 200),
            'autor' => mb_substr(implode(', ', array_slice((array) ($d['author_name'] ?? []), 0, 2)), 0, 200),
            'portada_id' => isset($d['cover_i']) && (int) $d['cover_i'] > 0 ? (int) $d['cover_i'] : null,
            'anio' => isset($d['first_publish_year']) ? (int) $d['first_publish_year'] : null,
        ];
    }
    return $libros;
}

// Formulario para guardar un libro en mi estante (los datos van ocultos).
function form_guardar_libro(array $l, string $volver): string
{
    $h = '<form method="post" action="biblioteca.php" class="libro-guardar">' . campo_sello()
        . '<input type="hidden" name="accion" value="guardar"><input type="hidden" name="volver" value="' . e($volver) . '">';
    foreach (['ol_key', 'titulo', 'autor', 'portada_id', 'anio'] as $k) $h .= '<input type="hidden" name="' . $k . '" value="' . e((string) ($l[$k] ?? '')) . '">';
    $h .= '<label class="visualmente-oculto" for="est-' . e(md5($l['ol_key'])) . '">Cómo lo guardo</label><select name="estado" id="est-' . e(md5($l['ol_key'])) . '">';
    foreach (ESTADOS_LIBRO as $k => $n) $h .= '<option value="' . $k . '">' . e($n) . '</option>';
    return $h . '</select><button type="submit" class="boton boton-chico">Guardar</button></form>';
}

function tarjeta_libro(array $l, string $extra = ''): string
{
    $portada = ol_portada($l['portada_id'] ?? null);
    $tapa = $portada
        ? '<img src="' . e($portada) . '" alt="" loading="lazy" width="120" height="180">'
        : '<span class="libro-sin" aria-hidden="true"><span>' . e(mb_strimwidth($l['titulo'], 0, 40, '…')) . '</span></span>';
    return '<li class="libro"><a class="libro-tapa" href="' . e(OPENLIBRARY . $l['ol_key']) . '" target="_blank" rel="noopener" title="Ver en Open Library">' . $tapa . '</a>'
        . '<span class="libro-titulo">' . e($l['titulo']) . '</span>'
        . ($l['autor'] !== '' ? '<span class="libro-autor">' . e($l['autor']) . '</span>' : '')
        . (!empty($l['anio']) ? '<span class="libro-anio">' . (int) $l['anio'] . '</span>' : '')
        . $extra . '</li>';
}
