<?php
// La luna de hoy. Se pregunta a la API gratuita de MET Norway (Instituto Meteorológico de Noruega);
// si no contesta, se calcula aquí mismo para que el Oráculo nunca se quede vacío.
const MET_API = 'https://api.met.no/weatherapi/sunrise/3.0/moon';
const LUNA_CICLO = 29.530588853;   // días entre dos lunas nuevas

// Qué tan avanzado va el ciclo: 0 = nueva, 0.5 = llena, 1 = nueva otra vez. (Mismo cálculo que js/extras.js)
function luna_edad(?int $momento = null): float
{
    $dias = (($momento ?? time()) - gmmktime(18, 14, 0, 1, 6, 2000)) / 86400;   // desde una luna nueva conocida
    return fmod(fmod($dias, LUNA_CICLO) + LUNA_CICLO, LUNA_CICLO) / LUNA_CICLO;
}

// Devuelve ['edad' => 0..1, 'iluminacion' => 0..100, 'nombre', 'jp', 'fuente', 'sale', 'se_oculta'].
function luna_de_hoy(): array
{
    $hoy = (new DateTime('now', new DateTimeZone('America/Mexico_City')))->format('Y-m-d');
    $cache = sys_get_temp_dir() . '/necropolis-luna-' . $hoy . '.json';
    $met = is_file($cache) ? json_decode((string) file_get_contents($cache), true) : null;

    if (!$met) {
        // Ciudad de México. MET Norway pide que cada app se identifique en el User-Agent.
        $c = curl_init(MET_API . '?' . http_build_query(['lat' => 19.43, 'lon' => -99.13, 'date' => $hoy, 'offset' => '-06:00']));
        curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 6,
            CURLOPT_USERAGENT => 'NecroSpace/1.0 (proyecto escolar de Portales Web)']);
        $respuesta = curl_exec($c);
        curl_close($c);
        $datos = $respuesta === false ? null : json_decode($respuesta, true);
        if (isset($datos['properties']['moonphase']) && is_numeric($datos['properties']['moonphase'])) {
            $met = [
                'fase' => (float) $datos['properties']['moonphase'],           // grados: 0 nueva, 180 llena
                'sale' => $datos['properties']['moonrise']['time'] ?? null,
                'se_oculta' => $datos['properties']['moonset']['time'] ?? null,
            ];
            @file_put_contents($cache, json_encode($met));                      // una sola consulta por día
        }
    }

    $edad = $met ? fmod($met['fase'] + 360, 360) / 360 : luna_edad();
    $hora = fn($iso) => $iso && strtotime($iso) ? (new DateTime($iso))->setTimezone(new DateTimeZone('America/Mexico_City'))->format('H:i') : null;
    [$nombre, $jp] = luna_nombre($edad);
    return [
        'edad' => $edad,
        'iluminacion' => (int) round((1 - cos(2 * M_PI * $edad)) / 2 * 100),
        'nombre' => $nombre,
        'jp' => $jp,
        'fuente' => $met ? 'MET Norway' : 'cálculo propio',
        'sale' => $hora($met['sale'] ?? null),
        'se_oculta' => $hora($met['se_oculta'] ?? null),
    ];
}

function luna_nombre(float $edad): array
{
    $fases = [
        [0.03, 'Luna nueva', '新月'], [0.22, 'Creciente', '三日月'], [0.28, 'Cuarto creciente', '上弦の月'],
        [0.47, 'Gibosa creciente', '十三夜'], [0.53, 'Luna llena', '満月'], [0.72, 'Gibosa menguante', '十六夜'],
        [0.78, 'Cuarto menguante', '下弦の月'], [0.97, 'Menguante', '有明月'], [1.01, 'Luna nueva', '新月'],
    ];
    foreach ($fases as [$hasta, $nombre, $jp]) {
        if ($edad < $hasta) return [$nombre, $jp];
    }
    return ['Luna nueva', '新月'];
}

// Cuántos días faltan para la próxima luna llena y la próxima luna nueva.
function luna_proximas(float $edad): array
{
    return [
        'llena' => (int) ceil(fmod(0.5 - $edad + 1, 1) * LUNA_CICLO),
        'nueva' => (int) ceil((1 - $edad) * LUNA_CICLO),
    ];
}
