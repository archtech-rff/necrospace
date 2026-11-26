-- NecroSpace · 16: panel de administración completo.
-- Correr DESPUÉS de 01 a 15. Se puede correr más de una vez.
--   · quién está en línea (latido cada minuto)
--   · sanciones: aviso, silencio por días, baneo temporal o permanente
--   · bitácora de todo lo que hace un admin
--   · mini perfil de cada usuario: editar sus datos, óbolos y rol, borrar su contenido o su cuenta
--   · pestaña Base de datos: conteo de tablas, explorador y consola SQL de SOLO LECTURA
-- Todas las funciones de admin revisan es_admin() adentro: aunque alguien llame la API
-- directo, la base no le deja hacer nada si no es admin.

-- ── 1. Columnas nuevas en usuarios ──────────────────────────────────────────
alter table public.usuarios add column if not exists visto_en         timestamptz;
alter table public.usuarios add column if not exists baneado_hasta    timestamptz;   -- 'infinity' = para siempre
alter table public.usuarios add column if not exists ban_motivo       text;
alter table public.usuarios add column if not exists silenciado_hasta timestamptz;
create index if not exists usuarios_visto_idx on public.usuarios (visto_en desc);

-- ── 2. Bitácora de moderación ───────────────────────────────────────────────
-- Sin llave foránea a usuarios a propósito: el registro se queda aunque se borre la cuenta.
create table if not exists public.bitacora (
  id          bigint generated always as identity primary key,
  admin_id    uuid,
  admin_user  text not null default '',
  usuario_id  uuid,
  usuario     text not null default '',
  accion      text not null check (accion in ('aviso', 'silencio', 'quitar_silencio', 'ban', 'desban', 'edicion',
                                              'obolos', 'rol', 'borrar_contenido', 'borrar_cuenta', 'evento')),
  motivo      text not null default '' check (char_length(motivo) <= 500),
  detalle     jsonb not null default '{}'::jsonb,
  hasta       timestamptz,
  creado_en   timestamptz not null default now()
);
create index if not exists bitacora_usuario_idx on public.bitacora (usuario_id, creado_en desc);
create index if not exists bitacora_fecha_idx on public.bitacora (creado_en desc);
alter table public.bitacora enable row level security;
drop policy if exists "bitacora: la ve el admin" on public.bitacora;
create policy "bitacora: la ve el admin" on public.bitacora for select to authenticated using (public.es_admin());
grant select on public.bitacora to authenticated;

-- Avisos de moderación también como notificación.
alter table public.notificaciones drop constraint if exists notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check
  check (tipo in ('sigue', 'muro', 'flor', 'reaccion', 'respuesta', 'pagina', 'evento', 'charla', 'moderacion'));

-- ── 3. Latido: "estoy en línea" ─────────────────────────────────────────────
create or replace function public.latido()
returns void
language sql security definer
set search_path = ''
as $$
  update public.usuarios set visto_en = now()
  where id = (select auth.uid()) and (visto_en is null or visto_en < now() - interval '45 seconds');
$$;

-- Mi resumen ahora también dice si tengo una sanción vigente.
create or replace function public.mi_resumen()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id',               u.id,
    'username',         u.username,
    'rol',              u.rol,
    'obolos',           u.obolos,
    'nombre_visible',   p.nombre_visible,
    'avatar_path',      p.avatar_path,
    'es_vendedor',      public.es_vendedor(u.id),
    'suscripcion_fin',  (select max(s.fin) from public.suscripciones s
                          where s.usuario_id = u.id and not s.cancelada and s.fin > now()),
    'tienda',           (select jsonb_build_object('id', t.id, 'slug', t.slug, 'nombre', t.nombre)
                           from public.tiendas t where t.dueno_id = u.id),
    'baneado_hasta',    case when u.baneado_hasta > now() then u.baneado_hasta end,
    'ban_motivo',       case when u.baneado_hasta > now() then u.ban_motivo end,
    'silenciado_hasta', case when u.silenciado_hasta > now() then u.silenciado_hasta end
  )
  from public.usuarios u
  join public.perfiles p on p.usuario_id = u.id
  where u.id = (select auth.uid())
$$;

-- Mis avisos y sanciones (para que la persona sepa por qué).
create or replace function public.mis_sanciones()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('accion', b.accion, 'motivo', b.motivo, 'hasta', b.hasta, 'creado_en', b.creado_en)
                            order by b.creado_en desc), '[]'::jsonb)
  from public.bitacora b
  where b.usuario_id = (select auth.uid()) and b.accion in ('aviso', 'silencio', 'quitar_silencio', 'ban', 'desban')
$$;

-- ── 4. ¿De quién es lo que se reportó? ──────────────────────────────────────
create or replace function public.reporte_dueno(p_tipo text, p_objetivo text)
returns uuid
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v uuid;
begin
  case p_tipo
    when 'usuario'     then select u.id into v from public.usuarios u where u.id::text = p_objetivo or u.username = p_objetivo;
    when 'vela'        then select x.autor_id into v from public.velas x where x.id::text = p_objetivo;
    when 'tumba'       then select x.autor_id into v from public.tumbas x where x.id::text = p_objetivo;
    when 'hilo'        then select x.autor_id into v from public.hilos x where x.id::text = p_objetivo;
    when 'pagina'      then select x.autor_id into v from public.paginas x where x.id::text = p_objetivo;
    when 'muro'        then select x.autor_id into v from public.muro x where x.id::text = p_objetivo;
    when 'tienda'      then select x.dueno_id into v from public.tiendas x where x.id::text = p_objetivo;
    when 'producto'    then select t.dueno_id into v from public.productos x join public.tiendas t on t.id = x.tienda_id where x.id::text = p_objetivo;
    when 'mensaje'     then select x.autor_id into v from public.mensajes x where x.id::text = p_objetivo;
    when 'anuncio'     then select x.autor_id into v from public.anuncios x where x.id::text = p_objetivo;
    when 'evento'      then select x.propuesto_por into v from public.eventos x where x.id::text = p_objetivo;
    when 'publicacion' then select x.autor_id into v from public.publicaciones x where x.id::text = p_objetivo;
    when 'charla'      then select x.autor_id into v from public.charlas x where x.id::text = p_objetivo;
    else v := null;
  end case;
  return v;
end
$$;

-- ── 5. Funciones del panel ──────────────────────────────────────────────────
create or replace function public.exigir_admin()
returns void
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then raise exception 'Solo un admin puede hacer esto'; end if;
end
$$;

-- Números de arriba del panel.
create or replace function public.admin_resumen()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();
  return jsonb_build_object(
    'usuarios',   (select count(*) from public.usuarios),
    'en_linea',   (select count(*) from public.usuarios where visto_en > now() - interval '5 minutes'),
    'nuevos',     (select count(*) from public.usuarios where creado_en > now() - interval '7 days'),
    'baneados',   (select count(*) from public.usuarios where baneado_hasta > now()),
    'silenciados',(select count(*) from public.usuarios where silenciado_hasta > now()),
    'reportes',   (select count(*) from public.reportes where estado = 'pendiente'),
    'eventos',    (select count(*) from public.eventos where estado = 'propuesto'),
    'publicaciones_hoy', (select count(*) from public.publicaciones where creado_en > now() - interval '1 day'),
    'mensajes_hoy',      (select count(*) from public.mensajes where creado_en > now() - interval '1 day')
  );
end
$$;

-- Lista de usuarios con reportes recibidos y si están en línea.
-- p_filtro: todos | en_linea | reportados | sancionados | admins
-- p_orden:  reportes | recientes | nombre | actividad
create or replace function public.admin_usuarios(p_buscar text default '', p_filtro text default 'todos', p_orden text default 'reportes')
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  perform public.exigir_admin();
  with rep as (
    select public.reporte_dueno(r.tipo, r.objetivo_id) as dueno,
           count(*) as total,
           count(*) filter (where r.estado = 'pendiente') as pendientes
    from public.reportes r group by 1
  ), lista as (
    select u.id, u.username, u.rol, u.obolos, u.creado_en, u.visto_en, u.baneado_hasta, u.silenciado_hasta,
           p.nombre_visible, p.avatar_path,
           coalesce(rep.total, 0) as reportes, coalesce(rep.pendientes, 0) as pendientes,
           (u.visto_en > now() - interval '5 minutes') as en_linea
    from public.usuarios u
    join public.perfiles p on p.usuario_id = u.id
    left join rep on rep.dueno = u.id
    where (coalesce(p_buscar, '') = '' or u.username ilike '%' || p_buscar || '%' or p.nombre_visible ilike '%' || p_buscar || '%')
      and case coalesce(p_filtro, 'todos')
            when 'en_linea'    then u.visto_en > now() - interval '5 minutes'
            when 'reportados'  then coalesce(rep.total, 0) > 0
            when 'sancionados' then u.baneado_hasta > now() or u.silenciado_hasta > now()
            when 'admins'      then u.rol = 'admin'
            else true end
  )
  select coalesce(jsonb_agg(to_jsonb(l) order by
           case when p_orden = 'reportes' then l.reportes end desc nulls last,
           case when p_orden = 'actividad' then l.visto_en end desc nulls last,
           case when p_orden = 'nombre' then l.username end asc,
           l.creado_en desc), '[]'::jsonb)
    into v
  from (select * from lista limit 500) l;
  return v;
end
$$;

-- Todo lo de un usuario para su mini perfil.
create or replace function public.admin_usuario(p_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  perform public.exigir_admin();
  select jsonb_build_object(
    'usuario', to_jsonb(u) - 'ban_motivo' || jsonb_build_object('ban_motivo', u.ban_motivo,
               'en_linea', u.visto_en > now() - interval '5 minutes'),
    'perfil', to_jsonb(p),
    'correo', a.email,
    'ultimo_acceso', a.last_sign_in_at,
    'tienda', (select jsonb_build_object('id', t.id, 'slug', t.slug, 'nombre', t.nombre, 'suspendida', t.suspendida)
                 from public.tiendas t where t.dueno_id = u.id),
    'conteos', jsonb_build_object(
       'publicaciones', (select count(*) from public.publicaciones x where x.autor_id = u.id),
       'mensajes',      (select count(*) from public.mensajes x where x.autor_id = u.id),
       'canciones',     (select count(*) from public.tumbas x where x.autor_id = u.id),
       'hilos',         (select count(*) from public.hilos x where x.autor_id = u.id),
       'paginas',       (select count(*) from public.paginas x where x.autor_id = u.id),
       'anuncios',      (select count(*) from public.anuncios x where x.autor_id = u.id),
       'grabaciones',   (select count(*) from public.grabaciones x where x.autor_id = u.id),
       'susurros',      (select count(*) from public.susurros x where x.autor_id = u.id),
       'seguidores',    (select count(*) from public.amistades x where x.amigo_id = u.id)),
    'reportes', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'tipo', r.tipo, 'objetivo_id', r.objetivo_id,
                    'motivo', r.motivo, 'estado', r.estado, 'creado_en', r.creado_en,
                    'quien', (select q.username from public.usuarios q where q.id = r.reportante_id)) order by r.creado_en desc), '[]'::jsonb)
                 from public.reportes r where public.reporte_dueno(r.tipo, r.objetivo_id) = u.id),
    'contenido', (select coalesce(jsonb_agg(c order by c->>'creado_en' desc), '[]'::jsonb) from (
        (select jsonb_build_object('tipo', 'publicacion', 'id', x.id, 'texto', left(x.contenido, 140), 'creado_en', x.creado_en) c
           from public.publicaciones x where x.autor_id = u.id order by x.creado_en desc limit 8)
        union all
        (select jsonb_build_object('tipo', 'pagina', 'id', x.id, 'texto', left(x.contenido, 140), 'creado_en', x.creado_en)
           from public.paginas x where x.autor_id = u.id order by x.creado_en desc limit 5)
        union all
        (select jsonb_build_object('tipo', 'tumba', 'id', x.id, 'texto', x.titulo || ' · ' || x.artista, 'creado_en', x.creado_en)
           from public.tumbas x where x.autor_id = u.id order by x.creado_en desc limit 5)
        union all
        (select jsonb_build_object('tipo', 'susurro', 'id', x.id, 'texto', x.texto, 'creado_en', x.creado_en)
           from public.susurros x where x.autor_id = u.id order by x.creado_en desc limit 5)
        union all
        (select jsonb_build_object('tipo', 'muro', 'id', x.id, 'texto', left(x.contenido, 140), 'creado_en', x.creado_en)
           from public.muro x where x.autor_id = u.id order by x.creado_en desc limit 5)
      ) s(c)),
    'bitacora', (select coalesce(jsonb_agg(to_jsonb(b) order by b.creado_en desc), '[]'::jsonb)
                 from (select * from public.bitacora b where b.usuario_id = u.id order by b.creado_en desc limit 30) b)
  ) into v
  from public.usuarios u
  join public.perfiles p on p.usuario_id = u.id
  left join auth.users a on a.id = u.id
  where u.id = p_id;
  if v is null then raise exception 'Ese usuario ya no existe'; end if;
  return v;
end
$$;

create or replace function public.anotar(p_usuario uuid, p_accion text, p_motivo text, p_detalle jsonb default '{}'::jsonb, p_hasta timestamptz default null)
returns void
language sql security definer
set search_path = ''
as $$
  insert into public.bitacora (admin_id, admin_user, usuario_id, usuario, accion, motivo, detalle, hasta)
  values ((select auth.uid()), coalesce((select username from public.usuarios where id = (select auth.uid())), ''),
          p_usuario, coalesce((select username from public.usuarios where id = p_usuario), ''),
          p_accion, left(coalesce(p_motivo, ''), 500), coalesce(p_detalle, '{}'::jsonb), p_hasta);
$$;
revoke execute on function public.anotar(uuid, text, text, jsonb, timestamptz) from public, anon, authenticated;

-- Editar los datos de un usuario. p_cambios puede traer: nombre_visible, epitafio, bio,
-- color_acento, username, rol, obolos, quitar_avatar, quitar_banner, quitar_codigo.
create or replace function public.admin_editar_usuario(p_id uuid, p_cambios jsonb, p_motivo text default '')
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  c jsonb := coalesce(p_cambios, '{}'::jsonb);
  v_antes public.usuarios%rowtype;
begin
  perform public.exigir_admin();
  select * into v_antes from public.usuarios where id = p_id;
  if not found then raise exception 'Ese usuario ya no existe'; end if;

  if c ? 'rol' and p_id = (select auth.uid()) and c->>'rol' <> 'admin' then
    raise exception 'No te puedes quitar tu propio rol de admin';
  end if;
  if c ? 'username' and (c->>'username') !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'El nombre de usuario lleva de 3 a 20 caracteres: minúsculas, números o guion bajo';
  end if;
  if c ? 'obolos' and (c->>'obolos')::int < 0 then raise exception 'Los óbolos no pueden ser negativos'; end if;

  update public.usuarios set
    username = coalesce(c->>'username', username),
    rol      = coalesce(c->>'rol', rol),
    obolos   = coalesce((c->>'obolos')::int, obolos)
  where id = p_id;

  update public.perfiles set
    nombre_visible = coalesce(nullif(btrim(c->>'nombre_visible'), ''), nombre_visible),
    epitafio       = coalesce(c->>'epitafio', epitafio),
    bio            = coalesce(c->>'bio', bio),
    color_acento   = case when c ? 'color_acento' then nullif(c->>'color_acento', '') else color_acento end,
    avatar_path    = case when (c->>'quitar_avatar')::boolean then null else avatar_path end,
    banner_path    = case when (c->>'quitar_banner')::boolean then null else banner_path end
  where usuario_id = p_id;

  -- código propio del perfil (columnas de 04_codigo_propio.sql), si existen
  if coalesce((c->>'quitar_codigo')::boolean, false) then
    begin
      execute 'update public.perfiles set html_propio = '''', css_propio = '''' where usuario_id = $1' using p_id;
    exception when undefined_column then null;
    end;
  end if;

  if c ? 'obolos' then
    perform public.anotar(p_id, 'obolos', p_motivo, jsonb_build_object('antes', v_antes.obolos, 'despues', (c->>'obolos')::int));
  end if;
  if c ? 'rol' and c->>'rol' <> v_antes.rol then
    perform public.anotar(p_id, 'rol', p_motivo, jsonb_build_object('antes', v_antes.rol, 'despues', c->>'rol'));
  end if;
  if exists (select 1 from jsonb_object_keys(c - 'obolos' - 'rol')) then
    perform public.anotar(p_id, 'edicion', p_motivo, jsonb_build_object('campos', (select jsonb_agg(k) from jsonb_object_keys(c - 'obolos' - 'rol') k)));
  end if;
  return jsonb_build_object('ok', true);
end
$$;

-- Sanciones. p_tipo: aviso | silencio | quitar_silencio | ban | desban.
-- p_dias: cuántos días (silencio y ban). Ban sin días = para siempre.
create or replace function public.admin_sancionar(p_id uuid, p_tipo text, p_motivo text, p_dias integer default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_hasta timestamptz;
  v_texto text;
begin
  perform public.exigir_admin();
  if p_id = (select auth.uid()) then raise exception 'No te puedes sancionar a ti mismo'; end if;
  if not exists (select 1 from public.usuarios where id = p_id) then raise exception 'Ese usuario ya no existe'; end if;
  if p_tipo not in ('aviso', 'silencio', 'quitar_silencio', 'ban', 'desban') then raise exception 'Sanción desconocida'; end if;
  if p_tipo in ('aviso', 'silencio', 'ban') and char_length(btrim(coalesce(p_motivo, ''))) < 3 then
    raise exception 'Escribe el motivo (lo verá la persona)';
  end if;

  if p_tipo = 'silencio' then
    v_hasta := now() + make_interval(days => greatest(coalesce(p_dias, 1), 1));
    update public.usuarios set silenciado_hasta = v_hasta where id = p_id;
    v_texto := 'Moderación: no puedes publicar hasta el ' || to_char(v_hasta at time zone 'America/Mexico_City', 'DD/MM/YYYY') || '. Motivo: ' || p_motivo;
  elsif p_tipo = 'quitar_silencio' then
    update public.usuarios set silenciado_hasta = null where id = p_id;
    v_texto := 'Moderación: ya puedes volver a publicar.';
  elsif p_tipo = 'ban' then
    v_hasta := case when p_dias is null or p_dias <= 0 then 'infinity'::timestamptz else now() + make_interval(days => p_dias) end;
    update public.usuarios set baneado_hasta = v_hasta, ban_motivo = p_motivo where id = p_id;
  elsif p_tipo = 'desban' then
    update public.usuarios set baneado_hasta = null, ban_motivo = null where id = p_id;
  else
    v_texto := 'Aviso de moderación: ' || p_motivo;
  end if;

  perform public.anotar(p_id, p_tipo, p_motivo, jsonb_build_object('dias', p_dias), v_hasta);
  if v_texto is not null then
    insert into public.notificaciones (usuario_id, actor_id, tipo, texto, enlace)
    values (p_id, (select auth.uid()), 'moderacion', left(v_texto, 200), 'cuenta.php#sanciones');
  end if;
  return jsonb_build_object('ok', true, 'hasta', v_hasta);
end
$$;

-- Borrar una cosa publicada (desde un reporte o desde el mini perfil).
create or replace function public.admin_borrar_contenido(p_tipo text, p_id text, p_motivo text default '')
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_tabla text;
  v_dueno uuid;
begin
  perform public.exigir_admin();
  v_tabla := case p_tipo
    when 'vela' then 'velas' when 'tumba' then 'tumbas' when 'hilo' then 'hilos' when 'pagina' then 'paginas'
    when 'muro' then 'muro' when 'producto' then 'productos' when 'mensaje' then 'mensajes' when 'anuncio' then 'anuncios'
    when 'evento' then 'eventos' when 'publicacion' then 'publicaciones' when 'charla' then 'charlas'
    when 'respuesta' then 'respuestas' when 'grabacion' then 'grabaciones' when 'susurro' then 'susurros'
    else null end;
  if v_tabla is null then raise exception 'Eso no se puede borrar desde aquí'; end if;
  v_dueno := coalesce(public.reporte_dueno(p_tipo, p_id),
    case when p_tipo = 'susurro' then (select autor_id from public.susurros where id::text = p_id)
         when p_tipo = 'grabacion' then (select autor_id from public.grabaciones where id::text = p_id)
         when p_tipo = 'respuesta' then (select autor_id from public.respuestas where id::text = p_id) end);
  execute format('delete from public.%I where id::text = $1', v_tabla) using p_id;
  update public.reportes set estado = 'resuelto', resuelto_por = (select auth.uid())
   where tipo = p_tipo and objetivo_id = p_id and estado = 'pendiente';
  perform public.anotar(v_dueno, 'borrar_contenido', p_motivo, jsonb_build_object('tipo', p_tipo, 'id', p_id));
  return jsonb_build_object('ok', true);
end
$$;

-- Borrar la cuenta completa (y todo lo suyo, en cascada).
create or replace function public.admin_borrar_usuario(p_id uuid, p_motivo text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();
  if p_id = (select auth.uid()) then raise exception 'No puedes borrar tu propia cuenta desde aquí'; end if;
  if char_length(btrim(coalesce(p_motivo, ''))) < 3 then raise exception 'Escribe el motivo'; end if;
  perform public.anotar(p_id, 'borrar_cuenta', p_motivo);
  delete from auth.users where id = p_id;
  delete from public.usuarios where id = p_id;   -- por si no hubo cascada
  return jsonb_build_object('ok', true);
end
$$;

-- Bitácora general.
create or replace function public.admin_bitacora(p_limite integer default 60)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare v jsonb;
begin
  perform public.exigir_admin();
  select coalesce(jsonb_agg(to_jsonb(b) order by b.creado_en desc), '[]'::jsonb) into v
  from (select * from public.bitacora order by creado_en desc limit least(greatest(p_limite, 1), 300)) b;
  return v;
end
$$;

-- ── 6. Base de datos desde el panel ─────────────────────────────────────────
-- Tablas que el panel puede abrir (todas las de la app; nunca las de auth ni storage).
create or replace function public.admin_tablas()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v jsonb := '[]'::jsonb;
  t record;
  n bigint;
begin
  perform public.exigir_admin();
  for t in select c.relname from pg_catalog.pg_class c join pg_catalog.pg_namespace s on s.oid = c.relnamespace
           where s.nspname = 'public' and c.relkind = 'r' order by c.relname loop
    execute format('select count(*) from public.%I', t.relname) into n;
    v := v || jsonb_build_object('tabla', t.relname, 'filas', n);
  end loop;
  return v;
end
$$;

-- Ver una tabla, con búsqueda en todo el texto de cada fila y páginas de 25.
create or replace function public.admin_tabla(p_tabla text, p_buscar text default '', p_pagina integer default 1)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_filas jsonb;
  v_total bigint;
  v_columnas jsonb;
begin
  perform public.exigir_admin();
  if not exists (select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace s on s.oid = c.relnamespace
                 where s.nspname = 'public' and c.relkind = 'r' and c.relname = p_tabla) then
    raise exception 'Esa tabla no existe';
  end if;
  set local transaction_read_only = on;
  select coalesce(jsonb_agg(a.attname order by a.attnum), '[]'::jsonb) into v_columnas
  from pg_catalog.pg_attribute a
  where a.attrelid = ('public.' || quote_ident(p_tabla))::regclass and a.attnum > 0 and not a.attisdropped;
  execute format('select count(*) from public.%I x where $1 = '''' or x::text ilike ''%%'' || $1 || ''%%''', p_tabla)
    into v_total using coalesce(p_buscar, '');
  execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from (select * from public.%I x
                  where $1 = '''' or x::text ilike ''%%'' || $1 || ''%%'' order by 1 desc limit 25 offset $2) x', p_tabla)
    into v_filas using coalesce(p_buscar, ''), (greatest(coalesce(p_pagina, 1), 1) - 1) * 25;
  return jsonb_build_object('tabla', p_tabla, 'columnas', v_columnas, 'filas', v_filas, 'total', v_total);
end
$$;

-- Consola SQL de SOLO LECTURA: la transacción se pone en modo lectura antes de correr
-- la consulta, así que cualquier intento de cambiar algo falla. Máximo 3 segundos y 200 filas.
create or replace function public.admin_consulta(p_sql text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_sql text := btrim(coalesce(p_sql, ''));
  v jsonb;
begin
  perform public.exigir_admin();
  v_sql := regexp_replace(v_sql, ';\s*$', '');
  if v_sql !~* '^(select|with)\s' then raise exception 'Solo se permiten consultas que empiezan con SELECT o WITH'; end if;
  if position(';' in v_sql) > 0 then raise exception 'Una sola consulta a la vez (sin punto y coma)'; end if;
  if v_sql ~* '(\mauth\M|\mstorage\M|\mvault\M|pg_authid|pg_shadow|pg_read|pg_ls|pg_stat_file|lo_import|lo_export|dblink|set_config|pg_sleep)' then
    raise exception 'Esa consulta toca datos internos del sistema';
  end if;
  set local transaction_read_only = on;
  set local statement_timeout = '3s';
  execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from (select * from (%s) q limit 200) t', v_sql) into v;
  return v;
end
$$;

-- ── 7. Permisos ─────────────────────────────────────────────────────────────
revoke execute on function public.latido(), public.mis_sanciones(), public.reporte_dueno(text, text), public.exigir_admin(),
  public.admin_resumen(), public.admin_usuarios(text, text, text), public.admin_usuario(uuid),
  public.admin_editar_usuario(uuid, jsonb, text), public.admin_sancionar(uuid, text, text, integer),
  public.admin_borrar_contenido(text, text, text), public.admin_borrar_usuario(uuid, text), public.admin_bitacora(integer),
  public.admin_tablas(), public.admin_tabla(text, text, integer), public.admin_consulta(text) from public, anon;
grant execute on function public.latido(), public.mis_sanciones(), public.reporte_dueno(text, text), public.exigir_admin(),
  public.admin_resumen(), public.admin_usuarios(text, text, text), public.admin_usuario(uuid),
  public.admin_editar_usuario(uuid, jsonb, text), public.admin_sancionar(uuid, text, text, integer),
  public.admin_borrar_contenido(text, text, text), public.admin_borrar_usuario(uuid, text), public.admin_bitacora(integer),
  public.admin_tablas(), public.admin_tabla(text, text, integer), public.admin_consulta(text) to authenticated;

-- Una persona baneada no puede publicar nada aunque llame la API directo: se le cierran
-- las escrituras principales con una política restrictiva.
create or replace function public.puedo_publicar()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select not exists (select 1 from public.usuarios u where u.id = (select auth.uid())
                     and (u.baneado_hasta > now() or u.silenciado_hasta > now()));
$$;
grant execute on function public.puedo_publicar() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['publicaciones', 'respuestas', 'muro', 'mensajes', 'tumbas', 'hilos', 'paginas',
                           'anuncios', 'charlas', 'susurros', 'grabaciones', 'eventos'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "sancion: no publica" on public.%I', t);
      execute format('create policy "sancion: no publica" on public.%I as restrictive for insert to authenticated with check (public.puedo_publicar())', t);
    end if;
  end loop;
end $$;


-- ── 8. Conciertos encontrados en internet ───────────────────────────────────
-- El buscador de Conciertos consulta Ticketmaster y MusicBrainz desde el navegador.
-- "Agregar a NecroSpace" llama aquí: si lo agrega un admin queda aprobado; si lo
-- agrega cualquier otra persona, queda propuesto y un admin lo revisa.
create or replace function public.importar_evento(p jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id bigint;
  v_estado text := case when public.es_admin() then 'aprobado' else 'propuesto' end;
  v_banda text := btrim(coalesce(p->>'banda', ''));
  v_ciudad text := btrim(coalesce(p->>'ciudad', ''));
  v_pais text := btrim(coalesce(p->>'pais', ''));
  v_lugar text := btrim(coalesce(nullif(p->>'lugar', ''), p->>'ciudad', ''));
  v_fecha date;
  v_lat double precision;
  v_lon double precision;
  v_enlace text := nullif(btrim(coalesce(p->>'enlace', '')), '');
begin
  if (select auth.uid()) is null then raise exception 'Entra para agregar conciertos'; end if;
  if not public.puedo_publicar() then raise exception 'Tu cuenta tiene una sanción vigente'; end if;
  begin
    v_fecha := (p->>'fecha')::date;
    v_lat := (p->>'lat')::double precision;
    v_lon := (p->>'lon')::double precision;
  exception when others then raise exception 'Faltan la fecha o la ubicación del concierto';
  end;
  if v_fecha is null or v_fecha < current_date then raise exception 'Ese concierto ya pasó'; end if;
  if v_lat is null or v_lon is null or v_lat not between -90 and 90 or v_lon not between -180 and 180 then raise exception 'No se encontró dónde es ese concierto'; end if;
  if char_length(v_banda) not between 1 and 80 or char_length(v_ciudad) not between 2 and 60 or char_length(v_pais) not between 2 and 60 then
    raise exception 'Faltan la banda, la ciudad o el país';
  end if;
  if v_enlace is not null and v_enlace !~ '^https://' then v_enlace := null; end if;
  insert into public.eventos (propuesto_por, banda, titulo, fecha, hora, lugar, ciudad, pais, lat, lon, enlace, descripcion, estado)
  values ((select auth.uid()), v_banda, left(coalesce(p->>'titulo', ''), 120), v_fecha,
          case when coalesce(p->>'hora', '') ~ '^\d{2}:\d{2}' then (left(p->>'hora', 5))::time end,
          left(case when char_length(v_lugar) < 2 then v_ciudad else v_lugar end, 120), left(v_ciudad, 60), left(v_pais, 60),
          v_lat, v_lon, v_enlace, left('Encontrado en ' || coalesce(nullif(p->>'fuente', ''), 'internet') || '.', 1000), v_estado)
  on conflict (banda, fecha, ciudad) do nothing
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'ya_estaba', v_id is null, 'estado', v_estado);
end
$$;
revoke execute on function public.importar_evento(jsonb) from public, anon;
grant execute on function public.importar_evento(jsonb) to authenticated;

select 'Listo: panel de administración (16) instalado' as resultado;
