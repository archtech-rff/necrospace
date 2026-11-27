<?php
// Ranking semanal de NecroSpace, estilo Oricon: puesto, flecha contra la semana pasada,
// NEW, semanas en la lista. Lo calcula la base (ranking_semanal, 19_msn_y_ranking.sql).

function ranking_semanal(int $limite = 20): array
{
    try { return sb_rpc('ranking_semanal', ['p_limite' => $limite]) ?: []; }
    catch (ErrorSupabase) { return []; }   // la base aún no tiene 19
}

function ranking_movimiento(array $r): string
{
    if ($r['nuevo'] || $r['puesto_pasado'] === null) return '<span class="rk-mov rk-nuevo" title="Entra esta semana">NEW</span>';
    $d = (int) $r['puesto_pasado'] - (int) $r['puesto'];
    if ($d > 0) return '<span class="rk-mov rk-sube" title="Subió ' . $d . ' lugares">▲' . $d . '</span>';
    if ($d < 0) return '<span class="rk-mov rk-baja" title="Bajó ' . -$d . ' lugares">▼' . -$d . '</span>';
    return '<span class="rk-mov rk-igual" title="Mismo lugar">＝</span>';
}

function ranking_fila(array $r): string
{
    $p = (int) $r['puesto'];
    return '<li class="rk-fila' . ($p <= 3 ? ' rk-top rk-' . $p : '') . '">'
        . '<span class="rk-puesto">' . $p . '</span>'
        . ranking_movimiento($r)
        . '<a class="rk-cancion" href="tumba.php?id=' . (int) $r['id'] . '">' . funda($r['portada_url'], $r['titulo'], $r['artista'], 'funda-rk')
        . '<span class="rk-texto"><strong>' . e($r['titulo']) . '</strong><span>' . e($r['artista']) . '</span></span></a>'
        . '<span class="rk-datos"><b>' . (int) $r['semana'] . '</b> flores esta semana<br><span class="tenue">' . (int) $r['total'] . ' en total · ' . (int) $r['semanas'] . ' sem.</span></span>'
        . '</li>';
}
