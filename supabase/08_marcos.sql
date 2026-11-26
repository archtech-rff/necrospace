set client_min_messages = warning;

-- ============================================================================
--  NECROSPACE · 08_marcos.sql · marco del retrato en la cripta
-- ----------------------------------------------------------------------------
--  Corre DESPUÉS de 06 (se puede correr más de una vez sin romper nada).
--  Cada quien elige un marco para su retrato; las imágenes están en
--  assets/marcos/. La lista debe coincidir con MARCOS en inc/vista.php.
-- ============================================================================

alter table public.perfiles
  add column if not exists marco text not null default '';

alter table public.perfiles drop constraint if exists perfiles_marco_valido;
alter table public.perfiles add constraint perfiles_marco_valido
  check (marco in ('', 'huesos', 'calaveras', 'cruces', 'espinas', 'fotocopia', 'papel', 'tamagotchi'));

grant update (marco) on public.perfiles to authenticated;
