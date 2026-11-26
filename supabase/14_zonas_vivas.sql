set client_min_messages = warning;

-- ============================================================================
--  NECROSPACE · 14_zonas_vivas.sql · Biblioteca, Susurros, llamadas y Salas de voz
-- ----------------------------------------------------------------------------
--  Corre DESPUÉS de 06_social.sql (se puede correr más de una vez).
--
--  · libros_guardados  el estante de cada quien (los libros vienen de Open Library)
--  · susurros          frases cortas que flotan por la pantalla
--  · llamadas          llamadas de voz/video entre dos personas que se escriben
--  · salas_voz         salas de voz que crea la gente para convivir
--  · senales / presencias
--      Las llamadas van directo entre navegadores (WebRTC). Para encontrarse,
--      los navegadores se dejan "señales" aquí. Solo puede leer o escribir
--      señales quien conoce la clave secreta de esa sala o llamada (la clave la
--      da el servidor a quien tiene permiso). Las señales viejas se borran solas.
-- ============================================================================

create or replace function public.clave_nueva()
returns text language sql volatile set search_path = ''
as $$ select replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '') $$;


-- ── Biblioteca ──────────────────────────────────────────────────────────────
create table if not exists public.libros_guardados (
  id          bigint generated always as identity primary key,
  usuario_id  uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  ol_key      text not null check (ol_key ~ '^/works/OL[0-9]+W$'),
  titulo      text not null check (char_length(btrim(titulo)) between 1 and 200),
  autor       text not null default '' check (char_length(autor) <= 200),
  portada_id  bigint check (portada_id > 0),
  anio        integer check (anio between -3000 and 2100),
  estado      text not null default 'quiero' check (estado in ('quiero', 'leyendo', 'leido')),
  nota        text not null default '' check (char_length(nota) <= 500),
  creado_en   timestamptz not null default now(),
  unique (usuario_id, ol_key)
);
create index if not exists libros_guardados_creado_idx on public.libros_guardados (creado_en desc);
alter table public.libros_guardados enable row level security;
drop policy if exists "libros: cualquiera ve los estantes" on public.libros_guardados;
drop policy if exists "libros: guardo en mi estante"       on public.libros_guardados;
drop policy if exists "libros: cambio mi estante"          on public.libros_guardados;
drop policy if exists "libros: quito de mi estante"        on public.libros_guardados;
create policy "libros: cualquiera ve los estantes" on public.libros_guardados for select using (true);
create policy "libros: guardo en mi estante" on public.libros_guardados for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "libros: cambio mi estante" on public.libros_guardados for update to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "libros: quito de mi estante" on public.libros_guardados for delete to authenticated using (usuario_id = (select auth.uid()));
revoke all on public.libros_guardados from anon, authenticated;
grant select on public.libros_guardados to anon, authenticated;
grant insert (ol_key, titulo, autor, portada_id, anio, estado, nota), update (estado, nota), delete on public.libros_guardados to authenticated;


-- ── Susurros ────────────────────────────────────────────────────────────────
create table if not exists public.susurros (
  id         bigint generated always as identity primary key,
  autor_id   uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  texto      text not null check (char_length(btrim(texto)) between 1 and 140),
  creado_en  timestamptz not null default now()
);
create index if not exists susurros_creado_idx on public.susurros (creado_en desc);
alter table public.susurros enable row level security;
drop policy if exists "susurros: cualquiera los oye"     on public.susurros;
drop policy if exists "susurros: susurro con mi cuenta"  on public.susurros;
drop policy if exists "susurros: borra autor o admin"    on public.susurros;
create policy "susurros: cualquiera los oye" on public.susurros for select using (true);
create policy "susurros: susurro con mi cuenta" on public.susurros for insert to authenticated with check (autor_id = (select auth.uid()));
create policy "susurros: borra autor o admin" on public.susurros for delete to authenticated using (autor_id = (select auth.uid()) or (select public.es_admin()));
revoke all on public.susurros from anon, authenticated;
grant select on public.susurros to anon, authenticated;
grant insert (texto), delete on public.susurros to authenticated;

create or replace function public.susurros_limite()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.susurros s where s.autor_id = new.autor_id and s.creado_en > now() - interval '1 day') >= 15 then
    raise exception 'Ya susurraste mucho hoy. Deja que el viento descanse.';
  end if;
  return new;
end;
$$;
drop trigger if exists susurros_limite on public.susurros;
create trigger susurros_limite before insert on public.susurros for each row execute function public.susurros_limite();


-- ── Llamadas (dentro de una conversación de Mensajes) ───────────────────────
create table if not exists public.llamadas (
  id               uuid primary key default gen_random_uuid(),
  conversacion_id  bigint not null references public.conversaciones (id) on delete cascade,
  llama_id         uuid not null references public.usuarios (id) on delete cascade,
  video            boolean not null default false,
  estado           text not null default 'sonando' check (estado in ('sonando', 'en_curso', 'terminada', 'rechazada', 'perdida')),
  clave            text not null default public.clave_nueva(),
  creado_en        timestamptz not null default now(),
  actualizada_en   timestamptz not null default now()
);
create index if not exists llamadas_conv_idx on public.llamadas (conversacion_id, creado_en desc);
alter table public.llamadas enable row level security;
revoke all on public.llamadas from anon, authenticated;   -- todo pasa por las funciones de abajo

-- ¿Soy parte de esa conversación?
create or replace function public.es_de_conversacion(p_conversacion bigint)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.conversaciones c
                  where c.id = p_conversacion and (select auth.uid()) in (c.usuario_a, c.usuario_b))
$$;

-- Llamar: crea la llamada y devuelve su id y su clave.
create or replace function public.llamar(p_conversacion bigint, p_video boolean default false)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v public.llamadas%rowtype;
begin
  if (select auth.uid()) is null then raise exception 'Inicia sesión para continuar'; end if;
  if not public.es_de_conversacion(p_conversacion) then raise exception 'Esa conversación no es tuya.'; end if;
  -- una llamada que seguía sonando en esa conversación se da por perdida
  update public.llamadas set estado = 'perdida', actualizada_en = now()
   where conversacion_id = p_conversacion and estado = 'sonando';
  insert into public.llamadas (conversacion_id, llama_id, video)
  values (p_conversacion, (select auth.uid()), coalesce(p_video, false))
  returning * into v;
  return jsonb_build_object('id', v.id, 'clave', v.clave, 'video', v.video);
end;
$$;

-- Contestar, rechazar o colgar. Devuelve la clave si la llamada sigue viva.
create or replace function public.llamada_estado(p_llamada uuid, p_estado text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v public.llamadas%rowtype;
begin
  select * into v from public.llamadas where id = p_llamada;
  if not found or not public.es_de_conversacion(v.conversacion_id) then raise exception 'Esa llamada no es tuya.'; end if;
  if p_estado not in ('en_curso', 'terminada', 'rechazada') then raise exception 'Estado de llamada no válido.'; end if;
  if v.estado in ('terminada', 'rechazada', 'perdida') then
    return jsonb_build_object('estado', v.estado);
  end if;
  if p_estado = 'en_curso' and v.llama_id = (select auth.uid()) then raise exception 'No puedes contestar tu propia llamada.'; end if;
  update public.llamadas set estado = p_estado, actualizada_en = now() where id = p_llamada;
  return jsonb_build_object('estado', p_estado, 'clave', case when p_estado = 'en_curso' then v.clave end);
end;
$$;

-- ¿Alguien me está llamando? (la última llamada que suena para mí, de hace menos de 45 s)
create or replace function public.llamada_entrante()
returns jsonb language sql security definer set search_path = ''
as $$
  select jsonb_build_object('id', l.id, 'conversacion', l.conversacion_id, 'video', l.video,
           'username', u.username, 'nombre', coalesce(p.nombre_visible, u.username), 'avatar_path', p.avatar_path)
    from public.llamadas l
    join public.conversaciones c on c.id = l.conversacion_id
    join public.usuarios u on u.id = l.llama_id
    left join public.perfiles p on p.usuario_id = l.llama_id
   where l.estado = 'sonando' and l.creado_en > now() - interval '45 seconds'
     and l.llama_id <> (select auth.uid())
     and (select auth.uid()) in (c.usuario_a, c.usuario_b)
   order by l.creado_en desc limit 1
$$;

-- Cómo va una llamada (para quien llama: ¿ya contestaron?)
create or replace function public.llamada_ver(p_llamada uuid)
returns jsonb language sql security definer set search_path = ''
as $$
  select jsonb_build_object('estado', case when l.estado = 'sonando' and l.creado_en < now() - interval '45 seconds' then 'perdida' else l.estado end)
    from public.llamadas l where l.id = p_llamada and public.es_de_conversacion(l.conversacion_id)
$$;


-- ── Salas de voz ────────────────────────────────────────────────────────────
create table if not exists public.salas_voz (
  id                bigint generated always as identity primary key,
  creador_id        uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  nombre            text not null check (char_length(btrim(nombre)) between 2 and 60),
  tema              text not null default '' check (char_length(tema) <= 200),
  actividad         text not null default 'charla' check (actividad in ('charla', 'escucha', 'karaoke', 'juegos', 'estudio', 'idiomas')),
  maximo            integer not null default 6 check (maximo between 2 and 8),
  clave             text not null default public.clave_nueva(),
  creado_en         timestamptz not null default now(),
  ultima_actividad  timestamptz not null default now()
);
create index if not exists salas_voz_actividad_idx on public.salas_voz (ultima_actividad desc);
alter table public.salas_voz enable row level security;
drop policy if exists "salas: cualquiera las ve"      on public.salas_voz;
drop policy if exists "salas: abro con mi cuenta"     on public.salas_voz;
drop policy if exists "salas: cierra creador o admin" on public.salas_voz;
create policy "salas: cualquiera las ve" on public.salas_voz for select using (true);
create policy "salas: abro con mi cuenta" on public.salas_voz for insert to authenticated with check (creador_id = (select auth.uid()));
create policy "salas: cierra creador o admin" on public.salas_voz for delete to authenticated using (creador_id = (select auth.uid()) or (select public.es_admin()));
revoke all on public.salas_voz from anon, authenticated;
-- la clave NO se puede leer directo: se pide con entrar_sala()
grant select (id, creador_id, nombre, tema, actividad, maximo, creado_en, ultima_actividad) on public.salas_voz to anon, authenticated;
grant insert (nombre, tema, actividad, maximo), delete on public.salas_voz to authenticated;

create or replace function public.salas_limite()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.salas_voz s where s.creador_id = new.creador_id and s.ultima_actividad > now() - interval '30 minutes') >= 2 then
    raise exception 'Ya tienes dos salas abiertas. Cierra una para abrir otra.';
  end if;
  return new;
end;
$$;
drop trigger if exists salas_limite on public.salas_voz;
create trigger salas_limite before insert on public.salas_voz for each row execute function public.salas_limite();

-- Entrar a una sala: solo con cuenta. Devuelve la clave para las señales.
create or replace function public.entrar_sala(p_sala bigint)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v public.salas_voz%rowtype;
  dentro integer;
begin
  if (select auth.uid()) is null then raise exception 'Inicia sesión para entrar a una sala.'; end if;
  select * into v from public.salas_voz where id = p_sala;
  if not found then raise exception 'Esa sala ya se cerró.'; end if;
  select count(*) into dentro from public.presencias pr where pr.clave = v.clave and pr.visto_en > now() - interval '12 seconds';
  if dentro >= v.maximo then raise exception 'La sala está llena.'; end if;
  update public.salas_voz set ultima_actividad = now() where id = p_sala;
  return jsonb_build_object('clave', v.clave, 'maximo', v.maximo);
end;
$$;


-- ── Señales y presencia (las usan los navegadores con la clave) ─────────────
create table if not exists public.senales (
  id         bigint generated always as identity primary key,
  clave      text not null,
  de         text not null check (de ~ '^[a-z0-9]{8,40}$'),
  para       text not null check (para ~ '^([a-z0-9]{8,40}|\*)$'),
  tipo       text not null check (tipo in ('oferta', 'respuesta', 'adios', 'colgar')),
  datos      jsonb not null default '{}'::jsonb,
  creado_en  timestamptz not null default now()
);
create index if not exists senales_clave_idx on public.senales (clave, id);
alter table public.senales enable row level security;
revoke all on public.senales from anon, authenticated;

create table if not exists public.presencias (
  clave     text not null,
  peer      text not null check (peer ~ '^[a-z0-9]{8,40}$'),
  nombre    text not null default '' check (char_length(nombre) <= 60),
  avatar    text check (avatar is null or char_length(avatar) <= 300),
  silencio  boolean not null default false,
  visto_en  timestamptz not null default now(),
  primary key (clave, peer)
);
alter table public.presencias enable row level security;
revoke all on public.presencias from anon, authenticated;

-- ¿Esa clave es de algo vivo? (una sala abierta o una llamada que no ha terminado)
create or replace function public.clave_viva(p_clave text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select char_length(coalesce(p_clave, '')) = 64 and (
    exists (select 1 from public.salas_voz s where s.clave = p_clave)
    or exists (select 1 from public.llamadas l where l.clave = p_clave and l.estado in ('sonando', 'en_curso')
                and l.creado_en > now() - interval '6 hours'))
$$;

create or replace function public.senal_enviar(p_clave text, p_de text, p_para text, p_tipo text, p_datos jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.clave_viva(p_clave) then return; end if;   -- ya terminó: no hay a quién avisar
  if octet_length(coalesce(p_datos, '{}'::jsonb)::text) > 30000 then raise exception 'Señal demasiado grande.'; end if;
  insert into public.senales (clave, de, para, tipo, datos) values (p_clave, p_de, p_para, p_tipo, coalesce(p_datos, '{}'::jsonb));
  -- limpieza: las señales duran 2 minutos
  delete from public.senales where creado_en < now() - interval '2 minutes';
end;
$$;

create or replace function public.senal_leer(p_clave text, p_para text, p_desde bigint default 0)
returns table (id bigint, de text, tipo text, datos jsonb)
language sql security definer set search_path = ''
as $$
  select s.id, s.de, s.tipo, s.datos from public.senales s
   where public.clave_viva(p_clave) and s.clave = p_clave and s.id > coalesce(p_desde, 0)
     and (s.para = p_para or s.para = '*') and s.de <> p_para
   order by s.id limit 50
$$;

-- Latido: "sigo aquí". Devuelve quién está (visto en los últimos 10 s), o la fila
-- '_fin' si la sala o la llamada ya terminó.
create or replace function public.sala_latido(p_clave text, p_peer text, p_nombre text, p_avatar text default null, p_silencio boolean default false)
returns table (peer text, nombre text, avatar text, silencio boolean)
language plpgsql security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  -- ya terminó: se avisa con una fila especial (sin error en la consola del navegador)
  if not public.clave_viva(p_clave) then
    return query select '_fin'::text, ''::text, null::text, false;
    return;
  end if;
  insert into public.presencias (clave, peer, nombre, avatar, silencio, visto_en)
  values (p_clave, p_peer, left(coalesce(p_nombre, ''), 60), left(p_avatar, 300), coalesce(p_silencio, false), now())
  on conflict on constraint presencias_pkey do update
    set nombre = excluded.nombre, avatar = excluded.avatar, silencio = excluded.silencio, visto_en = now();
  update public.salas_voz set ultima_actividad = now() where clave = p_clave and ultima_actividad < now() - interval '30 seconds';
  delete from public.presencias where visto_en < now() - interval '2 minutes';
  return query select pr.peer, pr.nombre, pr.avatar, pr.silencio from public.presencias pr
                where pr.clave = p_clave and pr.visto_en > now() - interval '10 seconds' order by pr.peer;
end;
$$;

create or replace function public.sala_salir(p_clave text, p_peer text)
returns void language sql security definer set search_path = ''
as $$ delete from public.presencias where clave = p_clave and peer = p_peer $$;

-- Cuántas personas hay en cada sala ahora (para la lista)
create or replace function public.salas_ocupacion()
returns table (sala bigint, personas integer)
language sql stable security definer set search_path = ''
as $$
  select s.id, count(pr.peer)::integer from public.salas_voz s
    left join public.presencias pr on pr.clave = s.clave and pr.visto_en > now() - interval '12 seconds'
   group by s.id
$$;

revoke all on function public.senal_enviar(text, text, text, text, jsonb) from public;
revoke all on function public.senal_leer(text, text, bigint) from public;
revoke all on function public.sala_latido(text, text, text, text, boolean) from public;
revoke all on function public.sala_salir(text, text) from public;
grant execute on function public.senal_enviar(text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.senal_leer(text, text, bigint) to anon, authenticated;
grant execute on function public.sala_latido(text, text, text, text, boolean) to anon, authenticated;
grant execute on function public.sala_salir(text, text) to anon, authenticated;
grant execute on function public.salas_ocupacion() to anon, authenticated;
revoke all on function public.llamar(bigint, boolean) from public;
revoke all on function public.llamada_estado(uuid, text) from public;
revoke all on function public.llamada_entrante() from public;
revoke all on function public.llamada_ver(uuid) from public;
revoke all on function public.entrar_sala(bigint) from public;
grant execute on function public.llamar(bigint, boolean) to authenticated;
grant execute on function public.llamada_estado(uuid, text) to authenticated;
grant execute on function public.llamada_entrante() to authenticated;
grant execute on function public.llamada_ver(uuid) to authenticated;
grant execute on function public.entrar_sala(bigint) to authenticated;
revoke all on function public.clave_viva(text) from public;
revoke all on function public.clave_nueva() from public;
revoke all on function public.es_de_conversacion(bigint) from public;
grant execute on function public.es_de_conversacion(bigint) to authenticated;
grant execute on function public.clave_nueva() to authenticated;

notify pgrst, 'reload schema';
