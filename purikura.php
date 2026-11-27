<?php
// Cabina de purikura: foto con la cámara (o una que subas), marcos vkei, filtros, stickers
// y letras. Todo se dibuja en el navegador (js/purikura.js); aquí solo se guarda el resultado
// en la Galería o como foto de perfil (misma revisión de imágenes que el resto del sitio).
require __DIR__ . '/inc/vista.php';

$yo = yo();

if (es_post()) {
    header('Content-Type: application/json; charset=utf-8');
    if (!$yo) { http_response_code(401); echo json_encode(['error' => 'Entra para guardar tu purikura.']); exit; }
    try {
        $accion = campo('accion');
        if ($accion === 'galeria') {
            $pie = mb_substr(campo('contenido') ?: 'Purikura en NecroSpace ✧', 0, 500);
            $ruta = sb_subir_imagen('imagen', 'galeria', $yo['id']);
            if (!$ruta) throw new ErrorSupabase('No llegó la foto. Inténtalo otra vez.');
            sb_insertar('publicaciones', ['contenido' => $pie, 'imagen_path' => $ruta], false);
            echo json_encode(['ok' => true, 'ir' => 'galeria.php', 'texto' => 'Tu purikura ya está en la Galería.']);
        } elseif ($accion === 'avatar') {
            $ruta = sb_subir_imagen('imagen', 'avatar', $yo['id']);
            if (!$ruta) throw new ErrorSupabase('No llegó la foto. Inténtalo otra vez.');
            sb_actualizar('perfiles', ['usuario_id' => 'eq.' . $yo['id']], ['avatar_path' => $ruta]);
            echo json_encode(['ok' => true, 'ir' => 'cripta.php?u=' . rawurlencode($yo['username']), 'texto' => 'Ya es tu foto de perfil.']);
        } else {
            throw new ErrorSupabase('No sé qué hacer con eso.');
        }
    } catch (ErrorSupabase $e) {
        http_response_code(422);
        echo json_encode(['error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

// Lo que se puede pegar: los stickers del sitio y los emojis propios.
$stickers = array_map(fn($f) => 'assets/stickers/' . basename($f), glob(__DIR__ . '/assets/stickers/*.svg') ?: []);
$emojis = array_map(fn($n) => 'assets/emojis/' . $n . '.webp', EMOJIS);
$sellos = ['可愛い', '最強', 'V系', '永遠', '♡', 'LOVE', '☆彡', '✟', 'KAWAII', '病み', '天使', '悪魔'];

describir('Cabina de purikura de NecroSpace: tómate una foto, ponle marco visual kei, stickers y brillos, y guárdala.');
cabecera('Cabina de purikura', 'galeria', ['portada', 'zonas', 'purikura']);
zona_cabeza('プリ', 'Cabina de purikura', 'Foto, marco, stickers y brillitos, como en las cabinas de Harajuku.');
?>
<div class="purikura" id="purikura" data-sesion="<?= $yo ? '1' : '' ?>">
<div class="puri-cabina">
<div class="puri-pantalla">
<canvas id="puri-lienzo" width="600" height="800" aria-label="Tu purikura"></canvas>
<video id="puri-video" playsinline muted hidden></video>
<p class="puri-cuenta" id="puri-cuenta" aria-live="assertive"></p>
</div>
<div class="puri-acciones">
<button type="button" class="boton" id="puri-camara">📷 Prender cámara</button>
<button type="button" class="boton" id="puri-foto" hidden>✧ Tomar foto (3, 2, 1…)</button>
<label class="boton boton-fantasma">🖼 Subir una foto<input type="file" id="puri-archivo" accept="image/*" hidden></label>
</div>
</div>

<div class="puri-panel">
<section class="marco"><h2 class="marco-titulo">Marco</h2><div class="marco-cuerpo puri-opciones" id="puri-marcos">
<button type="button" data-marco="lycoris" aria-pressed="true">Lycoris 彼岸花</button>
<button type="button" data-marco="kuro">Kuro 黒</button>
<button type="button" data-marco="kawaii">Gosurori ✟</button>
<button type="button" data-marco="y2k">Y2K cromo</button>
<button type="button" data-marco="nada">Sin marco</button>
</div></section>

<section class="marco"><h2 class="marco-titulo">Filtro</h2><div class="marco-cuerpo puri-opciones" id="puri-filtros">
<button type="button" data-filtro="bihada" aria-pressed="true">Bihada (piel de porcelana)</button>
<button type="button" data-filtro="normal">Normal</button>
<button type="button" data-filtro="mono">Blanco y negro</button>
<button type="button" data-filtro="sepia">Sepia</button>
<button type="button" data-filtro="rosa">Rojo lycoris</button>
<button type="button" data-filtro="xerox">Fotocopia</button>
</div></section>

<section class="marco"><h2 class="marco-titulo">Stickers <span class="tenue">(toca para pegar, arrastra para mover)</span></h2><div class="marco-cuerpo">
<div class="puri-stickers">
<?php foreach ($stickers as $s): ?><button type="button" data-sticker="<?= e($s) ?>"><img src="<?= e($s) ?>" alt="" width="44" height="44" loading="lazy"></button><?php endforeach ?>
<?php foreach ($emojis as $s): ?><button type="button" data-sticker="<?= e($s) ?>"><img src="<?= e($s) ?>" alt="" width="44" height="44" loading="lazy"></button><?php endforeach ?>
</div>
<div class="puri-sellos"><?php foreach ($sellos as $t): ?><button type="button" data-sello="<?= e($t) ?>" lang="ja"><?= e($t) ?></button><?php endforeach ?></div>
<div class="fila puri-texto">
<input type="text" id="puri-texto" maxlength="24" placeholder="Escribe algo: tu nombre, la fecha…" aria-label="Texto para la foto">
<input type="color" id="puri-color" value="#ecefed" aria-label="Color del texto">
<button type="button" class="boton boton-chico" id="puri-agregar-texto">Agregar</button>
</div>
<div class="fila puri-edicion" id="puri-edicion" hidden>
<span class="tenue">Seleccionado:</span>
<button type="button" class="boton boton-chico boton-fantasma" data-editar="mas">＋ Grande</button>
<button type="button" class="boton boton-chico boton-fantasma" data-editar="menos">－ Chico</button>
<button type="button" class="boton boton-chico boton-fantasma" data-editar="girar">↻ Girar</button>
<button type="button" class="boton boton-chico boton-fantasma" data-editar="borrar">✕ Quitar</button>
</div>
<label class="casilla"><input type="checkbox" id="puri-brillos" checked> Brillitos ✧</label>
</div></section>

<section class="marco"><h2 class="marco-titulo">Guardar</h2><div class="marco-cuerpo puri-guardar">
<button type="button" class="boton boton-fantasma" id="puri-descargar">⬇ Descargar</button>
<?php if ($yo): ?>
<input type="text" id="puri-pie" maxlength="500" placeholder="Pie de foto (opcional)" aria-label="Pie de foto">
<button type="button" class="boton" data-guardar="galeria">Colgar en la Galería</button>
<button type="button" class="boton" data-guardar="avatar">Usar como foto de perfil</button>
<?php else: ?>
<p class="tenue"><a href="entrar.php?volver=purikura.php#entrar">Entra</a> para colgarla en la Galería o ponerla de foto de perfil.</p>
<?php endif ?>
<p class="pista" id="puri-estado" aria-live="polite"></p>
</div></section>
</div>
</div>
<?php pie(['purikura']);
