set client_min_messages = warning;

-- ============================================================================
--  NECROSPACE · 12_artistas.sql · el Escenario: grabaciones propias de artistas
-- ----------------------------------------------------------------------------
--  Corre DESPUÉS de 01 (se puede correr más de una vez sin romper nada).
--  Quien hace música sube sus propias grabaciones (demo, ensayo, cover, rola
--  terminada). El audio va a un bucket público "grabaciones", cada quien en su
--  carpeta; la tabla guarda la ruta, no la URL.
-- ============================================================================

-- El bucket: solo audio, máximo 10 MB por archivo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('grabaciones', 'grabaciones', true, 10485760,
        array['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave', 'audio/webm', 'audio/flac', 'audio/x-flac'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "grabaciones: subo a mi carpeta" on storage.objects;
drop policy if exists "grabaciones: veo mi carpeta"    on storage.objects;
drop policy if exists "grabaciones: borro lo mío"      on storage.objects;
create policy "grabaciones: subo a mi carpeta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'grabaciones' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "grabaciones: veo mi carpeta" on storage.objects
  for select to authenticated
  using (bucket_id = 'grabaciones' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "grabaciones: borro lo mío" on storage.objects
  for delete to authenticated
  using (bucket_id = 'grabaciones' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.es_admin())));

-- Las grabaciones.
create table if not exists public.grabaciones (
  id            bigint generated always as identity primary key,
  autor_id      uuid not null default auth.uid() references public.usuarios (id) on delete cascade,
  titulo        text not null check (char_length(btrim(titulo)) between 1 and 120),
  proyecto      text not null check (char_length(btrim(proyecto)) between 1 and 80),
  genero        text not null default 'otro' check (genero in ('visual-kei', 'gotico', 'darkwave', 'rock', 'metal', 'electronica', 'acustico', 'otro')),
  descripcion   text not null default '' check (char_length(descripcion) <= 1000),
  audio_path    text not null check (audio_path ~ '^[0-9a-f-]{36}/[a-z0-9-]+\.(mp3|m4a|aac|ogg|oga|wav|webm|flac)$'),
  portada_path  text check (portada_path ~ '^[0-9a-f-]{36}/'),
  escuchas      integer not null default 0 check (escuchas >= 0),
  creado_en     timestamptz not null default now()
);
create index if not exists grabaciones_creado_idx on public.grabaciones (creado_en desc);
create index if not exists grabaciones_autor_idx  on public.grabaciones (autor_id);

alter table public.grabaciones enable row level security;
drop policy if exists "grabaciones: cualquiera escucha"   on public.grabaciones;
drop policy if exists "grabaciones: subo con mi cuenta"   on public.grabaciones;
drop policy if exists "grabaciones: borra autor o admin"  on public.grabaciones;
create policy "grabaciones: cualquiera escucha" on public.grabaciones for select using (true);
-- el audio tiene que estar en MI carpeta
create policy "grabaciones: subo con mi cuenta" on public.grabaciones
  for insert to authenticated
  with check (autor_id = (select auth.uid())
    and split_part(audio_path, '/', 1) = (select auth.uid())::text
    and (portada_path is null or split_part(portada_path, '/', 1) = (select auth.uid())::text));
create policy "grabaciones: borra autor o admin" on public.grabaciones
  for delete to authenticated using (autor_id = (select auth.uid()) or (select public.es_admin()));

revoke all on public.grabaciones from anon, authenticated;
grant select on public.grabaciones to anon, authenticated;
grant insert (titulo, proyecto, genero, descripcion, audio_path, portada_path) on public.grabaciones to authenticated;
grant delete on public.grabaciones to authenticated;

-- Máximo 5 grabaciones por día por persona (para que nadie llene el bucket).
create or replace function public.grabaciones_limite()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.grabaciones g
       where g.autor_id = new.autor_id and g.creado_en > now() - interval '1 day') >= 5 then
    raise exception 'Ya subiste 5 grabaciones hoy. Vuelve mañana.';
  end if;
  return new;
end;
$$;
drop trigger if exists grabaciones_limite on public.grabaciones;
create trigger grabaciones_limite before insert on public.grabaciones
  for each row execute function public.grabaciones_limite();

-- Contar una escucha (la página la manda la primera vez que alguien le da play).
create or replace function public.contar_escucha(p_grabacion bigint)
returns integer
language sql security definer
set search_path = ''
as $$
  update public.grabaciones set escuchas = escuchas + 1 where id = p_grabacion returning escuchas;
$$;
revoke all on function public.contar_escucha(bigint) from public;
grant execute on function public.contar_escucha(bigint) to anon, authenticated;
grant execute on function public.grabaciones_limite() to authenticated;

-- que la API vea la tabla nueva sin esperar
notify pgrst, 'reload schema';
