<?php
// Eventos: ciudades del mapa (con sus coordenadas) y piezas que se repiten.
// Quien propone un evento elige la ciudad de esta lista; así el punto en el
// planeta siempre cae en el lugar correcto.

const CIUDADES = [
    // Latinoamérica
    'cdmx' => ['Ciudad de México', 'México', 19.4326, -99.1332],
    'guadalajara' => ['Guadalajara', 'México', 20.6597, -103.3496],
    'monterrey' => ['Monterrey', 'México', 25.6866, -100.3161],
    'puebla' => ['Puebla', 'México', 19.0414, -98.2063],
    'queretaro' => ['Querétaro', 'México', 20.5888, -100.3899],
    'tijuana' => ['Tijuana', 'México', 32.5149, -117.0382],
    'merida' => ['Mérida', 'México', 20.9674, -89.5926],
    'guatemala' => ['Ciudad de Guatemala', 'Guatemala', 14.6349, -90.5069],
    'san-jose' => ['San José', 'Costa Rica', 9.9281, -84.0907],
    'bogota' => ['Bogotá', 'Colombia', 4.7110, -74.0721],
    'medellin' => ['Medellín', 'Colombia', 6.2442, -75.5812],
    'caracas' => ['Caracas', 'Venezuela', 10.4806, -66.9036],
    'quito' => ['Quito', 'Ecuador', -0.1807, -78.4678],
    'lima' => ['Lima', 'Perú', -12.0464, -77.0428],
    'santiago' => ['Santiago', 'Chile', -33.4489, -70.6693],
    'buenos-aires' => ['Buenos Aires', 'Argentina', -34.6037, -58.3816],
    'montevideo' => ['Montevideo', 'Uruguay', -34.9011, -56.1645],
    'sao-paulo' => ['São Paulo', 'Brasil', -23.5505, -46.6333],
    'rio' => ['Río de Janeiro', 'Brasil', -22.9068, -43.1729],
    'brasilia' => ['Brasilia', 'Brasil', -15.7939, -47.8828],
    // Norteamérica
    'los-angeles' => ['Los Ángeles', 'Estados Unidos', 34.0522, -118.2437],
    'san-francisco' => ['San Francisco', 'Estados Unidos', 37.7749, -122.4194],
    'houston' => ['Houston', 'Estados Unidos', 29.7604, -95.3698],
    'chicago' => ['Chicago', 'Estados Unidos', 41.8781, -87.6298],
    'nueva-york' => ['Nueva York', 'Estados Unidos', 40.7128, -74.0060],
    'toronto' => ['Toronto', 'Canadá', 43.6532, -79.3832],
    'montreal' => ['Montreal', 'Canadá', 45.5017, -73.5673],
    // Europa
    'madrid' => ['Madrid', 'España', 40.4168, -3.7038],
    'barcelona' => ['Barcelona', 'España', 41.3874, 2.1686],
    'paris' => ['París', 'Francia', 48.8566, 2.3522],
    'londres' => ['Londres', 'Reino Unido', 51.5074, -0.1278],
    'berlin' => ['Berlín', 'Alemania', 52.5200, 13.4050],
    'colonia' => ['Colonia', 'Alemania', 50.9375, 6.9603],
    'helsinki' => ['Helsinki', 'Finlandia', 60.1699, 24.9384],
    'varsovia' => ['Varsovia', 'Polonia', 52.2297, 21.0122],
    'moscu' => ['Moscú', 'Rusia', 55.7558, 37.6173],
    // Asia y Oceanía
    'tokio' => ['Tokio', 'Japón', 35.6762, 139.6503],
    'osaka' => ['Osaka', 'Japón', 34.6937, 135.5023],
    'nagoya' => ['Nagoya', 'Japón', 35.1815, 136.9066],
    'fukuoka' => ['Fukuoka', 'Japón', 33.5902, 130.4017],
    'seul' => ['Seúl', 'Corea del Sur', 37.5665, 126.9780],
    'taipei' => ['Taipéi', 'Taiwán', 25.0330, 121.5654],
    'shanghai' => ['Shanghái', 'China', 31.2304, 121.4737],
    'hong-kong' => ['Hong Kong', 'China', 22.3193, 114.1694],
    'bangkok' => ['Bangkok', 'Tailandia', 13.7563, 100.5018],
    'sidney' => ['Sídney', 'Australia', -33.8688, 151.2093],
    'melbourne' => ['Melbourne', 'Australia', -37.8136, 144.9631],
    'yokohama' => ['Yokohama', 'Japón', 35.4437, 139.6380],
    'sapporo' => ['Sapporo', 'Japón', 43.0618, 141.3545],
    'sendai' => ['Sendai', 'Japón', 38.2682, 140.8694],
    'kioto' => ['Kioto', 'Japón', 35.0116, 135.7681],
    'singapur' => ['Singapur', 'Singapur', 1.3521, 103.8198],
    'kuala-lumpur' => ['Kuala Lumpur', 'Malasia', 3.1390, 101.6869],
    'manila' => ['Manila', 'Filipinas', 14.5995, 120.9842],
    // más Europa
    'munich' => ['Múnich', 'Alemania', 48.1351, 11.5820],
    'hamburgo' => ['Hamburgo', 'Alemania', 53.5511, 9.9937],
    'amsterdam' => ['Ámsterdam', 'Países Bajos', 52.3676, 4.9041],
    'utrecht' => ['Utrecht', 'Países Bajos', 52.0907, 5.1214],
    'bruselas' => ['Bruselas', 'Bélgica', 50.8503, 4.3517],
    'lisboa' => ['Lisboa', 'Portugal', 38.7223, -9.1393],
    'milan' => ['Milán', 'Italia', 45.4642, 9.1900],
    'roma' => ['Roma', 'Italia', 41.9028, 12.4964],
    'viena' => ['Viena', 'Austria', 48.2082, 16.3738],
    'praga' => ['Praga', 'República Checa', 50.0755, 14.4378],
    'bratislava' => ['Bratislava', 'Eslovaquia', 48.1486, 17.1077],
    'estocolmo' => ['Estocolmo', 'Suecia', 59.3293, 18.0686],
    'copenhague' => ['Copenhague', 'Dinamarca', 55.6761, 12.5683],
    'manchester' => ['Mánchester', 'Reino Unido', 53.4808, -2.2426],
    'birmingham' => ['Birmingham', 'Reino Unido', 52.4862, -1.8904],
    'edimburgo' => ['Edimburgo', 'Reino Unido', 55.9533, -3.1883],
    'zurich' => ['Zúrich', 'Suiza', 47.3769, 8.5417],
    // más América
    'seattle' => ['Seattle', 'Estados Unidos', 47.6062, -122.3321],
    'dallas' => ['Dallas', 'Estados Unidos', 32.7767, -96.7970],
    'atlanta' => ['Atlanta', 'Estados Unidos', 33.7490, -84.3880],
    'vancouver' => ['Vancouver', 'Canadá', 49.2827, -123.1207],
    'asuncion' => ['Asunción', 'Paraguay', -25.2637, -57.5759],
    'la-paz' => ['La Paz', 'Bolivia', -16.4897, -68.1193],
    'panama' => ['Ciudad de Panamá', 'Panamá', 8.9824, -79.5199],
    'san-salvador' => ['San Salvador', 'El Salvador', 13.6929, -89.2182],
];

// Para filtrar la lista por región del mundo (el país decide la región).
const REGIONES = [
    'latam' => ['Latinoamérica', ['México', 'Guatemala', 'Costa Rica', 'Colombia', 'Venezuela', 'Ecuador', 'Perú', 'Chile', 'Argentina', 'Uruguay', 'Brasil', 'Paraguay', 'Bolivia', 'Panamá', 'El Salvador']],
    'norte' => ['Norteamérica', ['Estados Unidos', 'Canadá']],
    'europa' => ['Europa', ['España', 'Francia', 'Reino Unido', 'Alemania', 'Finlandia', 'Polonia', 'Rusia', 'Países Bajos', 'Bélgica', 'Portugal', 'Italia', 'Austria', 'República Checa', 'Eslovaquia', 'Suecia', 'Dinamarca', 'Suiza', 'Noruega', 'Luxemburgo', 'Irlanda', 'Hungría']],
    'asia' => ['Japón, Asia y Oceanía', ['Japón', 'Corea del Sur', 'Taiwán', 'China', 'Tailandia', 'Australia', 'Singapur', 'Malasia', 'Filipinas']],
];
function region_de(string $pais): string
{
    foreach (REGIONES as $clave => [, $paises]) if (in_array($pais, $paises, true)) return $clave;
    return 'otros';
}

// Dónde busca el navegador conciertos en internet (las pruebas locales cambian estas direcciones).
const API_CONCIERTOS = ['tm' => 'https://app.ticketmaster.com', 'mb' => 'https://musicbrainz.org', 'geo' => 'https://geocoding-api.open-meteo.com'];

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

function hoy_mx(): string
{
    return (new DateTime('now', new DateTimeZone('America/Mexico_City')))->format('Y-m-d');
}

// "sábado 28 de marzo de 2027"
function fecha_larga(string $fecha): string
{
    $t = strtotime($fecha . ' 12:00:00');
    return DIAS[(int) date('w', $t)] . ' ' . (int) date('j', $t) . ' de ' . MESES[(int) date('n', $t) - 1] . ' de ' . date('Y', $t);
}

// "Faltan 128 días", "Es mañana", "¡Es hoy!"
function cuenta_regresiva(string $fecha): string
{
    $dias = (int) round((strtotime($fecha . ' 12:00:00') - strtotime(hoy_mx() . ' 12:00:00')) / 86400);
    return match (true) {
        $dias < 0 => 'Ya pasó',
        $dias === 0 => '¡Es hoy!',
        $dias === 1 => 'Es mañana',
        default => 'Faltan ' . $dias . ' días',
    };
}

// Los eventos que van al planeta 3D: solo lo necesario.
function eventos_para_mapa(array $eventos): array
{
    return array_map(fn($e) => [
        'id' => (int) $e['id'], 'banda' => $e['banda'], 'ciudad' => $e['ciudad'], 'pais' => $e['pais'],
        'lat' => (float) $e['lat'], 'lon' => (float) $e['lon'], 'fecha' => $e['fecha'],
    ], $eventos);
}

// Un evento como boleto de concierto.
function boleto(array $e, ?string $mio = null, array $asistentes = [], string $aqui = 'eventos.php'): string
{
    $t = strtotime($e['fecha'] . ' 12:00:00');
    $id = (int) $e['id'];
    $html = '<article class="boleto" id="evento-' . $id . '">';
    $html .= '<div class="boleto-talon"><span class="boleto-mes">' . e(mb_substr(MESES[(int) date('n', $t) - 1], 0, 3)) . '</span>'
        . '<span class="boleto-dia">' . date('j', $t) . '</span><span class="boleto-anio">' . date('Y', $t) . '</span></div>';
    $html .= '<div class="boleto-cuerpo">';
    $html .= '<p class="boleto-cuenta">' . e(cuenta_regresiva($e['fecha'])) . '</p>';
    $html .= '<h3 class="boleto-banda"><a href="evento.php?id=' . $id . '">' . e($e['banda']) . '</a></h3>';
    if ($e['titulo'] !== '') $html .= '<p class="boleto-gira">' . e($e['titulo']) . '</p>';
    $html .= '<p class="boleto-lugar">' . e($e['lugar']) . ' · ' . e($e['ciudad']) . ', ' . e($e['pais'])
        . ($e['hora'] ? ' · ' . e(substr($e['hora'], 0, 5)) . ' h' : '') . '</p>';
    if ($asistentes) {
        $html .= '<p class="boleto-van">';
        foreach (array_slice($asistentes, 0, 6) as $a) $html .= retrato($a, 'retrato-chico');
        $html .= '<span>' . (int) $e['asistentes_count'] . ' ' . ($e['asistentes_count'] == 1 ? 'alma va' : 'almas van') . '</span></p>';
    } elseif ($e['asistentes_count'] > 0) {
        $html .= '<p class="boleto-van"><span>' . (int) $e['asistentes_count'] . ' ' . ($e['asistentes_count'] == 1 ? 'alma va' : 'almas van') . '</span></p>';
    }
    $html .= botones_asistencia($id, $mio, $aqui);
    $html .= '</div></article>';
    return $html;
}

// Voy / Me interesa. $mio: 'voy' | 'interesa' | null. El formulario se manda a la
// misma página donde está ($aqui), así se actualiza sin recargar.
function botones_asistencia(int $id, ?string $mio, string $aqui): string
{
    if (!yo()) return '<p class="boleto-acciones"><a class="boton boton-chico boton-fantasma" href="entrar.php?volver=' . rawurlencode($aqui) . '#entrar">Entra para apuntarte</a></p>';
    $html = '<form method="post" action="' . e($aqui) . '#evento-' . $id . '" class="boleto-acciones">' . campo_sello()
        . '<input type="hidden" name="evento_id" value="' . $id . '">';
    foreach (['voy' => 'Voy', 'interesa' => 'Me interesa'] as $valor => $texto) {
        $activo = $mio === $valor;
        $html .= '<button type="submit" name="accion" value="' . ($activo ? 'quitar' : $valor) . '" class="boton boton-chico' . ($activo ? '' : ' boton-fantasma') . '" aria-pressed="' . ($activo ? 'true' : 'false') . '">'
            . ($activo ? '✓ ' : '') . $texto . '</button>';
    }
    return $html . '</form>';
}

// Guarda mi asistencia (voy / interesa) o la quita. Devuelve el texto del aviso.
function guardar_asistencia(int $evento, string $accion, string $yoId): void
{
    intentar(function () use ($evento, $accion, $yoId) {
        sb_borrar('asistencias', ['evento_id' => 'eq.' . $evento, 'usuario_id' => 'eq.' . $yoId]);
        if ($accion === 'voy' || $accion === 'interesa') {
            sb_insertar('asistencias', ['evento_id' => $evento, 'tipo' => $accion], false);
        }
    }, match ($accion) { 'voy' => 'Anotado: vas. Busca compañía en la charla del evento.', 'interesa' => 'Lo guardaste en tus eventos.', default => 'Ya no estás apuntado.' });
}
