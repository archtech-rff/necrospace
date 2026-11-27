<?php
// Música: la API pública de Deezer (gratis y sin llave). La llama el servidor con cURL,
// porque desde el navegador Deezer no deja.
const DEEZER_API = 'https://api.deezer.com';

function deezer_pedir(string $ruta): ?array
{
    $c = curl_init(DEEZER_API . $ruta);
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 8]);
    $respuesta = curl_exec($c);
    curl_close($c);
    $datos = $respuesta === false ? null : json_decode($respuesta, true);
    return is_array($datos) && !isset($datos['error']) ? $datos : null;
}

// De lo que manda Deezer a lo que usa el sitio. La portada solo se acepta si viene de Deezer.
function deezer_cancion(array $t): array
{
    $portada = $t['album']['cover_medium'] ?? '';
    $muestra = $t['preview'] ?? '';
    return [
        'deezer_id' => (int) ($t['id'] ?? 0),
        'titulo' => mb_substr((string) ($t['title'] ?? ''), 0, 200),
        'artista' => mb_substr((string) ($t['artist']['name'] ?? ''), 0, 200),
        'album' => mb_substr((string) ($t['album']['title'] ?? ''), 0, 200),
        'portada_url' => preg_match('#^https://([a-z0-9-]+\.)*(dzcdn\.net|deezer\.com)/#', $portada) ? $portada : null,
        'muestra' => preg_match('#^https://([a-z0-9-]+\.)*(dzcdn\.net|deezer\.com)/#', $muestra) ? $muestra : null,
    ];
}

// Busca canciones. Devuelve una lista (vacía si no hay o si Deezer no contesta).
function deezer_buscar(string $texto, int $cuantas = 8): array
{
    $datos = deezer_pedir('/search?' . http_build_query(['q' => $texto, 'limit' => $cuantas]));
    return array_values(array_filter(array_map('deezer_cancion', $datos['data'] ?? []), fn($c) => $c['deezer_id'] > 0 && $c['titulo'] !== ''));
}

// Una canción por su id, o null.
function deezer_una(int $id): ?array
{
    $datos = $id > 0 ? deezer_pedir('/track/' . $id) : null;
    return $datos && !empty($datos['id']) ? deezer_cancion($datos) : null;
}

// ── Más fuentes para la página de una canción (las pide cancion-extra.php) ────
// Varias APIs públicas sin llave, todas a la vez y con poco tiempo de espera:
//   Deezer (más canciones del artista), iTunes Search (enlace a Apple Music, año
//   y género) y MusicBrainz (de dónde es el artista y desde cuándo).
function pedir_varias(array $urls, int $segundos = 5): array
{
    if (!function_exists('curl_multi_init') || !function_exists('curl_multi_exec') || !function_exists('curl_multi_select')) {   // algunos hostings lo apagan: una por una
        $salida = [];
        foreach ($urls as $clave => $url) {
            $c = curl_init($url);
            curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => $segundos,
                CURLOPT_FOLLOWLOCATION => true, CURLOPT_USERAGENT => 'NecroSpace/1.0 (proyecto escolar; https://necrospace.42web.io)',
                CURLOPT_HTTPHEADER => ['Accept: application/json']]);
            $texto = curl_exec($c);
            curl_close($c);
            $datos = is_string($texto) ? json_decode($texto, true) : null;
            $salida[$clave] = is_array($datos) ? $datos : null;
        }
        return $salida;
    }
    $multi = curl_multi_init();
    $hilos = [];
    foreach ($urls as $clave => $url) {
        $c = curl_init($url);
        curl_setopt_array($c, [
            CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => $segundos,
            CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 2,
            // MusicBrainz pide que cada aplicación se presente
            CURLOPT_USERAGENT => 'NecroSpace/1.0 (proyecto escolar; https://necrospace.42web.io)',
            CURLOPT_HTTPHEADER => ['Accept: application/json'],
        ]);
        curl_multi_add_handle($multi, $c);
        $hilos[$clave] = $c;
    }
    do {
        $estado = curl_multi_exec($multi, $activos);
        if ($activos) curl_multi_select($multi, 0.2);
    } while ($activos && $estado === CURLM_OK);
    $salida = [];
    foreach ($hilos as $clave => $c) {
        $texto = curl_multi_getcontent($c);
        $datos = $texto ? json_decode($texto, true) : null;
        $salida[$clave] = is_array($datos) ? $datos : null;
        curl_multi_remove_handle($multi, $c);
        curl_close($c);
    }
    curl_multi_close($multi);
    return $salida;
}

function cancion_extra(int $deezerId, string $titulo, string $artista): array
{
    $pista = $deezerId > 0 ? deezer_pedir('/track/' . $deezerId) : null;
    $artistaId = (int) ($pista['artist']['id'] ?? 0);
    $urls = [
        'itunes' => 'https://itunes.apple.com/search?' . http_build_query(['term' => $artista . ' ' . $titulo, 'entity' => 'song', 'limit' => 1]),
        'mb' => 'https://musicbrainz.org/ws/2/artist/?' . http_build_query(['query' => 'artist:"' . str_replace('"', '', $artista) . '"', 'fmt' => 'json', 'limit' => 1]),
    ];
    if ($artistaId) {
        $urls['top'] = DEEZER_API . '/artist/' . $artistaId . '/top?limit=6';
        $urls['artista'] = DEEZER_API . '/artist/' . $artistaId;
    }
    $r = pedir_varias($urls);

    $extra = ['enlaces' => [], 'datos' => [], 'mas' => []];
    // enlaces para escucharla completa (los de búsqueda siempre funcionan)
    $q = rawurlencode($artista . ' ' . $titulo);
    if (!empty($pista['link']) && preg_match('#^https://www\.deezer\.com/#', $pista['link'])) $extra['enlaces'][] = ['Deezer', $pista['link']];
    $apple = $r['itunes']['results'][0]['trackViewUrl'] ?? '';
    $extra['enlaces'][] = ['Apple Music', preg_match('#^https://(music|itunes)\.apple\.com/#', $apple) ? $apple : 'https://music.apple.com/search?term=' . $q];
    $extra['enlaces'][] = ['Spotify', 'https://open.spotify.com/search/' . $q];
    $extra['enlaces'][] = ['YouTube', 'https://www.youtube.com/results?search_query=' . $q];

    // datos de la canción y del artista
    $it = $r['itunes']['results'][0] ?? null;
    if ($it && mb_strtolower($it['artistName'] ?? '') === mb_strtolower($artista)) {
        if (!empty($it['releaseDate'])) $extra['datos'][] = ['Salió en', substr($it['releaseDate'], 0, 4)];
        if (!empty($it['primaryGenreName'])) $extra['datos'][] = ['Género', $it['primaryGenreName']];
    }
    $mb = $r['mb']['artists'][0] ?? null;
    if ($mb && (int) ($mb['score'] ?? 0) >= 90) {
        $lugar = $mb['area']['name'] ?? $mb['country'] ?? '';
        $paises = ['Japan' => 'Japón', 'Mexico' => 'México', 'United States' => 'Estados Unidos', 'United Kingdom' => 'Reino Unido', 'England' => 'Inglaterra', 'Germany' => 'Alemania', 'France' => 'Francia', 'Spain' => 'España', 'Italy' => 'Italia', 'Sweden' => 'Suecia', 'Finland' => 'Finlandia', 'Norway' => 'Noruega', 'Canada' => 'Canadá', 'Brazil' => 'Brasil', 'Peru' => 'Perú', 'South Korea' => 'Corea del Sur', 'Tokyo' => 'Tokio', 'Osaka' => 'Osaka'];
        if ($lugar !== '') $extra['datos'][] = ['De', $paises[$lugar] ?? $lugar];
        $desde = substr((string) ($mb['life-span']['begin'] ?? ''), 0, 4);
        if ($desde !== '') $extra['datos'][] = [($mb['type'] ?? '') === 'Person' ? 'Nació en' : 'Activos desde', $desde . (!empty($mb['life-span']['ended']) && !empty($mb['life-span']['end']) ? '–' . substr($mb['life-span']['end'], 0, 4) : '')];
    }
    if (!empty($r['artista']['nb_fan'])) $extra['datos'][] = ['Fans en Deezer', number_format((int) $r['artista']['nb_fan'])];

    // más canciones del mismo artista
    foreach ($r['top']['data'] ?? [] as $t) {
        $c = deezer_cancion($t);
        if ($c['deezer_id'] === $deezerId || $c['titulo'] === '') continue;
        $extra['mas'][] = ['titulo' => $c['titulo'], 'album' => $c['album'], 'portada' => $c['portada_url'], 'muestra' => $c['muestra']];
        if (count($extra['mas']) >= 5) break;
    }
    return $extra;
}

// ── Explorar música: listas de éxitos, artistas y su página ─────────────────
// Lo que manda Deezer se guarda un rato en un archivo (no se le pregunta en cada visita).
function deezer_cache(array $rutas, int $vida = 3600): array
{
    // Carpeta de caché dentro del proyecto (en hosting gratuito /tmp a veces no se puede usar).
    $dir = dirname(__DIR__) . '/cache';
    $usable = (is_dir($dir) || (is_writable(dirname(__DIR__)) && @mkdir($dir, 0755))) && is_writable($dir);
    $salida = [];
    $faltan = [];
    foreach ($rutas as $clave => $ruta) {
        $archivo = $dir . '/dz-' . md5($ruta) . '.json';
        if ($usable && is_file($archivo) && filemtime($archivo) > time() - $vida) {
            $salida[$clave] = json_decode((string) @file_get_contents($archivo), true);
        } else {
            $faltan[$clave] = $ruta;
        }
    }
    if ($faltan) {
        $respuestas = [];
        try {
            $respuestas = pedir_varias(array_map(fn($r) => DEEZER_API . $r, $faltan), 6);
        } catch (Throwable) {
            foreach ($faltan as $clave => $ruta) $respuestas[$clave] = deezer_pedir($ruta);
        }
        foreach ($faltan as $clave => $ruta) {
            $datos = $respuestas[$clave] ?? null;
            if (is_array($datos) && !isset($datos['error'])) {
                if ($usable) @file_put_contents($dir . '/dz-' . md5($ruta) . '.json', json_encode($datos));
                $salida[$clave] = $datos;
            } else {
                $salida[$clave] = null;
            }
        }
    }
    return $salida;
}

function deezer_seguro(?string $url): ?string
{
    return $url && preg_match('#^https://([a-z0-9-]+\.)*(dzcdn\.net|deezer\.com)/#', $url) ? $url : null;
}

// Un artista de Deezer como lo usa el sitio.
function deezer_artista(array $a): array
{
    return [
        'id' => (int) ($a['id'] ?? 0),
        'nombre' => mb_substr((string) ($a['name'] ?? ''), 0, 120),
        'foto' => deezer_seguro($a['picture_medium'] ?? null),
        'foto_grande' => deezer_seguro($a['picture_xl'] ?? $a['picture_big'] ?? null),
        'fans' => (int) ($a['nb_fan'] ?? 0),
        'albumes' => (int) ($a['nb_album'] ?? 0),
    ];
}

// Una canción con su artista (para las listas): agrega el id del artista.
function deezer_pista(array $t): array
{
    return deezer_cancion($t) + ['artista_id' => (int) ($t['artist']['id'] ?? 0), 'duracion' => (int) ($t['duration'] ?? 0)];
}

// Los artistas de la escena que se muestran en Música (se buscan por nombre en Deezer).
const ARTISTAS_ESCENA = ['MALICE MIZER', 'X JAPAN', 'DIR EN GREY', 'the GazettE', 'Plastic Tree', 'Versailles', 'BUCK-TICK', 'LUNA SEA',
    'Moi dix Mois', 'D\'espairsRay', 'L\'Arc~en~Ciel', 'MUCC', 'BABYMETAL', 'Mana', 'GACKT', 'hide'];

function musica_portada(): array
{
    $rutas = ['top' => '/chart/0/tracks?limit=12', 'rock' => '/chart/152/tracks?limit=12', 'artistas' => '/chart/0/artists?limit=10'];
    foreach (ARTISTAS_ESCENA as $i => $nombre) $rutas['e' . $i] = '/search/artist?' . http_build_query(['q' => $nombre, 'limit' => 1]);
    $d = deezer_cache($rutas, 6 * 3600);
    $escena = [];
    foreach (ARTISTAS_ESCENA as $i => $nombre) {
        $a = $d['e' . $i]['data'][0] ?? null;
        if ($a) $escena[] = deezer_artista($a);
    }
    $pistas = fn($datos) => array_values(array_filter(array_map('deezer_pista', $datos['data'] ?? []), fn($c) => $c['deezer_id'] > 0));
    return [
        'top' => $pistas($d['top'] ?? []),
        'rock' => $pistas($d['rock'] ?? []),
        'artistas' => array_map('deezer_artista', $d['artistas']['data'] ?? []),
        'escena' => $escena,
    ];
}

function deezer_buscar_artistas(string $texto, int $cuantos = 8): array
{
    $d = deezer_cache(['a' => '/search/artist?' . http_build_query(['q' => $texto, 'limit' => $cuantos])], 3600);
    return array_map('deezer_artista', $d['a']['data'] ?? []);
}

// Todo lo de un artista: datos, canciones más escuchadas, álbumes y artistas parecidos.
function deezer_artista_completo(int $id): ?array
{
    if ($id <= 0) return null;
    $d = deezer_cache([
        'artista' => "/artist/$id", 'top' => "/artist/$id/top?limit=10",
        'albumes' => "/artist/$id/albums?limit=24", 'parecidos' => "/artist/$id/related?limit=12",
    ], 6 * 3600);
    if (empty($d['artista']['id'])) return null;
    $albumes = [];
    foreach ($d['albumes']['data'] ?? [] as $al) {
        $albumes[] = ['id' => (int) $al['id'], 'titulo' => mb_substr((string) $al['title'], 0, 120), 'portada' => deezer_seguro($al['cover_medium'] ?? null),
            'fecha' => (string) ($al['release_date'] ?? ''), 'tipo' => (string) ($al['record_type'] ?? 'album')];
    }
    return [
        'artista' => deezer_artista($d['artista']),
        'top' => array_values(array_filter(array_map('deezer_pista', $d['top']['data'] ?? []), fn($c) => $c['deezer_id'] > 0)),
        'albumes' => $albumes,
        'parecidos' => array_map('deezer_artista', $d['parecidos']['data'] ?? []),
    ];
}

function duracion(int $s): string
{
    return intdiv($s, 60) . ':' . str_pad((string) ($s % 60), 2, '0', STR_PAD_LEFT);
}

// Una fila de canción con su muestra de 30 s. El botón lo maneja js/musica.js.
function fila_pista(array $c, int $n = 0): string
{
    $h = '<li class="pista-fila">';
    if ($n) $h .= '<span class="pista-n">' . $n . '</span>';
    $h .= '<img src="' . e($c['portada_url'] ?: 'assets/stickers/cd.svg') . '" alt="" width="48" height="48" loading="lazy">';
    $h .= '<span class="pista-texto"><strong>' . e($c['titulo']) . '</strong><a href="artista.php?id=' . (int) ($c['artista_id'] ?? 0) . '">' . e($c['artista']) . '</a></span>';
    if (!empty($c['duracion'])) $h .= '<span class="pista-dur tenue">' . duracion($c['duracion']) . '</span>';
    if ($c['muestra']) $h .= '<button type="button" class="pista-play" data-muestra="' . e($c['muestra']) . '" aria-label="Escuchar 30 segundos de ' . e($c['titulo']) . '">▶</button>';
    return $h . '</li>';
}

function tarjeta_artista(array $a): string
{
    return '<a class="artista-tarjeta" href="artista.php?id=' . (int) $a['id'] . '">'
        . '<img src="' . e($a['foto'] ?: 'assets/stickers/cd.svg') . '" alt="" width="120" height="120" loading="lazy">'
        . '<strong>' . e($a['nombre']) . '</strong>'
        . ($a['fans'] ? '<span class="tenue">' . number_format($a['fans']) . ' fans</span>' : '') . '</a>';
}
