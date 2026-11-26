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
$eventos = array_values(array_filter($todos, fn($e) => ($pais === '' || $e['pais'] === $pais) && ($region === '' || region_de($e['pais']) === $region)));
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
    ['eventos' => eventos_para_mapa($todos)], $todos ? 'Arrastra el planeta para girarlo. Toca un punto para ver sus eventos.' : '');
?>
<div class="eventos">
<section class="eventos-lista" aria-labelledby="proximos">
<div class="eventos-cabeza">
<h2 id="proximos" class="eventos-titulo">Lo que viene</h2>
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
<?= estado('vacio', 'Todavía no hay eventos aprobados aquí. Si sabes de uno, propónlo abajo.') ?>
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
<?php pie();
