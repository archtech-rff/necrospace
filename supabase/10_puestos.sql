set client_min_messages = warning;

-- ============================================================================
--  NECROSPACE · 10_puestos.sql · la fachada de cada puesto en la calle del Mercado
-- ----------------------------------------------------------------------------
--  Corre DESPUÉS de 01 (se puede correr más de una vez sin romper nada).
--  Cada vendedor elige cómo se ve su local y su color. La lista debe
--  coincidir con FACHADAS en inc/mercado.php.
-- ============================================================================

alter table public.tiendas
  add column if not exists fachada text not null default 'toldo',
  add column if not exists color   text not null default '#c2253a';

alter table public.tiendas drop constraint if exists tiendas_fachada_valida;
alter table public.tiendas add constraint tiendas_fachada_valida
  check (fachada in ('toldo', 'neon', 'gotica', 'yatai', 'flyers'));

alter table public.tiendas drop constraint if exists tiendas_color_valido;
alter table public.tiendas add constraint tiendas_color_valido
  check (color ~ '^#[0-9a-fA-F]{6}$');

grant update (fachada, color) on public.tiendas to authenticated;
