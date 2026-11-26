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
