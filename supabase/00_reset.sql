-- ============================================================================
--  NECROSPACE · 00_reset.sql · BORRA TODO lo de NecroSpace en la base
-- ----------------------------------------------------------------------------
--  ⚠ Solo para desarrollo. Se pierden TODOS los datos de las 19 tablas.
--  Úsalo cuando quieras volver a correr 01_esquema.sql desde cero.
--
--  No borra:
--    · las cuentas de Authentication (al volver a correr el esquema se les
--      crea de nuevo su usuario y su cripta, con username genérico si hace falta)
--    · el bucket "media" ni sus imágenes
-- ============================================================================

drop trigger if exists al_crear_usuario on auth.users;

drop table if exists
  public.suscripciones, public.pagos, public.pedido_items, public.pedidos,
  public.productos, public.tiendas, public.reportes, public.paginas, public.hilos,
  public.flores, public.tumbas, public.llamas, public.velas, public.inventario,
  public.muro, public.amistades, public.perfiles, public.reliquias, public.usuarios
cascade;

drop function if exists public.confirmar_pago(uuid, text);
drop function if exists public.moderar_hilo(bigint, boolean, boolean);
drop function if exists public.suspender_tienda(bigint, boolean);
drop function if exists public.resolver_reporte(bigint, text);
drop function if exists public.ganancias_tienda();
drop function if exists public.actualizar_pedido(bigint, text);
drop function if exists public.crear_pedido(bigint, jsonb, text);
drop function if exists public.iniciar_pago(text, text);
drop function if exists public.velas_vivas();
drop function if exists public.apagar_vela(bigint);
drop function if exists public.avivar_vela(bigint);
drop function if exists public.encender_vela(text, integer);
drop function if exists public.equipar_reliquia(text, integer);
drop function if exists public.comprar_reliquia(integer);
drop function if exists public.registrar_visita(uuid);
drop function if exists public.fijar_top(uuid, integer);
drop function if exists public.cripta(text);
drop function if exists public.mi_resumen();
drop function if exists public.cambiar_username(text);
drop function if exists public.username_disponible(text);
drop function if exists public.tg_contar_paginas();
drop function if exists public.tg_contar_flores();
drop function if exists public.tg_nuevo_usuario();
drop function if exists public.crear_alma(uuid, jsonb);
drop function if exists public.username_valido(text);
drop function if exists public.es_dueno_tienda(bigint);
drop function if exists public.tienda_visible(bigint);
drop function if exists public.es_vendedor(uuid);
drop function if exists public.es_admin();
drop function if exists public.precios();

drop policy if exists "media: veo mi carpeta"    on storage.objects;
drop policy if exists "media: subo a mi carpeta" on storage.objects;
drop policy if exists "media: reemplazo lo mío"  on storage.objects;
drop policy if exists "media: borro lo mío"      on storage.objects;

-- Listo. Ahora corre 01_esquema.sql, 02_semilla.sql y 03_verificar.sql.
