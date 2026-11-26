-- ============================================================================
--  NECROSPACE · 07_demo_social.sql · muestra de lo social para la revisión
-- ----------------------------------------------------------------------------
--  Corre DESPUÉS de 06_social.sql y de tener al menos una cuenta (mejor dos).
--  Reparte entre las dos primeras cuentas:
--    · honmei, banda y ciudad en sus criptas
--    · 4 publicaciones en el Aquelarre, con flores y respuestas
--    · 5 anuncios en el bazar (cheki, CD, merch, revista)
--    · que las dos van a Plastic Tree y a D'espairsRay, con charla del evento
--    · una conversación por mensaje directo sobre un anuncio
--  Se puede volver a correr: no duplica nada.
-- ============================================================================
set client_min_messages = warning;

do $$
declare
  v_ids uuid[];
  v_a uuid; v_b uuid;
  v_pub bigint; v_anuncio bigint; v_con bigint; v_ev bigint;
begin
  select array_agg(id order by creado_en) into v_ids from public.usuarios;
  if v_ids is null then raise exception 'Primero crea tu cuenta en el sitio y luego corre este archivo.'; end if;
  v_a := v_ids[1];
  v_b := coalesce(v_ids[2], v_ids[1]);

  update public.perfiles set honmei = 'Ryutaro', banda_favorita = 'Plastic Tree', ciudad = 'Ciudad de México' where usuario_id = v_a and honmei = '';
  update public.perfiles set honmei = 'Mana', banda_favorita = 'MALICE MIZER', ciudad = 'Puebla' where usuario_id = v_b and v_b <> v_a and honmei = '';

  -- Aquelarre
  if not exists (select 1 from public.publicaciones where autor_id = v_a) then
    insert into public.publicaciones (autor_id, contenido, creado_en) values
      (v_a, '¡YA TENGO BOLETO para Plastic Tree en La Maraka! 28 de marzo. ¿Quién más va?', now() - interval '3 hours') returning id into v_pub;
    insert into public.respuestas (publicacion_id, autor_id, contenido, creado_en) values
      (v_pub, v_b, 'Yo voy desde Puebla 🖤 ¿hacemos fila juntos?', now() - interval '2 hours');
    insert into public.reacciones (publicacion_id, usuario_id) values (v_pub, v_b) on conflict do nothing;
    insert into public.publicaciones (autor_id, contenido, creado_en) values
      (v_b, 'Recomiéndenme bandas nuevas tipo Nagoya-kei, ya me sé de memoria todo Kuroyume.', now() - interval '1 day'),
      (v_a, 'Hoy toca maratón de "Gekka no Yasoukyoku" en bucle. Nadie me saca de aquí.', now() - interval '2 days'),
      (v_b, '¿Alguien sabe si en D''espairsRay venden cheki en la mesa de merch?', now() - interval '5 hours');
    update public.publicaciones p set reacciones_count = (select count(*) from public.reacciones r where r.publicacion_id = p.id),
                                      respuestas_count = (select count(*) from public.respuestas r where r.publicacion_id = p.id);
  end if;

  -- Bazar
  if not exists (select 1 from public.anuncios where autor_id in (v_a, v_b)) then
    insert into public.anuncios (autor_id, tipo, categoria, titulo, descripcion, banda, precio, ciudad, creado_en) values
      (v_b, 'vendo', 'cheki', 'Cheki firmado de Ryutaro (2018)', 'Original, comprado en Tokio. Con funda. Entrego en el live de marzo.', 'Plastic Tree', 650, 'Puebla', now() - interval '6 hours'),
      (v_a, 'cambio', 'cd', 'Cambio "Merveilles" (MALICE MIZER) por algo de Kuroyume', 'Edición japonesa con obi. Escucho propuestas.', 'MALICE MIZER', null, 'Ciudad de México', now() - interval '1 day'),
      (v_b, 'busco', 'revista', 'Busco SHOXX de 1998', 'Cualquier número de ese año. Pago bien si está completa.', '', null, 'Puebla', now() - interval '2 days'),
      (v_a, 'vendo', 'merch', 'Toalla oficial de D''espairsRay', 'Sin usar, de la gira 2010.', 'D''espairsRay', 380, 'Ciudad de México', now() - interval '3 days'),
      (v_b, 'vendo', 'ropa', 'Falda gothic lolita negra (talla M)', 'Con encaje y moños, usada una vez.', '', 900, 'Puebla', now() - interval '4 days');
  end if;

  -- Eventos: las dos van a Plastic Tree (CDMX) y a D'espairsRay; charla del evento
  for v_ev in select id from public.eventos where estado = 'aprobado' and banda in ('Plastic Tree', 'D''espairsRay') and ciudad = 'Ciudad de México' loop
    insert into public.asistencias (evento_id, usuario_id, tipo) values (v_ev, v_a, 'voy') on conflict do nothing;
    insert into public.asistencias (evento_id, usuario_id, tipo) values (v_ev, v_b, case when v_b = v_a then 'voy' else 'interesa' end) on conflict do nothing;
  end loop;
  select id into v_ev from public.eventos where banda = 'Plastic Tree' and ciudad = 'Ciudad de México' and estado = 'aprobado' limit 1;
  if v_ev is not null and not exists (select 1 from public.charlas where evento_id = v_ev) then
    insert into public.charlas (evento_id, autor_id, contenido, creado_en) values
      (v_ev, v_b, 'Llego desde Puebla en el camión de las 12. ¿Alguien más de por allá?', now() - interval '1 day'),
      (v_ev, v_a, 'Yo estaré en la fila desde temprano, con el fanmade de Ryutaro. Búsquenme 🦇', now() - interval '20 hours');
  end if;
  update public.eventos e set asistentes_count = (select count(*) from public.asistencias a where a.evento_id = e.id and a.tipo = 'voy');

  -- Mensaje directo sobre el cheki
  if v_a <> v_b then
    select id into v_anuncio from public.anuncios where autor_id = v_b and categoria = 'cheki' limit 1;
    insert into public.conversaciones (usuario_a, usuario_b, anuncio_id)
      values (least(v_a, v_b), greatest(v_a, v_b), v_anuncio)
      on conflict (usuario_a, usuario_b) do nothing;
    select id into v_con from public.conversaciones where usuario_a = least(v_a, v_b) and usuario_b = greatest(v_a, v_b);
    if not exists (select 1 from public.mensajes where conversacion_id = v_con) then
      insert into public.mensajes (conversacion_id, autor_id, contenido, creado_en, leido_en) values
        (v_con, v_a, 'Hola, ¿sigue disponible el cheki de Ryutaro?', now() - interval '50 minutes', now() - interval '45 minutes'),
        (v_con, v_b, '¡Sí! Te lo puedo entregar en el live del 28, en la fila.', now() - interval '40 minutes', null);
      update public.conversaciones set ultimo_mensaje = now() - interval '40 minutes' where id = v_con;
    end if;
  end if;
end $$;
