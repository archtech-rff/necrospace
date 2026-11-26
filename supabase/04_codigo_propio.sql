-- ============================================================================
--  NECROSPACE · 04_codigo_propio.sql · criptas editables con HTML y CSS
-- ----------------------------------------------------------------------------
--  Corre después de 01_esquema.sql (se puede correr más de una vez).
--  Agrega a cada perfil dos textos que su dueño escribe, como en el MySpace
--  original:
--    css_propio   → estilos que solo afectan a su cripta
--    html_propio  → adornos y stickers que se muestran dentro de su cripta
--  La base solo guarda el texto. El sitio lo filtra antes de mostrarlo
--  (js/codigo.js): fuera scripts, formularios y todo lo que salga de la cripta.
-- ============================================================================

alter table public.perfiles
  add column if not exists css_propio  text not null default '' check (char_length(css_propio)  <= 20000),
  add column if not exists html_propio text not null default '' check (char_length(html_propio) <= 20000);

-- Cada quien edita solo el suyo (la política RLS "perfiles: edito el mío" ya lo exige).
grant update (css_propio, html_propio) on public.perfiles to authenticated;
