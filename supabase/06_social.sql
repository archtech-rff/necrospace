set client_min_messages = warning;

-- ============================================================================
--  NECROSPACE · 06_social.sql · lo social: mensajes, eventos, bazar, feed
-- ----------------------------------------------------------------------------
--  Corre DESPUÉS de 01 a 05 (se puede correr más de una vez sin romper nada).
--  Agrega:
--    · perfiles: honmei (tu integrante favorito), banda favorita y ciudad
--    · conversaciones + mensajes ........ mensajes directos (DM) entre dos
--    · eventos + asistencias + charlas .. conciertos en el planeta Tierra; los
--                                         fans los proponen y el admin aprueba
--    · anuncios ......................... bazar de fans: vendo / cambio / busco
--    · publicaciones + reacciones + respuestas ... el feed (Aquelarre)
--    · notificaciones ................... avisos que generan los triggers
--  Reglas de siempre: RLS en todo, escritura columna por columna, y lo que
--  tiene reglas (mensajes, aprobar eventos) pasa por funciones.
-- ============================================================================


-- ── 1. Perfil: honmei, banda y ciudad ───────────────────────────────────────
alter table public.perfiles
  add column if not exists honmei         text not null default '' check (char_length(honmei) <= 80),
  add column if not exists banda_favorita text not null default '' check (char_length(banda_favorita) <= 80),
  add column if not exists ciudad         text not null default '' check (char_length(ciudad) <= 60);
grant update (honmei, banda_favorita, ciudad) on public.perfiles to authenticated;


-- ── 2. Tablas nuevas ────────────────────────────────────────────────────────

-- Bazar de fans: cualquiera publica (no hace falta tienda ni suscripción).
-- El trato se arregla por mensaje directo.
create table if not exists public.anuncios (
  id           bigint generated always as identity primary key,
  autor_id     uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  tipo         text not null check (tipo in ('vendo', 'cambio', 'busco')),
  categoria    text not null default 'otros' check (categoria in ('cheki', 'cd', 'merch', 'ropa', 'revista', 'otros')),
  titulo       text not null check (char_length(btrim(titulo)) between 3 and 100),
  descripcion  text not null default '' check (char_length(descripcion) <= 2000),
  banda        text not null default '' check (char_length(banda) <= 80),
  precio       numeric(10,2) check (precio is null or (precio > 0 and precio <= 100000)),
  ciudad       text not null default '' check (char_length(ciudad) <= 60),
  imagen_path  text,
  estado       text not null default 'activo' check (estado in ('activo', 'cerrado')),
  creado_en    timestamptz not null default now(),
  check (imagen_path is null or imagen_path like autor_id::text || '/%')
);

-- Mensajes directos. Una conversación por pareja (a < b para no repetirla).
create table if not exists public.conversaciones (
  id              bigint generated always as identity primary key,
  usuario_a       uuid not null references public.usuarios (id) on delete cascade,
  usuario_b       uuid not null references public.usuarios (id) on delete cascade,
  anuncio_id      bigint references public.anuncios (id) on delete set null,   -- de qué anuncio empezó
  ultimo_mensaje  timestamptz not null default now(),
  creado_en       timestamptz not null default now(),
  check (usuario_a < usuario_b),
  unique (usuario_a, usuario_b)
);

create table if not exists public.mensajes (
  id               bigint generated always as identity primary key,
  conversacion_id  bigint not null references public.conversaciones (id) on delete cascade,
  autor_id         uuid not null references public.usuarios (id) on delete cascade,
  contenido        text not null check (char_length(btrim(contenido)) between 1 and 2000),
  creado_en        timestamptz not null default now(),
  leido_en         timestamptz
);

-- Eventos: conciertos que se ven en el planeta. lat/lon los pone el sitio
-- a partir de la ciudad elegida.
create table if not exists public.eventos (
  id                bigint generated always as identity primary key,
  propuesto_por     uuid default auth.uid() references public.usuarios (id) on delete set null,
  banda             text not null check (char_length(btrim(banda)) between 1 and 80),
  titulo            text not null default '' check (char_length(titulo) <= 120),
  fecha             date not null,
  hora              time,
  lugar             text not null check (char_length(btrim(lugar)) between 2 and 120),
  ciudad            text not null check (char_length(btrim(ciudad)) between 2 and 60),
  pais              text not null check (char_length(btrim(pais)) between 2 and 60),
  lat               double precision not null check (lat between -90 and 90),
  lon               double precision not null check (lon between -180 and 180),
  enlace            text check (enlace is null or enlace ~ '^https://'),
  descripcion       text not null default '' check (char_length(descripcion) <= 1000),
  estado            text not null default 'propuesto' check (estado in ('propuesto', 'aprobado', 'rechazado')),
  asistentes_count  integer not null default 0 check (asistentes_count >= 0),
  creado_en         timestamptz not null default now(),
  unique (banda, fecha, ciudad)
);

-- Quién va (o le interesa) cada evento.
create table if not exists public.asistencias (
  evento_id   bigint not null references public.eventos (id) on delete cascade,
  usuario_id  uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  tipo        text not null default 'voy' check (tipo in ('voy', 'interesa')),
  creado_en   timestamptz not null default now(),
  primary key (evento_id, usuario_id)
);

-- Charla de cada evento: para buscar compañía, compartir fila, encargos de cheki…
create table if not exists public.charlas (
  id         bigint generated always as identity primary key,
  evento_id  bigint not null references public.eventos (id) on delete cascade,
  autor_id   uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  contenido  text not null check (char_length(btrim(contenido)) between 1 and 500),
  creado_en  timestamptz not null default now()
);

-- Feed (Aquelarre): publicaciones cortas con imagen opcional.
create table if not exists public.publicaciones (
  id                bigint generated always as identity primary key,
  autor_id          uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  contenido         text not null check (char_length(btrim(contenido)) between 1 and 500),
  imagen_path       text,
  reacciones_count  integer not null default 0 check (reacciones_count >= 0),
  respuestas_count  integer not null default 0 check (respuestas_count >= 0),
  creado_en         timestamptz not null default now(),
  check (imagen_path is null or imagen_path like autor_id::text || '/%')
);

create table if not exists public.reacciones (
  publicacion_id  bigint not null references public.publicaciones (id) on delete cascade,
  usuario_id      uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  creado_en       timestamptz not null default now(),
  primary key (publicacion_id, usuario_id)
);

create table if not exists public.respuestas (
  id              bigint generated always as identity primary key,
  publicacion_id  bigint not null references public.publicaciones (id) on delete cascade,
  autor_id        uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  contenido       text not null check (char_length(btrim(contenido)) between 1 and 300),
  creado_en       timestamptz not null default now()
);

-- Notificaciones: las crean los triggers, cada quien ve las suyas.
create table if not exists public.notificaciones (
  id          bigint generated always as identity primary key,
  usuario_id  uuid not null references public.usuarios (id) on delete cascade,
  actor_id    uuid references public.usuarios (id) on delete cascade,
  tipo        text not null check (tipo in ('sigue', 'muro', 'flor', 'reaccion', 'respuesta', 'pagina', 'evento', 'charla')),
  texto       text not null check (char_length(texto) <= 200),
  enlace      text not null check (enlace ~ '^[a-z0-9-]+\.php'),
  leida       boolean not null default false,
  creado_en   timestamptz not null default now()
);

-- Reportes: ahora también de mensajes, anuncios, eventos y publicaciones.
alter table public.reportes drop constraint if exists reportes_tipo_check;
alter table public.reportes add constraint reportes_tipo_check
  check (tipo in ('vela', 'tumba', 'hilo', 'pagina', 'muro', 'producto', 'tienda', 'usuario',
                  'mensaje', 'anuncio', 'evento', 'publicacion', 'charla'));


-- ── 3. Índices ──────────────────────────────────────────────────────────────
create index if not exists anuncios_activos_idx      on public.anuncios (estado, creado_en desc);
create index if not exists mensajes_conversacion_idx on public.mensajes (conversacion_id, id);
create index if not exists conversaciones_b_idx      on public.conversaciones (usuario_b);
create index if not exists eventos_fecha_idx         on public.eventos (estado, fecha);
create index if not exists asistencias_usuario_idx   on public.asistencias (usuario_id);
create index if not exists charlas_evento_idx        on public.charlas (evento_id, creado_en);
create index if not exists publicaciones_fecha_idx   on public.publicaciones (creado_en desc);
create index if not exists respuestas_pub_idx        on public.respuestas (publicacion_id, creado_en);
create index if not exists notificaciones_mias_idx   on public.notificaciones (usuario_id, leida, creado_en desc);


-- ── 4. Funciones ────────────────────────────────────────────────────────────

-- Abre (o encuentra) la conversación con alguien. Devuelve su id.
create or replace function public.abrir_conversacion(p_username text, p_anuncio bigint default null)
returns bigint
language plpgsql security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  otro uuid;
  a uuid; b uuid;
  cid bigint;
begin
  if yo is null then raise exception 'Entra para mandar mensajes.'; end if;
  select id into otro from public.usuarios where username = lower(btrim(p_username));
  if otro is null then raise exception 'Esa cripta no existe.'; end if;
  if otro = yo then raise exception 'No puedes escribirte a ti.'; end if;
  a := least(yo, otro); b := greatest(yo, otro);
  select id into cid from public.conversaciones where usuario_a = a and usuario_b = b;
  if cid is null then
    insert into public.conversaciones (usuario_a, usuario_b, anuncio_id) values (a, b, p_anuncio) returning id into cid;
  elsif p_anuncio is not null then
    update public.conversaciones set anuncio_id = p_anuncio where id = cid;
  end if;
  return cid;
end $$;

-- Manda un mensaje en una conversación propia.
create or replace function public.enviar_mensaje(p_conversacion bigint, p_texto text)
returns bigint
language plpgsql security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  mid bigint;
  recientes integer;
begin
  if not exists (select 1 from public.conversaciones c
                 where c.id = p_conversacion and yo in (c.usuario_a, c.usuario_b)) then
    raise exception 'Esa conversación no es tuya.';
  end if;
  if char_length(btrim(coalesce(p_texto, ''))) not between 1 and 2000 then
    raise exception 'El mensaje lleva entre 1 y 2000 caracteres.';
  end if;
  -- freno contra spam: 20 mensajes por minuto
  select count(*) into recientes from public.mensajes
   where autor_id = yo and creado_en > now() - interval '1 minute';
  if recientes >= 20 then raise exception 'Vas muy rápido. Espera un momento.'; end if;
  insert into public.mensajes (conversacion_id, autor_id, contenido)
    values (p_conversacion, yo, btrim(p_texto)) returning id into mid;
  update public.conversaciones set ultimo_mensaje = now() where id = p_conversacion;
  return mid;
end $$;

-- Marca como leídos los mensajes que me mandaron en una conversación.
create or replace function public.leer_conversacion(p_conversacion bigint)
returns void
language sql security definer
set search_path = ''
as $$
  update public.mensajes m set leido_en = now()
   where m.conversacion_id = p_conversacion
     and m.leido_en is null
     and m.autor_id <> (select auth.uid())
     and exists (select 1 from public.conversaciones c
                 where c.id = p_conversacion and (select auth.uid()) in (c.usuario_a, c.usuario_b));
$$;

-- Mi bandeja: cada conversación con la otra persona, el último mensaje y cuántos sin leer.
create or replace function public.mis_conversaciones()
returns table (id bigint, username text, nombre_visible text, avatar_path text,
               ultimo text, ultimo_mio boolean, ultimo_en timestamptz, sin_leer integer, anuncio_id bigint)
language sql stable security definer
set search_path = ''
as $$
  select c.id, u.username, p.nombre_visible, p.avatar_path,
         m.contenido, m.autor_id = (select auth.uid()), coalesce(m.creado_en, c.creado_en),
         (select count(*)::integer from public.mensajes x
           where x.conversacion_id = c.id and x.leido_en is null and x.autor_id <> (select auth.uid())),
         c.anuncio_id
    from public.conversaciones c
    join public.usuarios u on u.id = case when c.usuario_a = (select auth.uid()) then c.usuario_b else c.usuario_a end
    left join public.perfiles p on p.usuario_id = u.id
    left join lateral (select contenido, autor_id, creado_en from public.mensajes
                        where conversacion_id = c.id order by id desc limit 1) m on true
   where (select auth.uid()) in (c.usuario_a, c.usuario_b)
   order by c.ultimo_mensaje desc
   limit 100
$$;

-- Contadores del friso: mensajes y notificaciones sin leer.
create or replace function public.mis_pendientes()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'mensajes', (select count(*) from public.mensajes m
                   join public.conversaciones c on c.id = m.conversacion_id
                  where (select auth.uid()) in (c.usuario_a, c.usuario_b)
                    and m.autor_id <> (select auth.uid()) and m.leido_en is null),
    'notificaciones', (select count(*) from public.notificaciones
                        where usuario_id = (select auth.uid()) and not leida)
  )
$$;

create or replace function public.leer_notificaciones()
returns void
language sql security definer
set search_path = ''
as $$
  update public.notificaciones set leida = true where usuario_id = (select auth.uid()) and not leida;
$$;

-- Aprobar o rechazar un evento propuesto (solo admin).
create or replace function public.moderar_evento(p_evento bigint, p_estado text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare ev public.eventos;
begin
  if not public.es_admin() then raise exception 'Solo un admin modera eventos.'; end if;
  if p_estado not in ('aprobado', 'rechazado') then raise exception 'Estado inválido.'; end if;
  update public.eventos set estado = p_estado where id = p_evento returning * into ev;
  if ev.id is null then raise exception 'Ese evento no existe.'; end if;
  if ev.propuesto_por is not null then
    insert into public.notificaciones (usuario_id, actor_id, tipo, texto, enlace)
    values (ev.propuesto_por, (select auth.uid()), 'evento',
            case p_estado when 'aprobado' then 'Aprobaron tu evento: ' else 'No se aprobó tu evento: ' end || left(ev.banda, 80),
            'evento.php?id=' || ev.id);
  end if;
end $$;

-- Lo que pasa en la comunidad: publicaciones y actividad reciente, en una lista.
create or replace function public.actividad(p_limite integer default 40, p_solo_sigo boolean default false)
returns table (tipo text, id bigint, autor_id uuid, username text, nombre_visible text, avatar_path text,
               texto text, extra text, imagen_path text, cuenta integer, cuenta2 integer, creado_en timestamptz)
language sql stable security definer
set search_path = ''
as $$
  with todo as (
    select 'publicacion'::text as tipo, p.id, p.autor_id, p.contenido as texto, null::text as extra,
           p.imagen_path, p.reacciones_count as cuenta, p.respuestas_count as cuenta2, p.creado_en
      from public.publicaciones p
    union all
    select 'cancion', t.id, t.autor_id, t.titulo, t.artista, t.portada_url, t.flores_count, 0, t.creado_en
      from public.tumbas t
    union all
    select 'evento', e.id, a.usuario_id, e.banda, e.ciudad || ' · ' || to_char(e.fecha, 'DD/MM/YYYY'), a.tipo, e.asistentes_count, 0, a.creado_en
      from public.asistencias a join public.eventos e on e.id = a.evento_id and e.estado = 'aprobado'
    union all
    select 'anuncio', n.id, n.autor_id, n.titulo, n.tipo, n.imagen_path, 0, 0, n.creado_en
      from public.anuncios n where n.estado = 'activo'
    union all
    select 'hilo', h.id, h.autor_id, h.titulo, h.capitulo, null, h.paginas_count, 0, h.creado_en
      from public.hilos h
  )
  select t.tipo, t.id, t.autor_id, u.username, pf.nombre_visible, pf.avatar_path,
         t.texto, t.extra, t.imagen_path, t.cuenta, t.cuenta2, t.creado_en
    from todo t
    join public.usuarios u on u.id = t.autor_id
    left join public.perfiles pf on pf.usuario_id = u.id
   where not p_solo_sigo
      or t.autor_id = (select auth.uid())
      or exists (select 1 from public.amistades am where am.usuario_id = (select auth.uid()) and am.amigo_id = t.autor_id)
   order by t.creado_en desc
   limit least(greatest(p_limite, 1), 100)
$$;


-- ── 5. Triggers: contadores y notificaciones ────────────────────────────────
create or replace function public.notificar(p_para uuid, p_tipo text, p_texto text, p_enlace text)
returns void
language sql security definer
set search_path = ''
as $$
  insert into public.notificaciones (usuario_id, actor_id, tipo, texto, enlace)
  select p_para, (select auth.uid()), p_tipo, left(coalesce(p_texto, 'Alguien'), 200), p_enlace
   where p_para is not null and (select auth.uid()) is not null   -- lo que se hace desde el editor SQL no avisa
     and p_para <> (select auth.uid());
$$;

create or replace function public.quien_soy()
returns text
language sql stable security definer
set search_path = ''
as $$
  select coalesce(p.nombre_visible, u.username) from public.usuarios u
    left join public.perfiles p on p.usuario_id = u.id where u.id = (select auth.uid())
$$;

create or replace function public.tg_asistencias() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- asistentes_count = cuántos marcaron "voy" (los "me interesa" no cuentan)
  if tg_op in ('INSERT', 'UPDATE') and new.tipo = 'voy' then
    update public.eventos set asistentes_count = asistentes_count + 1 where id = new.evento_id;
  end if;
  if tg_op in ('DELETE', 'UPDATE') and old.tipo = 'voy' then
    update public.eventos set asistentes_count = greatest(asistentes_count - 1, 0) where id = old.evento_id;
  end if;
  return null;
end $$;
drop trigger if exists asistencias_cuenta on public.asistencias;
create trigger asistencias_cuenta after insert or update or delete on public.asistencias
  for each row execute function public.tg_asistencias();

create or replace function public.tg_reacciones() returns trigger
language plpgsql security definer set search_path = '' as $$
declare dueno uuid;
begin
  if tg_op = 'INSERT' then
    update public.publicaciones set reacciones_count = reacciones_count + 1 where id = new.publicacion_id returning autor_id into dueno;
    perform public.notificar(dueno, 'reaccion', public.quien_soy() || ' le dejó una flor a tu publicación', 'aquelarre.php#pub-' || new.publicacion_id);
  else
    update public.publicaciones set reacciones_count = greatest(reacciones_count - 1, 0) where id = old.publicacion_id;
  end if;
  return null;
end $$;
drop trigger if exists reacciones_cuenta on public.reacciones;
create trigger reacciones_cuenta after insert or delete on public.reacciones
  for each row execute function public.tg_reacciones();

create or replace function public.tg_respuestas() returns trigger
language plpgsql security definer set search_path = '' as $$
declare dueno uuid;
begin
  if tg_op = 'INSERT' then
    update public.publicaciones set respuestas_count = respuestas_count + 1 where id = new.publicacion_id returning autor_id into dueno;
    perform public.notificar(dueno, 'respuesta', public.quien_soy() || ' respondió: ' || left(new.contenido, 80), 'aquelarre.php#pub-' || new.publicacion_id);
  else
    update public.publicaciones set respuestas_count = greatest(respuestas_count - 1, 0) where id = old.publicacion_id;
  end if;
  return null;
end $$;
drop trigger if exists respuestas_cuenta on public.respuestas;
create trigger respuestas_cuenta after insert or delete on public.respuestas
  for each row execute function public.tg_respuestas();

-- avisos de cosas que ya existían: te siguen, firman tu muro, flor a tu canción, respuesta a tu hilo
create or replace function public.tg_avisos() returns trigger
language plpgsql security definer set search_path = '' as $$
declare dueno uuid; u text;
begin
  if tg_table_name = 'amistades' then
    select username into u from public.usuarios where id = new.usuario_id;
    perform public.notificar(new.amigo_id, 'sigue', public.quien_soy() || ' ahora te sigue', 'cripta.php?u=' || u);
  elsif tg_table_name = 'muro' then
    select username into u from public.usuarios where id = new.perfil_id;
    perform public.notificar(new.perfil_id, 'muro', public.quien_soy() || ' firmó tu muro: ' || left(new.contenido, 80), 'cripta.php?u=' || u || '#muro');
  elsif tg_table_name = 'flores' then
    select autor_id into dueno from public.tumbas where id = new.tumba_id;
    perform public.notificar(dueno, 'flor', public.quien_soy() || ' le dejó una flor a tu canción', 'tumba.php?id=' || new.tumba_id);
  elsif tg_table_name = 'paginas' then
    select autor_id into dueno from public.hilos where id = new.hilo_id;
    perform public.notificar(dueno, 'pagina', public.quien_soy() || ' respondió tu hilo', 'hilo.php?id=' || new.hilo_id);
  elsif tg_table_name = 'charlas' then
    select propuesto_por into dueno from public.eventos where id = new.evento_id;
    perform public.notificar(dueno, 'charla', public.quien_soy() || ' escribió en la charla de tu evento', 'evento.php?id=' || new.evento_id || '#charla');
  end if;
  return null;
end $$;
drop trigger if exists avisos_amistades on public.amistades;
create trigger avisos_amistades after insert on public.amistades for each row execute function public.tg_avisos();
drop trigger if exists avisos_muro on public.muro;
create trigger avisos_muro after insert on public.muro for each row execute function public.tg_avisos();
drop trigger if exists avisos_flores on public.flores;
create trigger avisos_flores after insert on public.flores for each row execute function public.tg_avisos();
drop trigger if exists avisos_paginas on public.paginas;
create trigger avisos_paginas after insert on public.paginas for each row execute function public.tg_avisos();
drop trigger if exists avisos_charlas on public.charlas;
create trigger avisos_charlas after insert on public.charlas for each row execute function public.tg_avisos();


-- ── 6. Seguridad (RLS) ──────────────────────────────────────────────────────
alter table public.anuncios        enable row level security;
alter table public.conversaciones  enable row level security;
alter table public.mensajes        enable row level security;
alter table public.eventos         enable row level security;
alter table public.asistencias     enable row level security;
alter table public.charlas         enable row level security;
alter table public.publicaciones   enable row level security;
alter table public.reacciones      enable row level security;
alter table public.respuestas      enable row level security;
alter table public.notificaciones  enable row level security;

drop policy if exists "anuncios: activos o míos" on public.anuncios;
create policy "anuncios: activos o míos" on public.anuncios
  for select using (estado = 'activo' or autor_id = (select auth.uid()) or (select public.es_admin()));
drop policy if exists "anuncios: publico con mi cuenta" on public.anuncios;
create policy "anuncios: publico con mi cuenta" on public.anuncios
  for insert to authenticated with check (autor_id = (select auth.uid()));
drop policy if exists "anuncios: edito los míos" on public.anuncios;
create policy "anuncios: edito los míos" on public.anuncios
  for update to authenticated using (autor_id = (select auth.uid())) with check (autor_id = (select auth.uid()));
drop policy if exists "anuncios: borra autor o admin" on public.anuncios;
create policy "anuncios: borra autor o admin" on public.anuncios
  for delete to authenticated using (autor_id = (select auth.uid()) or (select public.es_admin()));

-- Mensajes: solo las dos personas de la conversación. Se escriben por función.
drop policy if exists "conversaciones: las mías" on public.conversaciones;
create policy "conversaciones: las mías" on public.conversaciones
  for select to authenticated using ((select auth.uid()) in (usuario_a, usuario_b));
drop policy if exists "mensajes: de mis conversaciones" on public.mensajes;
create policy "mensajes: de mis conversaciones" on public.mensajes
  for select to authenticated using (exists (
    select 1 from public.conversaciones c where c.id = conversacion_id and (select auth.uid()) in (c.usuario_a, c.usuario_b)));

drop policy if exists "eventos: aprobados, los míos o admin" on public.eventos;
create policy "eventos: aprobados, los míos o admin" on public.eventos
  for select using (estado = 'aprobado' or propuesto_por = (select auth.uid()) or (select public.es_admin()));
drop policy if exists "eventos: propongo con mi cuenta" on public.eventos;
create policy "eventos: propongo con mi cuenta" on public.eventos
  for insert to authenticated with check (propuesto_por = (select auth.uid()) and estado = 'propuesto');
drop policy if exists "eventos: borra quien lo propuso (si no se aprobó) o admin" on public.eventos;
create policy "eventos: borra quien lo propuso (si no se aprobó) o admin" on public.eventos
  for delete to authenticated using ((propuesto_por = (select auth.uid()) and estado <> 'aprobado') or (select public.es_admin()));

drop policy if exists "asistencias: cualquiera puede ver" on public.asistencias;
create policy "asistencias: cualquiera puede ver" on public.asistencias for select using (true);
drop policy if exists "asistencias: me apunto a eventos aprobados" on public.asistencias;
create policy "asistencias: me apunto a eventos aprobados" on public.asistencias
  for insert to authenticated with check (usuario_id = (select auth.uid())
    and exists (select 1 from public.eventos e where e.id = evento_id and e.estado = 'aprobado'));
drop policy if exists "asistencias: cambio la mía" on public.asistencias;
create policy "asistencias: cambio la mía" on public.asistencias
  for update to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
drop policy if exists "asistencias: me borro" on public.asistencias;
create policy "asistencias: me borro" on public.asistencias
  for delete to authenticated using (usuario_id = (select auth.uid()));

drop policy if exists "charlas: cualquiera puede ver" on public.charlas;
create policy "charlas: cualquiera puede ver" on public.charlas for select using (true);
drop policy if exists "charlas: escribo en eventos aprobados" on public.charlas;
create policy "charlas: escribo en eventos aprobados" on public.charlas
  for insert to authenticated with check (autor_id = (select auth.uid())
    and exists (select 1 from public.eventos e where e.id = evento_id and e.estado = 'aprobado'));
drop policy if exists "charlas: borra autor o admin" on public.charlas;
create policy "charlas: borra autor o admin" on public.charlas
  for delete to authenticated using (autor_id = (select auth.uid()) or (select public.es_admin()));

drop policy if exists "publicaciones: cualquiera puede ver" on public.publicaciones;
create policy "publicaciones: cualquiera puede ver" on public.publicaciones for select using (true);
drop policy if exists "publicaciones: publico con mi cuenta" on public.publicaciones;
create policy "publicaciones: publico con mi cuenta" on public.publicaciones
  for insert to authenticated with check (autor_id = (select auth.uid()));
drop policy if exists "publicaciones: borra autor o admin" on public.publicaciones;
create policy "publicaciones: borra autor o admin" on public.publicaciones
  for delete to authenticated using (autor_id = (select auth.uid()) or (select public.es_admin()));

drop policy if exists "reacciones: cualquiera puede ver" on public.reacciones;
create policy "reacciones: cualquiera puede ver" on public.reacciones for select using (true);
drop policy if exists "reacciones: dejo la mía" on public.reacciones;
create policy "reacciones: dejo la mía" on public.reacciones
  for insert to authenticated with check (usuario_id = (select auth.uid()));
drop policy if exists "reacciones: quito la mía" on public.reacciones;
create policy "reacciones: quito la mía" on public.reacciones
  for delete to authenticated using (usuario_id = (select auth.uid()));

drop policy if exists "respuestas: cualquiera puede ver" on public.respuestas;
create policy "respuestas: cualquiera puede ver" on public.respuestas for select using (true);
drop policy if exists "respuestas: respondo con mi cuenta" on public.respuestas;
create policy "respuestas: respondo con mi cuenta" on public.respuestas
  for insert to authenticated with check (autor_id = (select auth.uid()));
drop policy if exists "respuestas: borra autor o admin" on public.respuestas;
create policy "respuestas: borra autor o admin" on public.respuestas
  for delete to authenticated using (autor_id = (select auth.uid()) or (select public.es_admin()));

drop policy if exists "notificaciones: las mías" on public.notificaciones;
create policy "notificaciones: las mías" on public.notificaciones
  for select to authenticated using (usuario_id = (select auth.uid()));


-- ── 7. Permisos ─────────────────────────────────────────────────────────────
revoke all on public.anuncios, public.conversaciones, public.mensajes, public.eventos, public.asistencias,
  public.charlas, public.publicaciones, public.reacciones, public.respuestas, public.notificaciones
from anon, authenticated;

grant select on public.anuncios, public.eventos, public.asistencias, public.charlas,
  public.publicaciones, public.reacciones, public.respuestas to anon, authenticated;
grant select on public.conversaciones, public.mensajes, public.notificaciones to authenticated;

grant insert (tipo, categoria, titulo, descripcion, banda, precio, ciudad, imagen_path),
      update (tipo, categoria, titulo, descripcion, banda, precio, ciudad, imagen_path, estado), delete
  on public.anuncios to authenticated;
grant insert (banda, titulo, fecha, hora, lugar, ciudad, pais, lat, lon, enlace, descripcion), delete
  on public.eventos to authenticated;
grant insert (evento_id, tipo), update (tipo), delete on public.asistencias to authenticated;
grant insert (evento_id, contenido), delete on public.charlas to authenticated;
grant insert (contenido, imagen_path), delete on public.publicaciones to authenticated;
grant insert (publicacion_id), delete on public.reacciones to authenticated;
grant insert (publicacion_id, contenido), delete on public.respuestas to authenticated;

revoke execute on function public.notificar(uuid, text, text, text), public.quien_soy() from public, anon, authenticated;
grant execute on function public.actividad(integer, boolean) to anon, authenticated;
grant execute on function
  public.abrir_conversacion(text, bigint), public.enviar_mensaje(bigint, text),
  public.leer_conversacion(bigint), public.mis_conversaciones(), public.mis_pendientes(),
  public.leer_notificaciones(), public.moderar_evento(bigint, text)
to authenticated;

grant all on public.anuncios, public.conversaciones, public.mensajes, public.eventos, public.asistencias,
  public.charlas, public.publicaciones, public.reacciones, public.respuestas, public.notificaciones
to service_role;
grant execute on all functions in schema public to service_role;


-- ── 8. Eventos reales ya anunciados (aprobados) ─────────────────────────────
--  Fuentes: plastic-tree.com, ritstore.agency, summainferno.com, jame-world.com,
--  vk.gy, infobae.com (revisadas en noviembre de 2026).
insert into public.eventos (propuesto_por, banda, titulo, fecha, hora, lugar, ciudad, pais, lat, lon, enlace, descripcion, estado) values
  (null, 'Versailles', 'Solo live en Chile', '2026-12-03', null, 'Teatro Coliseo', 'Santiago', 'Chile', -33.4489, -70.6693,
   'https://vk.gy/blog/versailles-announced-for-knotfest-2026-in-mexico-and-solo-live-in-chile/', 'Su regreso a Chile después de una década.', 'aprobado'),
  (null, 'Versailles', 'KNOTFEST México 2026', '2026-12-05', null, 'Estadio Fray Nano', 'Ciudad de México', 'México', 19.4326, -99.1332,
   'https://www.jame-world.com/en/news/170853-versailles-announce-two-performances-in-latin-america.html', 'Parte del cartel del festival de Slipknot.', 'aprobado'),
  (null, 'BABYMETAL', 'WORLD TOUR 2026', '2026-12-12', null, 'Estadio Fray Nano', 'Ciudad de México', 'México', 19.4326, -99.1332,
   'https://www.infobae.com/mexico/2026/03/31/babymetal-regresa-a-mexico-en-2026-fecha-lugar-e-invitados-confirmados/', 'Con I Prevail como invitados.', 'aprobado'),
  (null, 'D''espairsRay', 'Primera gira por Latinoamérica', '2027-02-07', null, 'La Maraka', 'Ciudad de México', 'México', 19.4326, -99.1332,
   'https://summainferno.com/en/?p=64209', 'Primera vez de la banda en México.', 'aprobado'),
  (null, 'Plastic Tree', 'Latin America Tour 2027 -Replay-', '2027-03-26', '18:00', 'Teatro Cousiño', 'Santiago', 'Chile', -33.4489, -70.6693,
   'https://summainferno.com/en/plastic-tree-mexico-chile-2027-replay-latam-tour/', 'Gira por sus 30 años de debut; su primer viaje fuera de Japón desde 2018.', 'aprobado'),
  (null, 'Plastic Tree', 'Latin America Tour 2027 -Replay-', '2027-03-28', '18:00', 'La Maraka', 'Ciudad de México', 'México', 19.4326, -99.1332,
   'https://plastic-tree.com/various/live/2026/09/25/plastic-tree-latin-america-tour-2027-replay-2/', 'Se cambió de Foro 1869 a La Maraka (aviso oficial del 13 de octubre).', 'aprobado')
on conflict (banda, fecha, ciudad) do nothing;

-- que la API vea las tablas nuevas de inmediato
notify pgrst, 'reload schema';
