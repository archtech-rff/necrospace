-- NecroSpace · 18: gráficas del panel de admin y borrar mi propia cuenta.
-- Correr DESPUÉS de 16. Se puede correr más de una vez.

-- Actividad por día de las últimas semanas (para las gráficas del panel).
create or replace function public.admin_estadisticas(p_dias integer default 14)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_dias integer := least(greatest(coalesce(p_dias, 14), 7), 60);
  v jsonb;
begin
  perform public.exigir_admin();
  with dias as (
    select (current_date - g)::date as dia
    from generate_series(0, v_dias - 1) g
  )
  select jsonb_build_object(
    'dias', (select jsonb_agg(jsonb_build_object(
        'dia', d.dia,
        'usuarios',      (select count(*) from public.usuarios x where x.creado_en::date = d.dia),
        'publicaciones', (select count(*) from public.publicaciones x where x.creado_en::date = d.dia),
        'mensajes',      (select count(*) from public.mensajes x where x.creado_en::date = d.dia),
        'reportes',      (select count(*) from public.reportes x where x.creado_en::date = d.dia)
      ) order by d.dia) from dias d),
    'zonas', jsonb_build_object(
      'Publicaciones', (select count(*) from public.publicaciones),
      'Mensajes',      (select count(*) from public.mensajes),
      'Canciones',     (select count(*) from public.tumbas),
      'Páginas del foro', (select count(*) from public.paginas),
      'Conciertos',    (select count(*) from public.eventos where estado = 'aprobado'),
      'Anuncios',      (select count(*) from public.anuncios),
      'Grabaciones',   (select count(*) from public.grabaciones),
      'Susurros',      (select count(*) from public.susurros))
  ) into v;
  return v;
end
$$;

-- Derecho de cancelación: cada quien puede borrar su propia cuenta con todo lo suyo.
-- (PHP pide antes la contraseña para confirmar que de verdad es la persona.)
create or replace function public.borrar_mi_cuenta()
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid := (select auth.uid());
begin
  if v_id is null then raise exception 'Entra a tu cuenta para borrarla'; end if;
  insert into public.bitacora (admin_id, admin_user, usuario_id, usuario, accion, motivo)
  values (v_id, '(la propia persona)', v_id, coalesce((select username from public.usuarios where id = v_id), ''), 'borrar_cuenta', 'La persona borró su cuenta');
  delete from auth.users where id = v_id;
  delete from public.usuarios where id = v_id;
  return jsonb_build_object('ok', true);
end
$$;

revoke execute on function public.admin_estadisticas(integer), public.borrar_mi_cuenta() from public, anon;
grant execute on function public.admin_estadisticas(integer), public.borrar_mi_cuenta() to authenticated;

select 'Listo: gráficas y borrar mi cuenta (18)' as resultado;
