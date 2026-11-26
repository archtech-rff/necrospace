-- ============================================================================
--  NECROSPACE · Base de datos (Supabase / PostgreSQL)
--  01_esquema.sql · tablas, funciones, triggers, seguridad y almacenamiento
-- ----------------------------------------------------------------------------
--  Cómo usarlo
--    Supabase → SQL Editor → pega TODO este archivo → Run.
--    Después corre 02_semilla.sql y al final 03_verificar.sql.
--    Para empezar de cero mientras desarrollas: 00_reset.sql (borra todo).
--
--  Idea general de seguridad
--    · Leer            = tablas, filtradas con RLS (Row Level Security).
--    · Escribir simple = tablas, pero solo en las columnas con permiso.
--    · Dinero, óbolos y reglas del sitio = funciones (RPC) de este archivo.
--    · Confirmar pagos = solo el servidor (Edge Functions con la secret key).
--
--  Índice
--    1. Tablas (19)             5. Funciones del sitio (RPC)
--    2. Índices                 6. Funciones solo-servidor (pagos)
--    3. Funciones de apoyo      7. Seguridad: RLS + permisos (GRANT)
--    4. Triggers                8. Imágenes (Storage)
-- ============================================================================


-- ============================================================================
-- 1. TABLAS
-- ============================================================================

-- ── Identidad ───────────────────────────────────────────────────────────────

-- Cuenta de cada persona. El correo y la contraseña viven en auth.users
-- (Supabase Auth); aquí solo va lo público.
create table public.usuarios (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  rol        text not null default 'usuario' check (rol in ('usuario', 'admin')),
  obolos     integer not null default 0 check (obolos >= 0),
  creado_en  timestamptz not null default now()
);

-- Catálogo de cosas que se compran con óbolos: temas de cripta, insignias y
-- tipos de vela. Va antes que "perfiles" porque el perfil apunta a ellas.
create table public.reliquias (
  id             integer generated always as identity primary key,
  slug           text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  nombre         text not null,
  descripcion    text not null default '',
  tipo           text not null check (tipo in ('tema', 'insignia', 'vela')),
  precio_obolos  integer not null check (precio_obolos >= 0),
  datos          jsonb not null default '{}'::jsonb,
  activa         boolean not null default true,
  creado_en      timestamptz not null default now()
);

-- La cripta: perfil estilo MySpace (1 a 1 con usuarios).
create table public.perfiles (
  usuario_id         uuid primary key references public.usuarios (id) on delete cascade,
  nombre_visible     text not null check (char_length(btrim(nombre_visible)) between 1 and 40),
  epitafio           text not null default '' check (char_length(epitafio) <= 160),
  bio                text not null default '' check (char_length(bio) <= 2000),
  avatar_path        text,
  banner_path        text,
  color_acento       text check (color_acento ~ '^#[0-9a-fA-F]{6}$'),
  cancion_deezer_id  bigint,
  cancion_titulo     text check (char_length(cancion_titulo) <= 200),
  cancion_artista    text check (char_length(cancion_artista) <= 200),
  cancion_portada    text check (cancion_portada ~ '^https://([a-z0-9-]+\.)*(dzcdn\.net|deezer\.com)/'),
  tema_id            integer references public.reliquias (id) on delete set null,
  insignia_id        integer references public.reliquias (id) on delete set null,
  visitas            integer not null default 0 check (visitas >= 0),
  -- Las imágenes solo pueden ser archivos de la carpeta propia en Storage.
  check (avatar_path is null or avatar_path like usuario_id::text || '/%'),
  check (banner_path is null or banner_path like usuario_id::text || '/%')
);

-- "Aquelarre": a quién sigue cada quien. en_top = lugar en su Top 8.
create table public.amistades (
  usuario_id  uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  amigo_id    uuid not null references public.usuarios (id) on delete cascade,
  en_top      smallint check (en_top between 1 and 8),
  creado_en   timestamptz not null default now(),
  primary key (usuario_id, amigo_id),
  check (usuario_id <> amigo_id)
);

-- Comentarios en el muro de una cripta.
create table public.muro (
  id         bigint generated always as identity primary key,
  perfil_id  uuid not null references public.usuarios (id) on delete cascade,
  autor_id   uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  contenido  text not null check (char_length(btrim(contenido)) between 1 and 500),
  creado_en  timestamptz not null default now()
);

-- Qué reliquias tiene cada usuario.
create table public.inventario (
  usuario_id    uuid not null references public.usuarios (id) on delete cascade,
  reliquia_id   integer not null references public.reliquias (id) on delete cascade,
  adquirida_en  timestamptz not null default now(),
  primary key (usuario_id, reliquia_id)
);

-- ── Comunidad ───────────────────────────────────────────────────────────────

-- Capilla: confesiones anónimas. Nadie más ve autor_id (ver velas_vivas()).
create table public.velas (
  id            bigint generated always as identity primary key,
  autor_id      uuid not null references public.usuarios (id) on delete cascade,
  mensaje       text not null check (char_length(btrim(mensaje)) between 1 and 280),
  reliquia_id   integer references public.reliquias (id) on delete set null,
  encendida_en  timestamptz not null default now(),
  se_apaga_en   timestamptz not null,
  avivadas      integer not null default 0 check (avivadas >= 0),
  check (se_apaga_en > encendida_en)
);

-- Quién avivó qué vela (una vez por persona).
create table public.llamas (
  vela_id     bigint not null references public.velas (id) on delete cascade,
  usuario_id  uuid not null references public.usuarios (id) on delete cascade,
  creado_en   timestamptz not null default now(),
  primary key (vela_id, usuario_id)
);

-- Cementerio: cada lápida es una canción con su epitafio (reseña).
create table public.tumbas (
  id            bigint generated always as identity primary key,
  autor_id      uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  deezer_id     bigint not null,
  titulo        text not null check (char_length(btrim(titulo)) between 1 and 200),
  artista       text not null check (char_length(btrim(artista)) between 1 and 200),
  album         text check (char_length(album) <= 200),
  portada_url   text check (portada_url ~ '^https://([a-z0-9-]+\.)*(dzcdn\.net|deezer\.com)/'),
  epitafio      text not null check (char_length(btrim(epitafio)) between 1 and 1000),
  flores_count  integer not null default 0 check (flores_count >= 0),
  creado_en     timestamptz not null default now(),
  unique (autor_id, deezer_id)
);

-- Flores = votos a una lápida (una por persona).
create table public.flores (
  tumba_id    bigint not null references public.tumbas (id) on delete cascade,
  usuario_id  uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  creado_en   timestamptz not null default now(),
  primary key (tumba_id, usuario_id)
);

-- Grimorio: el foro. Cada hilo pertenece a un capítulo.
create table public.hilos (
  id                bigint generated always as identity primary key,
  autor_id          uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  capitulo          text not null check (capitulo in ('musica', 'conciertos', 'estilo', 'videojuegos', 'aquelarre')),
  titulo            text not null check (char_length(btrim(titulo)) between 3 and 120),
  contenido         text not null check (char_length(btrim(contenido)) between 1 and 5000),
  fijado            boolean not null default false,
  cerrado           boolean not null default false,
  paginas_count     integer not null default 0 check (paginas_count >= 0),
  ultima_actividad  timestamptz not null default now(),
  creado_en         timestamptz not null default now()
);

-- Respuestas de un hilo ("páginas" del grimorio).
create table public.paginas (
  id         bigint generated always as identity primary key,
  hilo_id    bigint not null references public.hilos (id) on delete cascade,
  autor_id   uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  contenido  text not null check (char_length(btrim(contenido)) between 1 and 5000),
  creado_en  timestamptz not null default now()
);

-- Moderación: reportes de cualquier contenido.
create table public.reportes (
  id             bigint generated always as identity primary key,
  reportante_id  uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  tipo           text not null check (tipo in ('vela', 'tumba', 'hilo', 'pagina', 'muro', 'producto', 'tienda', 'usuario')),
  objetivo_id    text not null check (char_length(objetivo_id) between 1 and 64),
  motivo         text not null check (char_length(btrim(motivo)) between 3 and 500),
  estado         text not null default 'pendiente' check (estado in ('pendiente', 'resuelto', 'descartado')),
  resuelto_por   uuid references public.usuarios (id) on delete set null,
  creado_en      timestamptz not null default now(),
  unique (reportante_id, tipo, objetivo_id)
);

-- ── Mercado negro ───────────────────────────────────────────────────────────

-- Una tienda por vendedor. Solo es visible si su dueño tiene suscripción activa.
create table public.tiendas (
  id           bigint generated always as identity primary key,
  dueno_id     uuid not null unique default auth.uid() references public.usuarios (id) on delete cascade,
  slug         text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  nombre       text not null check (char_length(btrim(nombre)) between 2 and 60),
  descripcion  text not null default '' check (char_length(descripcion) <= 1000),
  logo_path    text,
  banner_path  text,
  activa       boolean not null default true,    -- el dueño la abre o la cierra
  suspendida   boolean not null default false,   -- la suspende un admin
  creado_en    timestamptz not null default now(),
  check (logo_path is null or logo_path like dueno_id::text || '/%'),
  check (banner_path is null or banner_path like dueno_id::text || '/%')
);

create table public.productos (
  id           bigint generated always as identity primary key,
  tienda_id    bigint not null references public.tiendas (id) on delete cascade,
  nombre       text not null check (char_length(btrim(nombre)) between 2 and 100),
  descripcion  text not null default '' check (char_length(descripcion) <= 2000),
  precio       numeric(10,2) not null check (precio > 0 and precio <= 100000),
  stock        integer not null default 0 check (stock >= 0),
  imagen_path  text,
  categoria    text not null default 'otros' check (categoria in ('ropa', 'accesorios', 'musica', 'arte', 'maquillaje', 'otros')),
  activo       boolean not null default true,
  creado_en    timestamptz not null default now()
);

-- Un pedido = una compra en UNA tienda. Lo crea la función crear_pedido().
create table public.pedidos (
  id            bigint generated always as identity primary key,
  comprador_id  uuid not null references public.usuarios (id) on delete cascade,
  tienda_id     bigint not null references public.tiendas (id) on delete cascade,
  total         numeric(10,2) not null check (total > 0),
  comision      numeric(10,2) not null check (comision >= 0 and comision <= total),
  estado        text not null default 'pendiente' check (estado in ('pendiente', 'pagado', 'enviado', 'entregado', 'cancelado')),
  entrega       text not null default '' check (char_length(entrega) <= 500),
  creado_en     timestamptz not null default now(),
  pagado_en     timestamptz
);

-- Renglones del pedido. Guarda nombre y precio del momento de la compra.
create table public.pedido_items (
  id               bigint generated always as identity primary key,
  pedido_id        bigint not null references public.pedidos (id) on delete cascade,
  producto_id      bigint references public.productos (id) on delete set null,
  nombre_producto  text not null,
  cantidad         integer not null check (cantidad between 1 and 20),
  precio_unitario  numeric(10,2) not null check (precio_unitario > 0),
  unique (pedido_id, producto_id)
);

-- ── Dinero ──────────────────────────────────────────────────────────────────

-- Cada intento de cobro en dinero real (modo prueba). Su id viaja a Mercado
-- Pago como external_reference.
create table public.pagos (
  id                uuid primary key default gen_random_uuid(),
  usuario_id        uuid not null references public.usuarios (id) on delete cascade,
  concepto          text not null check (concepto in ('suscripcion', 'obolos', 'pedido')),
  monto             numeric(10,2) not null check (monto > 0),
  moneda            text not null default 'MXN' check (moneda = 'MXN'),
  estado            text not null default 'pendiente' check (estado in ('pendiente', 'aprobado', 'rechazado', 'cancelado')),
  proveedor         text not null default 'mercadopago' check (proveedor in ('mercadopago', 'simulado')),
  obolos            integer check (obolos > 0),                                      -- solo si concepto = 'obolos'
  pedido_id         bigint unique references public.pedidos (id) on delete cascade,  -- solo si concepto = 'pedido'
  mp_preference_id  text,
  mp_payment_id     text unique,
  creado_en         timestamptz not null default now(),
  aprobado_en       timestamptz,
  check ((concepto = 'obolos') = (obolos is not null)),
  check ((concepto = 'pedido') = (pedido_id is not null))
);

-- Suscripción de vendedor: 30 días por pago. "Ser vendedor" = tener una vigente.
create table public.suscripciones (
  id          bigint generated always as identity primary key,
  usuario_id  uuid not null references public.usuarios (id) on delete cascade,
  pago_id     uuid not null unique references public.pagos (id) on delete cascade,
  inicio      timestamptz not null,
  fin         timestamptz not null,
  cancelada   boolean not null default false,
  creado_en   timestamptz not null default now(),
  check (fin > inicio)
);

comment on table public.usuarios      is 'Cuenta pública de cada persona: username, rol y saldo de óbolos.';
comment on table public.reliquias     is 'Catálogo de ítems virtuales (temas, insignias, velas) que se compran con óbolos.';
comment on table public.perfiles      is 'La cripta: perfil personalizable estilo MySpace.';
comment on table public.amistades     is 'Aquelarre: a quién sigue cada usuario y su Top 8.';
comment on table public.muro          is 'Comentarios que otros dejan en una cripta.';
comment on table public.inventario    is 'Reliquias que posee cada usuario.';
comment on table public.velas         is 'Capilla: confesiones anónimas que se apagan solas.';
comment on table public.llamas        is 'Registro de quién avivó cada vela (una vez por persona).';
comment on table public.tumbas        is 'Cementerio: canciones enterradas con su epitafio (reseña).';
comment on table public.flores        is 'Votos a una lápida.';
comment on table public.hilos         is 'Grimorio: hilos del foro, agrupados por capítulo.';
comment on table public.paginas       is 'Respuestas dentro de un hilo.';
comment on table public.reportes      is 'Reportes de contenido para moderación.';
comment on table public.tiendas       is 'Mercado negro: tienda de un vendedor con suscripción activa.';
comment on table public.productos     is 'Productos de cada tienda.';
comment on table public.pedidos       is 'Compras hechas en una tienda.';
comment on table public.pedido_items  is 'Productos incluidos en cada pedido.';
comment on table public.pagos         is 'Cobros en dinero: suscripciones, paquetes de óbolos y pedidos.';
comment on table public.suscripciones is 'Periodos pagados como vendedor.';


-- ============================================================================
-- 2. ÍNDICES
-- ============================================================================

create unique index amistades_top_unico   on public.amistades (usuario_id, en_top) where en_top is not null;
create index amistades_amigo_idx          on public.amistades (amigo_id);
create index muro_perfil_idx              on public.muro (perfil_id, creado_en desc);
create index velas_vivas_idx              on public.velas (se_apaga_en);
create index velas_autor_idx              on public.velas (autor_id);
create index tumbas_recientes_idx         on public.tumbas (creado_en desc);
create index tumbas_populares_idx         on public.tumbas (flores_count desc, creado_en desc);
create index tumbas_deezer_idx            on public.tumbas (deezer_id);
create index hilos_capitulo_idx           on public.hilos (capitulo, fijado desc, ultima_actividad desc);
create index paginas_hilo_idx             on public.paginas (hilo_id, creado_en);
create index reportes_estado_idx          on public.reportes (estado, creado_en desc);
create index productos_tienda_idx         on public.productos (tienda_id);
create index productos_categoria_idx      on public.productos (categoria) where activo;
create index pedidos_comprador_idx        on public.pedidos (comprador_id, creado_en desc);
create index pedidos_tienda_idx           on public.pedidos (tienda_id, creado_en desc);
create index pedido_items_pedido_idx      on public.pedido_items (pedido_id);
create index pagos_usuario_idx            on public.pagos (usuario_id, creado_en desc);
create index suscripciones_usuario_idx    on public.suscripciones (usuario_id, fin desc);


-- ============================================================================
-- 3. FUNCIONES DE APOYO
--    "security definer" = corren con permisos del dueño de la base, así pueden
--    consultar tablas privadas sin exponerlas. search_path vacío por seguridad.
-- ============================================================================

-- Precios y reglas del sitio en un solo lugar. Cambia aquí y cambia en todo.
create or replace function public.precios()
returns jsonb
language sql immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'moneda',             'MXN',
    'suscripcion_mxn',    99,
    'suscripcion_dias',   30,
    'comision_pct',       8,
    'obolos_bienvenida',  50,
    'vela_horas',         24,
    'vela_max_vivas',     3,
    'avivar_horas',       6,
    'paquetes_obolos', jsonb_build_array(
      jsonb_build_object('id', 'punado', 'nombre', 'Puñado de óbolos', 'obolos', 100, 'mxn', 19),
      jsonb_build_object('id', 'bolsa',  'nombre', 'Bolsa de óbolos',  'obolos', 300, 'mxn', 49),
      jsonb_build_object('id', 'cofre',  'nombre', 'Cofre de óbolos',  'obolos', 800, 'mxn', 99)
    )
  )
$$;

create or replace function public.es_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.usuarios u
    where u.id = (select auth.uid()) and u.rol = 'admin'
  )
$$;

-- ¿Tiene suscripción de vendedor vigente?
create or replace function public.es_vendedor(p_usuario uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.suscripciones s
    where s.usuario_id = p_usuario
      and not s.cancelada
      and now() >= s.inicio and now() < s.fin
  )
$$;

-- ¿La tienda se muestra al público?
create or replace function public.tienda_visible(p_tienda bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.tiendas t
    where t.id = p_tienda
      and t.activa and not t.suspendida
      and public.es_vendedor(t.dueno_id)
  )
$$;

create or replace function public.es_dueno_tienda(p_tienda bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.tiendas t
    where t.id = p_tienda and t.dueno_id = (select auth.uid())
  )
$$;

create or replace function public.username_valido(p_username text)
returns boolean
language sql immutable
set search_path = ''
as $$
  select p_username ~ '^[a-z0-9_]{3,20}$'
     and p_username <> all (array['admin', 'necropolis', 'soporte', 'moderador', 'sistema'])
$$;

-- Crea la fila de usuario + perfil para una cuenta de auth.users.
-- La usan el trigger de registro y la reparación del final de este archivo.
create or replace function public.crear_alma(p_id uuid, p_meta jsonb)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_username  text := lower(btrim(coalesce(p_meta ->> 'username', '')));
  v_nombre    text := btrim(coalesce(p_meta ->> 'nombre_visible', ''));
  v_generico  text := 'alma_' || substr(replace(p_id::text, '-', ''), 1, 10);
  v_regalo    integer := (public.precios() ->> 'obolos_bienvenida')::integer;
begin
  if exists (select 1 from public.usuarios u where u.id = p_id) then
    return;
  end if;

  -- Si el username viene mal o ya existe, se asigna uno genérico (luego se
  -- cambia con cambiar_username) para que el registro nunca truene.
  if not public.username_valido(v_username)
     or exists (select 1 from public.usuarios u where u.username = v_username) then
    v_username := v_generico;
  end if;
  if v_nombre = '' or char_length(v_nombre) > 40 then
    v_nombre := v_username;
  end if;

  begin
    insert into public.usuarios (id, username, obolos) values (p_id, v_username, v_regalo);
  exception when unique_violation then
    insert into public.usuarios (id, username, obolos) values (p_id, v_generico, v_regalo);
  end;

  insert into public.perfiles (usuario_id, nombre_visible) values (p_id, v_nombre);
end
$$;


-- ============================================================================
-- 4. TRIGGERS
-- ============================================================================

-- Al registrarse alguien en Supabase Auth se crean su usuario y su cripta.
create or replace function public.tg_nuevo_usuario()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform public.crear_alma(new.id, coalesce(new.raw_user_meta_data, '{}'::jsonb));
  return new;
end
$$;

drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.tg_nuevo_usuario();

-- Mantiene tumbas.flores_count.
create or replace function public.tg_contar_flores()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.tumbas set flores_count = flores_count + 1 where id = new.tumba_id;
    return new;
  end if;
  update public.tumbas set flores_count = greatest(flores_count - 1, 0) where id = old.tumba_id;
  return old;
end
$$;

create trigger flores_contador
  after insert or delete on public.flores
  for each row execute function public.tg_contar_flores();

-- Mantiene hilos.paginas_count y hilos.ultima_actividad.
create or replace function public.tg_contar_paginas()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.hilos
       set paginas_count = paginas_count + 1, ultima_actividad = now()
     where id = new.hilo_id;
    return new;
  end if;
  update public.hilos set paginas_count = greatest(paginas_count - 1, 0) where id = old.hilo_id;
  return old;
end
$$;

create trigger paginas_contador
  after insert or delete on public.paginas
  for each row execute function public.tg_contar_paginas();


-- ============================================================================
-- 5. FUNCIONES DEL SITIO (RPC)
--    Desde el front:  const { data, error } = await supabase.rpc('nombre', {...})
--    Los "raise exception" traen mensajes en español listos para mostrarse.
-- ============================================================================

-- ── Cuenta y cripta ─────────────────────────────────────────────────────────

create or replace function public.username_disponible(p_username text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.username_valido(lower(btrim(coalesce(p_username, ''))))
     and not exists (
       select 1 from public.usuarios u
       where u.username = lower(btrim(coalesce(p_username, '')))
     )
$$;

create or replace function public.cambiar_username(p_username text)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_nuevo text := lower(btrim(coalesce(p_username, '')));
begin
  if v_uid is null then
    raise exception 'Inicia sesión para continuar';
  end if;
  if not public.username_valido(v_nuevo) then
    raise exception 'El nombre de usuario debe tener de 3 a 20 caracteres: letras minúsculas, números o guion bajo';
  end if;
  begin
    update public.usuarios set username = v_nuevo where id = v_uid;
  exception when unique_violation then
    raise exception 'Ese nombre de usuario ya está tomado';
  end;
  return v_nuevo;
end
$$;

-- Todo lo que el encabezado necesita saber de quien tiene la sesión abierta.
-- Devuelve null si no hay sesión.
create or replace function public.mi_resumen()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id',              u.id,
    'username',        u.username,
    'rol',             u.rol,
    'obolos',          u.obolos,
    'nombre_visible',  p.nombre_visible,
    'avatar_path',     p.avatar_path,
    'es_vendedor',     public.es_vendedor(u.id),
    'suscripcion_fin', (select max(s.fin) from public.suscripciones s
                         where s.usuario_id = u.id and not s.cancelada and s.fin > now()),
    'tienda',          (select jsonb_build_object('id', t.id, 'slug', t.slug, 'nombre', t.nombre)
                          from public.tiendas t where t.dueno_id = u.id)
  )
  from public.usuarios u
  join public.perfiles p on p.usuario_id = u.id
  where u.id = (select auth.uid())
$$;

-- Una cripta completa en una sola llamada (el muro se pide aparte, paginado).
-- Devuelve null si el username no existe.
create or replace function public.cripta(p_username text)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'usuario', jsonb_build_object(
      'id', u.id, 'username', u.username, 'rol', u.rol, 'creado_en', u.creado_en),
    'perfil', jsonb_build_object(
      'nombre_visible', p.nombre_visible,
      'epitafio',       p.epitafio,
      'bio',            p.bio,
      'avatar_path',    p.avatar_path,
      'banner_path',    p.banner_path,
      'color_acento',   p.color_acento,
      'visitas',        p.visitas,
      'cancion', case when p.cancion_deezer_id is null then null else jsonb_build_object(
        'deezer_id', p.cancion_deezer_id, 'titulo', p.cancion_titulo,
        'artista', p.cancion_artista, 'portada', p.cancion_portada) end),
    'tema',     (select jsonb_build_object('id', r.id, 'slug', r.slug, 'nombre', r.nombre, 'datos', r.datos)
                   from public.reliquias r where r.id = p.tema_id),
    'insignia', (select jsonb_build_object('id', r.id, 'slug', r.slug, 'nombre', r.nombre, 'datos', r.datos)
                   from public.reliquias r where r.id = p.insignia_id),
    'es_vendedor', public.es_vendedor(u.id),
    'tienda',   (select jsonb_build_object('slug', t.slug, 'nombre', t.nombre)
                   from public.tiendas t where t.dueno_id = u.id and public.tienda_visible(t.id)),
    'top',      coalesce((
                  select jsonb_agg(jsonb_build_object(
                           'username', au.username, 'nombre_visible', ap.nombre_visible,
                           'avatar_path', ap.avatar_path, 'en_top', a.en_top) order by a.en_top)
                    from public.amistades a
                    join public.usuarios au on au.id = a.amigo_id
                    join public.perfiles ap on ap.usuario_id = a.amigo_id
                   where a.usuario_id = u.id and a.en_top is not null), '[]'::jsonb),
    'sigue_a',    (select count(*) from public.amistades a where a.usuario_id = u.id),
    'seguidores', (select count(*) from public.amistades a where a.amigo_id = u.id),
    'tumbas',     (select count(*) from public.tumbas t where t.autor_id = u.id),
    'lo_sigo',    exists (select 1 from public.amistades a
                           where a.usuario_id = (select auth.uid()) and a.amigo_id = u.id),
    'es_mia',     coalesce(u.id = (select auth.uid()), false)
  )
  from public.usuarios u
  join public.perfiles p on p.usuario_id = u.id
  where u.username = lower(btrim(coalesce(p_username, '')))
$$;

-- Top 8: pone a alguien que ya sigo en un lugar del 1 al 8 (si el lugar estaba
-- ocupado, lo libera). p_lugar null = sacarlo del top.
create or replace function public.fijar_top(p_amigo_id uuid, p_lugar integer default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Inicia sesión para continuar';
  end if;
  if p_lugar is not null and p_lugar not between 1 and 8 then
    raise exception 'El Top va del 1 al 8';
  end if;
  if not exists (select 1 from public.amistades a
                  where a.usuario_id = v_uid and a.amigo_id = p_amigo_id) then
    raise exception 'Primero agrégalo a tu aquelarre';
  end if;

  if p_lugar is not null then
    update public.amistades set en_top = null
     where usuario_id = v_uid and en_top = p_lugar and amigo_id <> p_amigo_id;
  end if;
  update public.amistades set en_top = p_lugar
   where usuario_id = v_uid and amigo_id = p_amigo_id;
end
$$;

-- Contador de visitas (no cuenta las del dueño).
create or replace function public.registrar_visita(p_usuario uuid)
returns void
language sql security definer
set search_path = ''
as $$
  update public.perfiles
     set visitas = visitas + 1
   where usuario_id = p_usuario
     and p_usuario is distinct from (select auth.uid())
$$;

-- ── Relicario: comprar y equipar reliquias con óbolos ───────────────────────

-- Devuelve el saldo de óbolos que queda.
create or replace function public.comprar_reliquia(p_reliquia_id integer)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_rel   public.reliquias%rowtype;
  v_saldo integer;
begin
  if v_uid is null then
    raise exception 'Inicia sesión para continuar';
  end if;
  select * into v_rel from public.reliquias r where r.id = p_reliquia_id and r.activa;
  if not found then
    raise exception 'Esa reliquia no existe';
  end if;
  if exists (select 1 from public.inventario i
              where i.usuario_id = v_uid and i.reliquia_id = p_reliquia_id) then
    raise exception 'Ya tienes esta reliquia';
  end if;

  -- Cobro atómico: solo descuenta si alcanza.
  update public.usuarios
     set obolos = obolos - v_rel.precio_obolos
   where id = v_uid and obolos >= v_rel.precio_obolos
  returning obolos into v_saldo;
  if not found then
    raise exception 'No te alcanzan los óbolos';
  end if;

  insert into public.inventario (usuario_id, reliquia_id) values (v_uid, p_reliquia_id);
  return v_saldo;
end
$$;

-- p_tipo: 'tema' o 'insignia'. p_reliquia_id null = quitarla.
-- Las reliquias de precio 0 se pueden equipar sin comprarlas.
create or replace function public.equipar_reliquia(p_tipo text, p_reliquia_id integer default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_rel public.reliquias%rowtype;
begin
  if v_uid is null then
    raise exception 'Inicia sesión para continuar';
  end if;
  if p_tipo is null or p_tipo not in ('tema', 'insignia') then
    raise exception 'Solo se pueden equipar temas e insignias';
  end if;

  if p_reliquia_id is not null then
    select * into v_rel from public.reliquias r
     where r.id = p_reliquia_id and r.tipo = p_tipo and r.activa;
    if not found then
      raise exception 'Esa reliquia no existe';
    end if;
    if v_rel.precio_obolos > 0 and not exists (
         select 1 from public.inventario i
          where i.usuario_id = v_uid and i.reliquia_id = p_reliquia_id) then
      raise exception 'Primero consigue esta reliquia en el Relicario';
    end if;
  end if;

  if p_tipo = 'tema' then
    update public.perfiles set tema_id = p_reliquia_id where usuario_id = v_uid;
  else
    update public.perfiles set insignia_id = p_reliquia_id where usuario_id = v_uid;
  end if;
end
$$;

-- ── Capilla: velas ──────────────────────────────────────────────────────────

-- Devuelve el id de la vela. p_reliquia_id = tipo de vela especial (opcional).
create or replace function public.encender_vela(p_mensaje text, p_reliquia_id integer default null)
returns bigint
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_reglas  jsonb := public.precios();
  v_horas   integer := (v_reglas ->> 'vela_horas')::integer;
  v_max     integer := (v_reglas ->> 'vela_max_vivas')::integer;
  v_mensaje text := btrim(coalesce(p_mensaje, ''));
  v_rel     public.reliquias%rowtype;
  v_id      bigint;
begin
  if v_uid is null then
    raise exception 'Inicia sesión para encender una vela';
  end if;
  if char_length(v_mensaje) not between 1 and 280 then
    raise exception 'Tu confesión debe tener entre 1 y 280 caracteres';
  end if;
  if (select count(*) from public.velas v
       where v.autor_id = v_uid and v.se_apaga_en > now()) >= v_max then
    raise exception 'Ya tienes % velas encendidas. Espera a que una se apague.', v_max;
  end if;

  if p_reliquia_id is not null then
    select * into v_rel from public.reliquias r
     where r.id = p_reliquia_id and r.tipo = 'vela' and r.activa;
    if not found then
      raise exception 'Ese tipo de vela no existe';
    end if;
    if v_rel.precio_obolos > 0 and not exists (
         select 1 from public.inventario i
          where i.usuario_id = v_uid and i.reliquia_id = p_reliquia_id) then
      raise exception 'Primero consigue esta vela en el Relicario';
    end if;
    v_horas := coalesce((v_rel.datos ->> 'horas')::integer, v_horas);
  end if;

  insert into public.velas (autor_id, mensaje, reliquia_id, se_apaga_en)
  values (v_uid, v_mensaje, p_reliquia_id, now() + make_interval(hours => v_horas))
  returning id into v_id;
  return v_id;
end
$$;

-- Avivar la vela de otra persona: +6 h (tope: 7 días desde ahora), una vez por
-- persona. Devuelve la nueva hora en que se apaga.
create or replace function public.avivar_vela(p_vela_id bigint)
returns timestamptz
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_horas integer := (public.precios() ->> 'avivar_horas')::integer;
  v_vela  public.velas%rowtype;
  v_fin   timestamptz;
begin
  if v_uid is null then
    raise exception 'Inicia sesión para avivar una vela';
  end if;
  select * into v_vela from public.velas v
   where v.id = p_vela_id and v.se_apaga_en > now()
   for update;
  if not found then
    raise exception 'Esta vela ya se apagó';
  end if;
  if v_vela.autor_id = v_uid then
    raise exception 'No puedes avivar tu propia vela';
  end if;

  begin
    insert into public.llamas (vela_id, usuario_id) values (p_vela_id, v_uid);
  exception when unique_violation then
    raise exception 'Ya avivaste esta vela';
  end;

  update public.velas
     set avivadas = avivadas + 1,
         se_apaga_en = greatest(
           se_apaga_en,
           least(se_apaga_en + make_interval(hours => v_horas), now() + interval '7 days'))
   where id = p_vela_id
  returning se_apaga_en into v_fin;
  return v_fin;
end
$$;

-- Apagar (borrar) una vela: su autor o un admin.
create or replace function public.apagar_vela(p_vela_id bigint)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Inicia sesión para continuar';
  end if;
  delete from public.velas v
   where v.id = p_vela_id and (v.autor_id = v_uid or public.es_admin());
  if not found then
    raise exception 'No puedes apagar esta vela';
  end if;
end
$$;

-- Lo que ve todo el mundo en la Capilla. NO incluye quién escribió cada vela.
create or replace function public.velas_vivas()
returns table (
  id            bigint,
  mensaje       text,
  vela_slug     text,
  vela_datos    jsonb,
  encendida_en  timestamptz,
  se_apaga_en   timestamptz,
  avivadas      integer,
  es_mia        boolean,
  ya_avive      boolean
)
language sql stable security definer
set search_path = ''
as $$
  select v.id,
         v.mensaje,
         r.slug,
         coalesce(r.datos, '{}'::jsonb),
         v.encendida_en,
         v.se_apaga_en,
         v.avivadas,
         coalesce(v.autor_id = (select auth.uid()), false),
         exists (select 1 from public.llamas l
                  where l.vela_id = v.id and l.usuario_id = (select auth.uid()))
    from public.velas v
    left join public.reliquias r on r.id = v.reliquia_id
   where v.se_apaga_en > now()
   order by v.encendida_en desc
   limit 200
$$;

-- ── Dinero: iniciar cobros ──────────────────────────────────────────────────

-- Crea un pago pendiente y devuelve su id. El monto lo decide la base, nunca
-- el navegador.  p_concepto: 'suscripcion' | 'obolos' (con p_paquete).
-- Para pedidos de tienda se usa crear_pedido().
create or replace function public.iniciar_pago(p_concepto text, p_paquete text default null)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_reglas jsonb := public.precios();
  v_paq    jsonb;
  v_id     uuid;
begin
  if v_uid is null then
    raise exception 'Inicia sesión para continuar';
  end if;

  if p_concepto = 'suscripcion' then
    insert into public.pagos (usuario_id, concepto, monto)
    values (v_uid, 'suscripcion', (v_reglas ->> 'suscripcion_mxn')::numeric)
    returning id into v_id;

  elsif p_concepto = 'obolos' then
    select e into v_paq
      from jsonb_array_elements(v_reglas -> 'paquetes_obolos') e
     where e ->> 'id' = p_paquete;
    if v_paq is null then
      raise exception 'Ese paquete de óbolos no existe';
    end if;
    insert into public.pagos (usuario_id, concepto, monto, obolos)
    values (v_uid, 'obolos', (v_paq ->> 'mxn')::numeric, (v_paq ->> 'obolos')::integer)
    returning id into v_id;

  else
    raise exception 'Concepto de pago inválido';
  end if;

  return v_id;
end
$$;

-- ── Mercado negro: pedidos ──────────────────────────────────────────────────

-- p_items: [{"producto_id": 1, "cantidad": 2}, ...]  (todos de la misma tienda)
-- Calcula el total con los precios de la base, crea pedido + renglones + pago
-- pendiente. Devuelve {pedido_id, pago_id, total}.
create or replace function public.crear_pedido(p_tienda_id bigint, p_items jsonb, p_entrega text default '')
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  v_pct       numeric := (public.precios() ->> 'comision_pct')::numeric;
  v_dueno     uuid;
  v_item      record;
  v_prod      public.productos%rowtype;
  v_total     numeric(10,2) := 0;
  v_comision  numeric(10,2);
  v_pedido_id bigint;
  v_pago_id   uuid;
begin
  if v_uid is null then
    raise exception 'Inicia sesión para comprar';
  end if;

  select t.dueno_id into v_dueno from public.tiendas t where t.id = p_tienda_id;
  if not found or not public.tienda_visible(p_tienda_id) then
    raise exception 'Esta tienda no está disponible';
  end if;
  if v_dueno = v_uid then
    raise exception 'No puedes comprar en tu propia tienda';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Tu pedido está vacío';
  end if;
  if jsonb_array_length(p_items) > 30 then
    raise exception 'Demasiados productos en un solo pedido';
  end if;
  if char_length(coalesce(p_entrega, '')) > 500 then
    raise exception 'Los datos de entrega son demasiado largos';
  end if;

  -- 1) Validar y sumar.
  for v_item in
    select (e ->> 'producto_id')::bigint as producto_id,
           sum((e ->> 'cantidad')::integer)::integer as cantidad
      from jsonb_array_elements(p_items) e
     group by 1
  loop
    select * into v_prod from public.productos p
     where p.id = v_item.producto_id and p.tienda_id = p_tienda_id and p.activo;
    if not found then
      raise exception 'Un producto de tu pedido ya no está disponible';
    end if;
    if v_item.cantidad is null or v_item.cantidad < 1 or v_item.cantidad > 20 then
      raise exception 'Cantidad inválida para "%"', v_prod.nombre;
    end if;
    if v_prod.stock < v_item.cantidad then
      raise exception 'No hay suficiente stock de "%"', v_prod.nombre;
    end if;
    v_total := v_total + v_prod.precio * v_item.cantidad;
  end loop;

  v_comision := round(v_total * v_pct / 100, 2);

  -- 2) Guardar pedido, renglones y pago pendiente.
  insert into public.pedidos (comprador_id, tienda_id, total, comision, entrega)
  values (v_uid, p_tienda_id, v_total, v_comision, btrim(coalesce(p_entrega, '')))
  returning id into v_pedido_id;

  insert into public.pedido_items (pedido_id, producto_id, nombre_producto, cantidad, precio_unitario)
  select v_pedido_id, p.id, p.nombre, x.cantidad, p.precio
    from (
      select (e ->> 'producto_id')::bigint as producto_id,
             sum((e ->> 'cantidad')::integer)::integer as cantidad
        from jsonb_array_elements(p_items) e
       group by 1
    ) x
    join public.productos p on p.id = x.producto_id;

  insert into public.pagos (usuario_id, concepto, monto, pedido_id)
  values (v_uid, 'pedido', v_total, v_pedido_id)
  returning id into v_pago_id;

  return jsonb_build_object('pedido_id', v_pedido_id, 'pago_id', v_pago_id, 'total', v_total);
end
$$;

-- Cambios de estado permitidos:
--   vendedor:   pagado → enviado → entregado
--   comprador:  pendiente → cancelado
create or replace function public.actualizar_pedido(p_pedido_id bigint, p_estado text)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_ped   public.pedidos%rowtype;
  v_dueno uuid;
begin
  if v_uid is null then
    raise exception 'Inicia sesión para continuar';
  end if;
  select * into v_ped from public.pedidos p where p.id = p_pedido_id for update;
  if not found then
    raise exception 'Pedido no encontrado';
  end if;
  select t.dueno_id into v_dueno from public.tiendas t where t.id = v_ped.tienda_id;
  if v_uid <> v_dueno and v_uid <> v_ped.comprador_id then
    raise exception 'Pedido no encontrado';
  end if;

  if v_uid = v_dueno
     and ((v_ped.estado = 'pagado'  and p_estado = 'enviado')
       or (v_ped.estado = 'enviado' and p_estado = 'entregado')) then
    update public.pedidos set estado = p_estado where id = p_pedido_id;

  elsif v_uid = v_ped.comprador_id and v_ped.estado = 'pendiente' and p_estado = 'cancelado' then
    update public.pedidos set estado = 'cancelado' where id = p_pedido_id;
    update public.pagos set estado = 'cancelado'
     where pedido_id = p_pedido_id and estado = 'pendiente';

  else
    raise exception 'No puedes pasar este pedido de "%" a "%"', v_ped.estado, coalesce(p_estado, '');
  end if;

  return p_estado;
end
$$;

-- Resumen de ventas de mi tienda (ya pagadas).
create or replace function public.ganancias_tienda()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'pedidos',  count(*),
    'ventas',   coalesce(sum(p.total), 0),
    'comision', coalesce(sum(p.comision), 0),
    'neto',     coalesce(sum(p.total - p.comision), 0)
  )
  from public.pedidos p
  join public.tiendas t on t.id = p.tienda_id
  where t.dueno_id = (select auth.uid())
    and p.estado in ('pagado', 'enviado', 'entregado')
$$;

-- ── Moderación (solo admin) ─────────────────────────────────────────────────

create or replace function public.resolver_reporte(p_reporte_id bigint, p_estado text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede hacer esto';
  end if;
  if p_estado is null or p_estado not in ('resuelto', 'descartado', 'pendiente') then
    raise exception 'Estado de reporte inválido';
  end if;
  update public.reportes
     set estado = p_estado,
         resuelto_por = case when p_estado = 'pendiente' then null else auth.uid() end
   where id = p_reporte_id;
  if not found then
    raise exception 'Reporte no encontrado';
  end if;
end
$$;

create or replace function public.suspender_tienda(p_tienda_id bigint, p_suspendida boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede hacer esto';
  end if;
  update public.tiendas set suspendida = coalesce(p_suspendida, false) where id = p_tienda_id;
  if not found then
    raise exception 'Tienda no encontrada';
  end if;
end
$$;

create or replace function public.moderar_hilo(p_hilo_id bigint, p_fijado boolean, p_cerrado boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede hacer esto';
  end if;
  update public.hilos
     set fijado  = coalesce(p_fijado, fijado),
         cerrado = coalesce(p_cerrado, cerrado)
   where id = p_hilo_id;
  if not found then
    raise exception 'Hilo no encontrado';
  end if;
end
$$;


-- ============================================================================
-- 6. FUNCIONES SOLO-SERVIDOR
--    Solo las puede ejecutar el rol service_role (Edge Functions con la secret
--    key). Nunca se llaman desde el navegador.
-- ============================================================================

-- Entrega lo comprado cuando el pago ya está aprobado. Es idempotente: si se
-- llama dos veces con el mismo pago, la segunda no hace nada.
--   obolos       → suma los óbolos al usuario
--   suscripcion  → agrega 30 días de vendedor (se apilan si renueva antes)
--   pedido       → marca el pedido como pagado y descuenta stock
create or replace function public.confirmar_pago(p_pago_id uuid, p_mp_payment_id text default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_pago   public.pagos%rowtype;
  v_dias   integer := (public.precios() ->> 'suscripcion_dias')::integer;
  v_inicio timestamptz;
begin
  select * into v_pago from public.pagos p where p.id = p_pago_id for update;
  if not found then
    raise exception 'Pago no encontrado';
  end if;
  if v_pago.estado = 'aprobado' then
    return jsonb_build_object('ok', true, 'ya_estaba', true, 'concepto', v_pago.concepto);
  end if;

  update public.pagos
     set estado = 'aprobado',
         aprobado_en = now(),
         mp_payment_id = coalesce(p_mp_payment_id, mp_payment_id)
   where id = p_pago_id;

  if v_pago.concepto = 'obolos' then
    update public.usuarios set obolos = obolos + v_pago.obolos where id = v_pago.usuario_id;

  elsif v_pago.concepto = 'suscripcion' then
    select greatest(now(), coalesce(max(s.fin), now())) into v_inicio
      from public.suscripciones s
     where s.usuario_id = v_pago.usuario_id and not s.cancelada;
    insert into public.suscripciones (usuario_id, pago_id, inicio, fin)
    values (v_pago.usuario_id, v_pago.id, v_inicio, v_inicio + make_interval(days => v_dias));

  elsif v_pago.concepto = 'pedido' then
    update public.pedidos
       set estado = 'pagado', pagado_en = now()
     where id = v_pago.pedido_id and estado in ('pendiente', 'cancelado');
    update public.productos p
       set stock = greatest(p.stock - i.cantidad, 0)
      from public.pedido_items i
     where i.pedido_id = v_pago.pedido_id and i.producto_id = p.id;
  end if;

  return jsonb_build_object('ok', true, 'ya_estaba', false, 'concepto', v_pago.concepto);
end
$$;


-- ============================================================================
-- 7. SEGURIDAD: RLS + PERMISOS
-- ============================================================================

-- 7.1  RLS encendido en las 19 tablas ─────────────────────────────────────────
alter table public.usuarios      enable row level security;
alter table public.reliquias     enable row level security;
alter table public.perfiles      enable row level security;
alter table public.amistades     enable row level security;
alter table public.muro          enable row level security;
alter table public.inventario    enable row level security;
alter table public.velas         enable row level security;
alter table public.llamas        enable row level security;
alter table public.tumbas        enable row level security;
alter table public.flores        enable row level security;
alter table public.hilos         enable row level security;
alter table public.paginas       enable row level security;
alter table public.reportes      enable row level security;
alter table public.tiendas       enable row level security;
alter table public.productos     enable row level security;
alter table public.pedidos       enable row level security;
alter table public.pedido_items  enable row level security;
alter table public.pagos         enable row level security;
alter table public.suscripciones enable row level security;

-- 7.2  Políticas (qué FILAS ve o toca cada quien) ─────────────────────────────

-- usuarios: lectura pública; nadie escribe directo.
create policy "usuarios: cualquiera puede ver" on public.usuarios
  for select to anon, authenticated using (true);

-- reliquias: catálogo público.
create policy "reliquias: catálogo público" on public.reliquias
  for select to anon, authenticated using (activa or (select public.es_admin()));

-- perfiles
create policy "perfiles: cualquiera puede ver" on public.perfiles
  for select to anon, authenticated using (true);
create policy "perfiles: edito el mío" on public.perfiles
  for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));

-- amistades
create policy "amistades: cualquiera puede ver" on public.amistades
  for select to anon, authenticated using (true);
create policy "amistades: sigo a alguien" on public.amistades
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "amistades: ordeno mi top" on public.amistades
  for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));
create policy "amistades: dejo de seguir" on public.amistades
  for delete to authenticated using (usuario_id = (select auth.uid()));

-- muro
create policy "muro: cualquiera puede ver" on public.muro
  for select to anon, authenticated using (true);
create policy "muro: firmo con mi cuenta" on public.muro
  for insert to authenticated with check (autor_id = (select auth.uid()));
create policy "muro: borra autor, dueño del muro o admin" on public.muro
  for delete to authenticated
  using (autor_id = (select auth.uid()) or perfil_id = (select auth.uid()) or (select public.es_admin()));

-- inventario
create policy "inventario: veo el mío" on public.inventario
  for select to authenticated using (usuario_id = (select auth.uid()));

-- velas y llamas: directo solo veo lo mío; lo público sale de velas_vivas().
create policy "velas: veo las mías" on public.velas
  for select to authenticated using (autor_id = (select auth.uid()));
create policy "llamas: veo las mías" on public.llamas
  for select to authenticated using (usuario_id = (select auth.uid()));

-- tumbas
create policy "tumbas: cualquiera puede ver" on public.tumbas
  for select to anon, authenticated using (true);
create policy "tumbas: entierro con mi cuenta" on public.tumbas
  for insert to authenticated with check (autor_id = (select auth.uid()));
create policy "tumbas: edito la mía" on public.tumbas
  for update to authenticated
  using (autor_id = (select auth.uid()))
  with check (autor_id = (select auth.uid()));
create policy "tumbas: borra autor o admin" on public.tumbas
  for delete to authenticated
  using (autor_id = (select auth.uid()) or (select public.es_admin()));

-- flores
create policy "flores: cualquiera puede ver" on public.flores
  for select to anon, authenticated using (true);
create policy "flores: dejo la mía" on public.flores
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "flores: retiro la mía" on public.flores
  for delete to authenticated using (usuario_id = (select auth.uid()));

-- hilos
create policy "hilos: cualquiera puede ver" on public.hilos
  for select to anon, authenticated using (true);
create policy "hilos: abro con mi cuenta" on public.hilos
  for insert to authenticated with check (autor_id = (select auth.uid()));
create policy "hilos: edito el mío si sigue abierto" on public.hilos
  for update to authenticated
  using (autor_id = (select auth.uid()) and not cerrado)
  with check (autor_id = (select auth.uid()));
create policy "hilos: borra autor o admin" on public.hilos
  for delete to authenticated
  using (autor_id = (select auth.uid()) or (select public.es_admin()));

-- paginas
create policy "paginas: cualquiera puede ver" on public.paginas
  for select to anon, authenticated using (true);
create policy "paginas: respondo si el hilo está abierto" on public.paginas
  for insert to authenticated
  with check (
    autor_id = (select auth.uid())
    and exists (select 1 from public.hilos h where h.id = hilo_id and not h.cerrado)
  );
create policy "paginas: edito la mía" on public.paginas
  for update to authenticated
  using (autor_id = (select auth.uid()))
  with check (autor_id = (select auth.uid()));
create policy "paginas: borra autor o admin" on public.paginas
  for delete to authenticated
  using (autor_id = (select auth.uid()) or (select public.es_admin()));

-- reportes: cualquiera con sesión reporta; solo admin los lee.
create policy "reportes: reporto con mi cuenta" on public.reportes
  for insert to authenticated with check (reportante_id = (select auth.uid()));
create policy "reportes: los ve el admin" on public.reportes
  for select to authenticated using ((select public.es_admin()));

-- tiendas: públicas solo con suscripción vigente.
create policy "tiendas: visibles si están activas" on public.tiendas
  for select to anon, authenticated
  using (
    (activa and not suspendida and public.es_vendedor(dueno_id))
    or dueno_id = (select auth.uid())
    or (select public.es_admin())
  );
create policy "tiendas: abro la mía si soy vendedor" on public.tiendas
  for insert to authenticated
  with check (dueno_id = (select auth.uid()) and public.es_vendedor((select auth.uid())));
create policy "tiendas: edito la mía" on public.tiendas
  for update to authenticated
  using (dueno_id = (select auth.uid()))
  with check (dueno_id = (select auth.uid()));
create policy "tiendas: cierro la mía" on public.tiendas
  for delete to authenticated using (dueno_id = (select auth.uid()));

-- productos
create policy "productos: visibles si la tienda lo está" on public.productos
  for select to anon, authenticated
  using (
    (activo and public.tienda_visible(tienda_id))
    or public.es_dueno_tienda(tienda_id)
    or (select public.es_admin())
  );
create policy "productos: agrego a mi tienda si soy vendedor" on public.productos
  for insert to authenticated
  with check (
    public.es_dueno_tienda(tienda_id)
    and public.es_vendedor((select auth.uid()))
    and (imagen_path is null or imagen_path like (select auth.uid())::text || '/%')
  );
create policy "productos: edito los de mi tienda" on public.productos
  for update to authenticated
  using (public.es_dueno_tienda(tienda_id))
  with check (
    public.es_dueno_tienda(tienda_id)
    and (imagen_path is null or imagen_path like (select auth.uid())::text || '/%')
  );
create policy "productos: borro los de mi tienda" on public.productos
  for delete to authenticated using (public.es_dueno_tienda(tienda_id));

-- pedidos: los ve quien compró, quien vendió y el admin.
create policy "pedidos: comprador, vendedor o admin" on public.pedidos
  for select to authenticated
  using (
    comprador_id = (select auth.uid())
    or public.es_dueno_tienda(tienda_id)
    or (select public.es_admin())
  );
create policy "pedido_items: si puedo ver el pedido" on public.pedido_items
  for select to authenticated
  using (exists (select 1 from public.pedidos p where p.id = pedido_id));

-- pagos y suscripciones: cada quien ve lo suyo.
create policy "pagos: veo los míos" on public.pagos
  for select to authenticated
  using (usuario_id = (select auth.uid()) or (select public.es_admin()));
create policy "suscripciones: veo las mías" on public.suscripciones
  for select to authenticated
  using (usuario_id = (select auth.uid()) or (select public.es_admin()));

-- 7.3  Permisos (qué OPERACIONES y COLUMNAS acepta la API) ────────────────────
--  Desde 2026 Supabase ya no expone tablas nuevas a la API sin GRANT explícito,
--  así que aquí se declara todo. Si agregas una tabla: RLS + policies + GRANT.

revoke all on
  public.usuarios, public.reliquias, public.perfiles, public.amistades, public.muro,
  public.inventario, public.velas, public.llamas, public.tumbas, public.flores,
  public.hilos, public.paginas, public.reportes, public.tiendas, public.productos,
  public.pedidos, public.pedido_items, public.pagos, public.suscripciones
from anon, authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;

-- Lectura pública (también para visitantes sin sesión).
grant select on
  public.usuarios, public.reliquias, public.perfiles, public.amistades, public.muro,
  public.tumbas, public.flores, public.hilos, public.paginas,
  public.tiendas, public.productos
to anon, authenticated;

-- Lectura privada (RLS deja ver solo lo propio).
grant select on
  public.inventario, public.velas, public.llamas, public.reportes,
  public.pedidos, public.pedido_items, public.pagos, public.suscripciones
to authenticated;

-- Escritura directa, columna por columna. Lo que no aparece aquí no se puede
-- mandar desde el navegador (por ejemplo óbolos, rol, contadores, estados).
grant update (nombre_visible, epitafio, bio, avatar_path, banner_path, color_acento,
              cancion_deezer_id, cancion_titulo, cancion_artista, cancion_portada)
  on public.perfiles to authenticated;

grant insert (amigo_id, en_top), update (en_top), delete
  on public.amistades to authenticated;

grant insert (perfil_id, contenido), delete
  on public.muro to authenticated;

grant insert (deezer_id, titulo, artista, album, portada_url, epitafio), update (epitafio), delete
  on public.tumbas to authenticated;

grant insert (tumba_id), delete
  on public.flores to authenticated;

grant insert (capitulo, titulo, contenido), update (titulo, contenido), delete
  on public.hilos to authenticated;

grant insert (hilo_id, contenido), update (contenido), delete
  on public.paginas to authenticated;

grant insert (tipo, objetivo_id, motivo)
  on public.reportes to authenticated;

grant insert (slug, nombre, descripcion, logo_path, banner_path),
      update (nombre, descripcion, logo_path, banner_path, activa), delete
  on public.tiendas to authenticated;

grant insert (tienda_id, nombre, descripcion, precio, stock, imagen_path, categoria, activo),
      update (nombre, descripcion, precio, stock, imagen_path, categoria, activo), delete
  on public.productos to authenticated;

-- Funciones abiertas a cualquiera (con o sin sesión).
grant execute on function
  public.precios(),
  public.es_admin(),
  public.es_vendedor(uuid),
  public.tienda_visible(bigint),
  public.es_dueno_tienda(bigint),
  public.username_disponible(text),
  public.cripta(text),
  public.velas_vivas(),
  public.registrar_visita(uuid)
to anon, authenticated;

-- Funciones que piden sesión.
grant execute on function
  public.mi_resumen(),
  public.cambiar_username(text),
  public.fijar_top(uuid, integer),
  public.comprar_reliquia(integer),
  public.equipar_reliquia(text, integer),
  public.encender_vela(text, integer),
  public.avivar_vela(bigint),
  public.apagar_vela(bigint),
  public.iniciar_pago(text, text),
  public.crear_pedido(bigint, jsonb, text),
  public.actualizar_pedido(bigint, text),
  public.ganancias_tienda(),
  public.resolver_reporte(bigint, text),
  public.suspender_tienda(bigint, boolean),
  public.moderar_hilo(bigint, boolean, boolean)
to authenticated;

-- El servidor (Edge Functions con secret key) puede todo, incluida
-- confirmar_pago(), que nadie más puede ejecutar.
grant all on
  public.usuarios, public.reliquias, public.perfiles, public.amistades, public.muro,
  public.inventario, public.velas, public.llamas, public.tumbas, public.flores,
  public.hilos, public.paginas, public.reportes, public.tiendas, public.productos,
  public.pedidos, public.pedido_items, public.pagos, public.suscripciones
to service_role;

grant execute on all functions in schema public to service_role;


-- ============================================================================
-- 8. IMÁGENES (Storage)
--    Un bucket público "media". Cada quien sube solo a su carpeta:
--      media/<id-del-usuario>/avatar.webp
--    En las tablas se guarda la RUTA ("<id>/avatar.webp"), no la URL completa.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

drop policy if exists "media: veo mi carpeta"        on storage.objects;
drop policy if exists "media: subo a mi carpeta"     on storage.objects;
drop policy if exists "media: reemplazo lo mío"      on storage.objects;
drop policy if exists "media: borro lo mío"          on storage.objects;

create policy "media: veo mi carpeta" on storage.objects
  for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media: subo a mi carpeta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media: reemplazo lo mío" on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media: borro lo mío" on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);


-- ============================================================================
-- Reparación: si ya había cuentas en Authentication antes de correr este
-- archivo (por ejemplo después de un reset), se les crea su usuario y cripta.
-- ============================================================================
do $$
declare
  r record;
begin
  for r in
    select u.id, u.raw_user_meta_data from auth.users u
    where not exists (select 1 from public.usuarios p where p.id = u.id)
  loop
    perform public.crear_alma(r.id, coalesce(r.raw_user_meta_data, '{}'::jsonb));
  end loop;
end
$$;

-- Listo. Sigue 02_semilla.sql.
