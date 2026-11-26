set client_min_messages = warning;

-- ============================================================================
--  NECROSPACE · 15_stickers_comunidad.sql · stickers creados por la comunidad
-- ----------------------------------------------------------------------------
--  Corre DESPUÉS de 01 (se puede correr más de una vez).
--  Cualquiera sube un sticker (una imagen de su carpeta en "media"); aparece en
--  la Tienda de temas, en "Creados por la comunidad", y es gratis: quien lo
--  consigue lo tiene en la paleta de stickers de su editor de perfil.
-- ============================================================================

create table if not exists public.stickers_comunidad (
  id           bigint generated always as identity primary key,
  autor_id     uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  nombre       text not null check (char_length(btrim(nombre)) between 2 and 40),
  imagen_path  text not null check (imagen_path ~ '^[0-9a-f-]{36}/[a-z0-9-]+\.(png|jpg|webp|gif)$'),
  usos         integer not null default 0 check (usos >= 0),
  creado_en    timestamptz not null default now()
);
create index if not exists stickers_comunidad_creado_idx on public.stickers_comunidad (creado_en desc);

create table if not exists public.stickers_mios (
  usuario_id  uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  sticker_id  bigint not null references public.stickers_comunidad (id) on delete cascade,
  creado_en   timestamptz not null default now(),
  primary key (usuario_id, sticker_id)
);

alter table public.stickers_comunidad enable row level security;
alter table public.stickers_mios enable row level security;

drop policy if exists "stickers: cualquiera los ve"        on public.stickers_comunidad;
drop policy if exists "stickers: subo con mi cuenta"       on public.stickers_comunidad;
drop policy if exists "stickers: borra autor o admin"      on public.stickers_comunidad;
create policy "stickers: cualquiera los ve" on public.stickers_comunidad for select using (true);
-- la imagen tiene que estar en MI carpeta
create policy "stickers: subo con mi cuenta" on public.stickers_comunidad for insert to authenticated
  with check (autor_id = (select auth.uid()) and split_part(imagen_path, '/', 1) = (select auth.uid())::text);
create policy "stickers: borra autor o admin" on public.stickers_comunidad for delete to authenticated
  using (autor_id = (select auth.uid()) or (select public.es_admin()));

drop policy if exists "mis stickers: los veo"     on public.stickers_mios;
drop policy if exists "mis stickers: consigo"     on public.stickers_mios;
drop policy if exists "mis stickers: suelto"      on public.stickers_mios;
create policy "mis stickers: los veo" on public.stickers_mios for select to authenticated using (usuario_id = (select auth.uid()));
create policy "mis stickers: consigo" on public.stickers_mios for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "mis stickers: suelto" on public.stickers_mios for delete to authenticated using (usuario_id = (select auth.uid()));

revoke all on public.stickers_comunidad from anon, authenticated;
revoke all on public.stickers_mios from anon, authenticated;
grant select on public.stickers_comunidad to anon, authenticated;
grant insert (nombre, imagen_path), delete on public.stickers_comunidad to authenticated;
grant select, insert (sticker_id), delete on public.stickers_mios to authenticated;

-- Máximo 10 stickers nuevos al día por persona; quien lo crea lo tiene de una vez.
create or replace function public.stickers_al_crear()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and tg_when = 'BEFORE' then
    if (select count(*) from public.stickers_comunidad s where s.autor_id = new.autor_id and s.creado_en > now() - interval '1 day') >= 10 then
      raise exception 'Ya creaste 10 stickers hoy. Vuelve mañana.';
    end if;
    return new;
  end if;
  insert into public.stickers_mios (usuario_id, sticker_id) values (new.autor_id, new.id) on conflict do nothing;
  return new;
end;
$$;
drop trigger if exists stickers_limite on public.stickers_comunidad;
drop trigger if exists stickers_mio on public.stickers_comunidad;
create trigger stickers_limite before insert on public.stickers_comunidad for each row execute function public.stickers_al_crear();
create trigger stickers_mio after insert on public.stickers_comunidad for each row execute function public.stickers_al_crear();

-- Cuántas personas lo tienen.
create or replace function public.stickers_contar()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.stickers_comunidad set usos = usos + 1 where id = new.sticker_id;
    return new;
  end if;
  update public.stickers_comunidad set usos = greatest(usos - 1, 0) where id = old.sticker_id;
  return old;
end;
$$;
drop trigger if exists stickers_contar on public.stickers_mios;
create trigger stickers_contar after insert or delete on public.stickers_mios for each row execute function public.stickers_contar();

notify pgrst, 'reload schema';
