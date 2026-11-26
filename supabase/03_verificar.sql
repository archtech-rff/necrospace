-- ============================================================================
--  NECROSPACE · 03_verificar.sql · revisa que la instalación quedó bien
-- ----------------------------------------------------------------------------
--  Corre después de 01_esquema.sql y 02_semilla.sql. No cambia nada: solo lee.
--  Debe salir ✔ en todas las filas. Si sale ✘, el texto dice qué falta.
-- ============================================================================

with
tablas as (
  select c.relname, c.relrowsecurity
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and c.relname in (
       'usuarios', 'reliquias', 'perfiles', 'amistades', 'muro', 'inventario',
       'velas', 'llamas', 'tumbas', 'flores', 'hilos', 'paginas', 'reportes',
       'tiendas', 'productos', 'pedidos', 'pedido_items', 'pagos', 'suscripciones')
),
funciones as (
  select p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in (
       'precios', 'es_admin', 'es_vendedor', 'tienda_visible', 'es_dueno_tienda',
       'username_valido', 'crear_alma', 'tg_nuevo_usuario', 'tg_contar_flores',
       'tg_contar_paginas', 'username_disponible', 'cambiar_username', 'mi_resumen',
       'cripta', 'fijar_top', 'registrar_visita', 'comprar_reliquia', 'equipar_reliquia',
       'encender_vela', 'avivar_vela', 'apagar_vela', 'velas_vivas', 'iniciar_pago',
       'crear_pedido', 'actualizar_pedido', 'ganancias_tienda', 'resolver_reporte',
       'suspender_tienda', 'moderar_hilo', 'confirmar_pago')
),
revision (orden, prueba, ok, detalle) as (
  select 1, '19 tablas creadas',
         (select count(*) from tablas) = 19,
         (select count(*) from tablas)::text || ' de 19'
  union all
  select 2, 'RLS encendido en todas las tablas',
         (select count(*) from tablas where relrowsecurity) = 19,
         (select count(*) from tablas where relrowsecurity)::text || ' de 19'
  union all
  select 3, 'Políticas de seguridad (43)',
         (select count(*) from pg_policies where schemaname = 'public') >= 43,
         (select count(*) from pg_policies where schemaname = 'public')::text || ' de 43'
  union all
  select 4, '30 funciones creadas',
         (select count(*) from funciones) = 30,
         (select count(*) from funciones)::text || ' de 30'
  union all
  select 5, 'Trigger de registro en auth.users',
         exists (select 1 from pg_trigger where tgname = 'al_crear_usuario' and not tgisinternal),
         'falta el trigger al_crear_usuario'
  union all
  select 6, 'Catálogo del Relicario (15 reliquias)',
         (select count(*) from public.reliquias) >= 15,
         (select count(*) from public.reliquias)::text || ' de 15 · corre 02_semilla.sql'
  union all
  select 7, 'Bucket de imágenes "media" público',
         exists (select 1 from storage.buckets where id = 'media' and public),
         'falta el bucket media'
  union all
  select 8, 'Reglas de subida de imágenes (4)',
         (select count(*) from pg_policies
           where schemaname = 'storage' and tablename = 'objects' and policyname like 'media:%') = 4,
         'faltan políticas de storage'
  union all
  select 9, 'Visitantes pueden leer el cementerio',
         has_table_privilege('anon', 'public.tumbas', 'select'),
         'anon sin permiso de lectura'
  union all
  select 10, 'Visitantes NO pueden escribir',
         not has_table_privilege('anon', 'public.tumbas', 'insert')
         and not has_any_column_privilege('anon', 'public.tumbas', 'insert'),
         'anon tiene permiso de escritura'
  union all
  select 11, 'Nadie se regala óbolos ni se hace admin',
         not has_column_privilege('authenticated', 'public.usuarios', 'obolos', 'update')
         and not has_column_privilege('authenticated', 'public.usuarios', 'rol', 'update'),
         'usuarios.obolos o usuarios.rol es editable'
  union all
  select 12, 'confirmar_pago cerrada al público',
         not has_function_privilege('anon', 'public.confirmar_pago(uuid, text)', 'execute')
         and not has_function_privilege('authenticated', 'public.confirmar_pago(uuid, text)', 'execute'),
         'confirmar_pago es ejecutable desde el navegador'
  union all
  select 13, 'El servidor sí puede confirmar pagos',
         has_function_privilege('service_role', 'public.confirmar_pago(uuid, text)', 'execute')
         and has_table_privilege('service_role', 'public.pagos', 'select, update'),
         'service_role sin permisos'
  union all
  select 14, 'Cada cuenta tiene su usuario y su cripta',
         (select count(*) from auth.users) = (select count(*) from public.usuarios)
         and (select count(*) from public.usuarios) = (select count(*) from public.perfiles),
         (select count(*) from auth.users)::text || ' cuentas · '
           || (select count(*) from public.usuarios)::text || ' usuarios · '
           || (select count(*) from public.perfiles)::text || ' perfiles'
)
select prueba,
       case when ok then '✔' else '✘  ' || detalle end as resultado
  from revision
 order by orden;
