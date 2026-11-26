<?php
// Eventos: los conciertos que vienen, sobre un planeta Tierra en 3D. Desde Japón
// salen arcos hacia cada ciudad donde tocará una banda. Los fans proponen eventos
// y un admin los aprueba; cada quien marca si va o si le interesa.
require __DIR__ . '/inc/vista.php';
require __DIR__ . '/inc/eventos.php';

$yo = yo();

if (es_post()) {
    if (!$yo) redirigir('entrar.php?volver=eventos.php#entrar');
    $accion = campo('accion');
    if (in_array($accion, ['voy', 'interesa', 'quitar'], true)) {
        guardar_asistencia((int) campo('evento_id'), $accion, $yo['id']);
        redirigir('eventos.php#evento-' . (int) campo('evento_id'));
    }
    // Conciertos encontrados en internet (uno o varios): la base decide si quedan aprobados (admin) o en revisión.
    if ($accion === 'importar') {
        $lista = json_decode((string) ($_POST['datos'] ?? '[]'), true);
        $resultados = [];
        foreach (array_slice(is_array($lista) ? $lista : [], 0, 80) as $ev) {
            try { $resultados[] = sb_rpc('importar_evento', ['p' => $ev]); }
            catch (ErrorSupabase $error) { $resultados[] = ['ok' => false, 'error' => $error->getMessage()]; }
        }
        if (($_SERVER['HTTP_X_NECRO'] ?? '') === 'importar') {
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['resultados' => $resultados], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $nuevos = count(array_filter($resultados, fn($r) => !empty($r['ok']) && empty($r['ya_estaba'])));
        aviso($nuevos ? ($yo['rol'] === 'admin' ? "Se agregaron $nuevos conciertos al mapa." : 'Gracias: quedó en revisión y aparecerá cuando un admin lo apruebe.') : 'Ese concierto ya estaba en NecroSpace.', $nuevos ? 'exito' : 'info');
        redirigir('eventos.php');
    }
    if ($accion === 'proponer') {
        $ok = intentar(function () {
            $ciudad = CIUDADES[campo('ciudad')] ?? null;
            if (!$ciudad) throw new ErrorSupabase('Elige la ciudad de la lista.');
            $fecha = campo('fecha');
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $fecha) || $fecha < hoy_mx()) throw new ErrorSupabase('La fecha debe ser de hoy en adelante.');
            $hora = campo('hora');
            if ($hora !== '' && !preg_match('/^\d{2}:\d{2}$/', $hora)) throw new ErrorSupabase('La hora va como 20:00.');
            $enlace = campo('enlace');
            if ($enlace !== '' && !preg_match('#^https://\S+$#', $enlace)) throw new ErrorSupabase('El enlace debe empezar con https://');
            if (mb_strlen(campo('banda')) < 1 || mb_strlen(campo('lugar')) < 2) throw new ErrorSupabase('Escribe la banda y el lugar.');
            try {
                sb_insertar('eventos', [
                    'banda' => mb_substr(campo('banda'), 0, 80), 'titulo' => mb_substr(campo('titulo'), 0, 120),
                    'fecha' => $fecha, 'hora' => $hora ?: null, 'lugar' => mb_substr(campo('lugar'), 0, 120),
                    'ciudad' => $ciudad[0], 'pais' => $ciudad[1], 'lat' => $ciudad[2], 'lon' => $ciudad[3],
                    'enlace' => $enlace ?: null, 'descripcion' => mb_substr(campo('descripcion'), 0, 1000),
                ], false);
            } catch (ErrorSupabase $error) {
                throw new ErrorSupabase($error->getMessage() === 'Eso ya existe.' ? 'Ese evento ya está en el mapa (o alguien ya lo propuso).' : $error->getMessage());
            }
        }, 'Gracias. Tu evento quedó en revisión; aparecerá en el mapa cuando un admin lo apruebe.');
        redirigir('eventos.php' . ($ok ? '#proponer' : '#proponer'));
    }
    redirigir('eventos.php');
}

// ── Datos ───────────────────────────────────────────────────────────────────
$pais = trim((string) ($_GET['pais'] ?? ''));
$filtro = ['select' => 'id,banda,titulo,fecha,hora,lugar,ciudad,pais,lat,lon,asistentes_count', 'estado' => 'eq.aprobado', 'fecha' => 'gte.' . hoy_mx(), 'order' => 'fecha.asc', 'limit' => 120];
$todos = sb_leer('eventos', $filtro);
$region = isset(REGIONES[$_GET['region'] ?? '']) ? $_GET['region'] : '';
$banda = trim((string) ($_GET['banda'] ?? ''));
$q = mb_substr(trim((string) ($_GET['q'] ?? '')), 0, 60);
$eventos = array_values(array_filter($todos, fn($e) => ($pais === '' || $e['pais'] === $pais) && ($region === '' || region_de($e['pais']) === $region)
    && ($banda === '' || mb_strtolower($e['banda']) === mb_strtolower($banda))
    && ($q === '' || mb_stripos($e['banda'], $q) !== false || mb_stripos($e['titulo'], $q) !== false)));
// botones por banda: las que más fechas tienen
$porBanda = array_count_values(array_column($todos, 'banda'));
arsort($porBanda);
$bandas = array_slice($porBanda, 0, 30, true);
$filtrando = $banda !== '' || $q !== '';
$paises = array_values(array_unique(array_column($todos, 'pais')));
sort($paises);
$regiones = array_values(array_unique(array_map(fn($e) => region_de($e['pais']), $todos)));

// quién va (retratos) y qué marqué yo
$ids = implode(',', array_map(fn($e) => (int) $e['id'], $eventos));
$van = [];
$mios = [];
if ($ids !== '') {
    foreach (sb_leer('asistencias', ['select' => 'evento_id,tipo,usuario_id,usuarios!asistencias_usuario_id_fkey(username,perfiles(nombre_visible,avatar_path))', 'evento_id' => 'in.(' . $ids . ')', 'order' => 'creado_en.desc', 'limit' => 400]) as $a) {
        if ($a['tipo'] === 'voy') $van[$a['evento_id']][] = persona($a['usuarios']);
        if ($yo && $a['usuario_id'] === $yo['id']) $mios[$a['evento_id']] = $a['tipo'];
    }
}
$pendientes = $yo ? sb_leer('eventos', ['select' => 'id,banda,fecha,ciudad,estado', 'propuesto_por' => 'eq.' . $yo['id'], 'estado' => 'neq.aprobado', 'order' => 'creado_en.desc', 'limit' => 10]) : [];

cabecera('Conciertos', 'eventos', ['portada', 'zonas', 'eventos']);
escena_zona('tierra', '公演', 'Conciertos', 'Las bandas salen de Japón y aterrizan en tu ciudad. Marca a cuáles vas y encuentra con quién ir.',
    ['eventos' => eventos_para_mapa($filtrando ? $eventos : $todos)], $todos ? 'Arrastra el planeta para girarlo. Toca un punto para ver sus eventos.' : '');
?>
<section class="marco buscador-conciertos" data-sombra id="buscar" data-api="<?= e(json_encode(API_CONCIERTOS + ['tmKey' => defined('TICKETMASTER_KEY') ? TICKETMASTER_KEY : ''])) ?>">
<h2 class="marco-titulo">Busca una banda</h2>
<div class="marco-cuerpo">
<form method="get" action="eventos.php#buscar" class="buscador-fila" data-recargar>
<input type="search" name="q" value="<?= e($q) ?>" maxlength="60" placeholder="Plastic Tree, DIR EN GREY, Metallica…" aria-label="Banda o artista" required>
<button type="submit" class="boton">Buscar</button>
</form>
<p class="pista">Busca en NecroSpace y en internet (Ticketmaster y MusicBrainz). Si encuentras una fecha que falta, agrégala al mapa.</p>
<nav class="bandas-chips" aria-label="Ver solo una banda">
<a href="eventos.php"<?= !$filtrando ? ' aria-current="page"' : '' ?>>Todas</a>
<?php foreach ($bandas as $nombreBanda => $n): ?><a href="eventos.php?banda=<?= rawurlencode($nombreBanda) ?>#buscar"<?= mb_strtolower($banda) === mb_strtolower($nombreBanda) ? ' aria-current="page"' : '' ?>><?= e($nombreBanda) ?> <span><?= (int) $n ?></span></a><?php endforeach ?>
</nav>
<?php if ($q !== ''): ?>
<section class="conciertos-web" id="en-linea" aria-live="polite"
  data-q="<?= e($q) ?>" data-sesion="<?= $yo ? '1' : '' ?>" data-admin="<?= $yo && $yo['rol'] === 'admin' ? '1' : '' ?>"
  data-existentes="<?= e(json_encode(array_map(fn($e) => mb_strtolower($e['banda'] . '|' . $e['fecha'] . '|' . $e['ciudad']), $todos), JSON_UNESCAPED_UNICODE)) ?>">
<h3>En internet: «<?= e($q) ?>»</h3>
<p class="en-linea-estado tenue">Buscando conciertos en internet…</p>
<div class="en-linea-lista"></div>
<p class="en-linea-mas tenue">¿No aparece? Búscalo también en
<a href="https://www.songkick.com/search?query=<?= rawurlencode($q) ?>" target="_blank" rel="noopener">Songkick</a>,
<a href="https://www.bandsintown.com/search?search_term=<?= rawurlencode($q) ?>" target="_blank" rel="noopener">Bandsintown</a> o
<a href="https://www.google.com/search?q=<?= rawurlencode($q . ' concierto tour ' . date('Y')) ?>" target="_blank" rel="noopener">Google</a>, y propónlo abajo.</p>
</section>
<?php endif ?>
<?php if ($yo && $yo['rol'] === 'admin'): ?>
<p class="actualizar-conciertos"><button type="button" class="boton boton-chico boton-fantasma" data-actualizar="<?= e(json_encode(array_keys($porBanda), JSON_UNESCAPED_UNICODE)) ?>">Actualizar desde internet las fechas de las <?= count($porBanda) ?> bandas</button> <span class="tenue" data-actualizar-estado></span></p>
<?php endif ?>
</div>
</section>

<div class="eventos">
<section class="eventos-lista" aria-labelledby="proximos">
<div class="eventos-cabeza">
<h2 id="proximos" class="eventos-titulo"><?= $banda !== '' ? 'Lo que viene de ' . e($banda) : ($q !== '' ? 'En NecroSpace: «' . e($q) . '»' : 'Lo que viene') ?></h2>
<?php if (count($paises) > 1): ?>
<nav class="capitulos" aria-label="Regiones">
<a href="eventos.php" data-suave<?= $pais === '' && $region === '' ? ' aria-current="page"' : '' ?>>Todo el mundo</a>
<?php foreach (REGIONES as $clave => [$nombre]): if (!in_array($clave, $regiones, true)) continue; ?><a href="eventos.php?region=<?= $clave ?>" data-suave<?= $region === $clave && $pais === '' ? ' aria-current="page"' : '' ?>><?= e($nombre) ?></a><?php endforeach ?>
</nav>
<form method="get" action="eventos.php" class="eventos-pais">
<label for="ev-pais">País</label>
<select id="ev-pais" name="pais" data-enviar>
<option value="">Todos los países</option>
<?php foreach ($paises as $p): ?><option value="<?= e($p) ?>"<?= $p === $pais ? ' selected' : '' ?>><?= e($p) ?> (<?= count(array_filter($todos, fn($e) => $e['pais'] === $p)) ?>)</option><?php endforeach ?>
</select>
<button type="submit" class="boton boton-chico">Ver</button>
</form>
<?php endif ?>
</div>
<?php if (!$eventos): ?>
<?= estado('vacio', $filtrando ? 'No hay fechas de esa banda en NecroSpace todavía. Mira lo que se encontró en internet arriba.' : 'Todavía no hay eventos aprobados aquí. Si sabes de uno, propónlo abajo.') ?>
<?php else: ?>
<?php $mesActual = ''; foreach ($eventos as $ev):
    $mes = MESES[(int) date('n', strtotime($ev['fecha'])) - 1] . ' ' . date('Y', strtotime($ev['fecha']));
    if ($mes !== $mesActual): $mesActual = $mes; ?>
<h3 class="eventos-mes"><?= e($mes) ?></h3>
<?php endif ?>
<?= boleto($ev, $mios[$ev['id']] ?? null, $van[$ev['id']] ?? [], 'eventos.php' . ($pais !== '' ? '?pais=' . rawurlencode($pais) : ($region !== '' ? '?region=' . $region : ''))) ?>
<?php endforeach ?>
<?php endif ?>
</section>

<aside class="eventos-lado">
<section class="marco" data-sombra id="proponer">
<h2 class="marco-titulo">Proponer un evento</h2>
<div class="marco-cuerpo">
<?php if (!$yo): ?>
<p class="tenue"><a href="entrar.php?volver=eventos.php#entrar">Entra</a> para proponer un evento.</p>
<?php else: ?>
<p class="pista">¿Viene una banda y no está en el mapa? Ponla aquí. Un admin revisa que sea real antes de publicarla.</p>
<form method="post" action="eventos.php" class="formulario">
<?= campo_sello() ?><input type="hidden" name="accion" value="proponer">
<div class="campo"><label for="ev-banda">Banda</label><input id="ev-banda" name="banda" maxlength="80" required placeholder="Plastic Tree"></div>
<div class="campo"><label for="ev-titulo">Gira o nombre del evento <span class="tenue">(opcional)</span></label><input id="ev-titulo" name="titulo" maxlength="120" placeholder="Latin America Tour 2027"></div>
<div class="fila">
<div class="campo"><label for="ev-fecha">Fecha</label><input id="ev-fecha" type="date" name="fecha" required min="<?= hoy_mx() ?>"></div>
<div class="campo"><label for="ev-hora">Hora <span class="tenue">(opcional)</span></label><input id="ev-hora" type="time" name="hora"></div>
</div>
<div class="campo"><label for="ev-ciudad">Ciudad</label><select id="ev-ciudad" name="ciudad" required>
<option value="">Elige la ciudad…</option>
<?php $porRegion = [];
foreach (CIUDADES as $clave => $c) $porRegion[region_de($c[1])][$clave] = $c;
foreach (REGIONES as $r => [$nombreRegion]): if (empty($porRegion[$r])) continue;
    uasort($porRegion[$r], fn($a, $b) => strcoll($a[1] . $a[0], $b[1] . $b[0])); ?>
<optgroup label="<?= e($nombreRegion) ?>">
<?php foreach ($porRegion[$r] as $clave => [$nombre, $pais_]): ?><option value="<?= $clave ?>"><?= e($nombre) ?> · <?= e($pais_) ?></option>
<?php endforeach ?></optgroup>
<?php endforeach ?>
</select></div>
<div class="campo"><label for="ev-lugar">Lugar</label><input id="ev-lugar" name="lugar" maxlength="120" required placeholder="La Maraka"></div>
<div class="campo"><label for="ev-enlace">Enlace oficial <span class="tenue">(boletos o anuncio)</span></label><input id="ev-enlace" type="url" name="enlace" maxlength="300" placeholder="https://"></div>
<div class="campo"><label for="ev-desc">Algo más <span class="tenue">(opcional)</span></label><textarea id="ev-desc" name="descripcion" rows="2" maxlength="1000"></textarea></div>
<div><button type="submit" class="boton">Mandar a revisión</button></div>
</form>
<?php if ($pendientes): ?>
<p class="tenue">Tus propuestas:</p>
<ul class="lista-simple">
<?php foreach ($pendientes as $pe): ?><li><?= e($pe['banda']) ?> · <?= e($pe['ciudad']) ?> · <span class="etiqueta etiqueta-<?= e($pe['estado']) ?>"><?= $pe['estado'] === 'propuesto' ? 'en revisión' : 'no aprobado' ?></span></li><?php endforeach ?>
</ul>
<?php endif ?>
<?php endif ?>
</div>
</section>
</aside>
</div>
<?php pie(['conciertos']);
