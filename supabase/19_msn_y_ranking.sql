-- NecroSpace · 19: estado tipo MSN en el perfil y ranking semanal estilo Oricon.
-- Correr DESPUÉS de 18. Se puede correr más de una vez.

-- ── Estado tipo MSN: "♪ Escuchando: Plastic Tree – Sanbika" ──────────────────
alter table public.perfiles add column if not exists estado text not null default ''
  check (char_length(estado) <= 80);
grant update (estado) on public.perfiles to authenticated;

-- ── Ranking semanal (estilo Oricon) ─────────────────────────────────────────
-- Puntos = flores de esta semana × 5 + flores de siempre. Así la lista siempre está llena
-- pero lo que se mueve es lo que la gente está escuchando AHORA. Se compara contra la
-- posición que tenía la semana pasada para las flechas ↑ ↓ y el "NEW".
create or replace function public.ranking_semanal(p_limite integer default 20)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  with corte as (select date_trunc('week', now()) as ini),
  datos as (
    select t.id, t.titulo, t.artista, t.portada_url, t.creado_en, t.flores_count as total,
           count(f.*) filter (where f.creado_en >= c.ini) as semana,
           count(f.*) filter (where f.creado_en >= c.ini - interval '7 days' and f.creado_en < c.ini) as semana_pasada,
           min(f.creado_en) as primera
    from public.tumbas t
    cross join corte c
    left join public.flores f on f.tumba_id = t.id
    group by t.id, c.ini
  ),
  ahora as (
    select d.*, greatest(d.total - d.semana, 0) as antes,
           row_number() over (order by d.semana * 5 + d.total desc, d.creado_en asc, d.id) as puesto,
           case when d.creado_en < (select ini from corte)
                then row_number() over (order by (d.creado_en < (select ini from corte)) desc,
                                                 d.semana_pasada * 5 + greatest(d.total - d.semana, 0) desc, d.creado_en asc, d.id) end as puesto_pasado
    from datos d
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'puesto', a.puesto, 'puesto_pasado', a.puesto_pasado, 'id', a.id, 'titulo', a.titulo, 'artista', a.artista,
    'portada_url', a.portada_url, 'semana', a.semana, 'total', a.total,
    'nuevo', a.creado_en >= (select ini from corte),
    'semanas', greatest(1, ceil(extract(epoch from now() - coalesce(a.primera, a.creado_en)) / 604800.0)::int),
    'desde', (select ini from corte)
  ) order by a.puesto), '[]'::jsonb)
  from (select * from ahora order by puesto limit least(greatest(coalesce(p_limite, 20), 1), 50)) a;
$$;
grant execute on function public.ranking_semanal(integer) to anon, authenticated;

select 'Listo: estado MSN y ranking semanal (19)' as resultado;
