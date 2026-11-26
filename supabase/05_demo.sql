-- ============================================================================
--  NECROSPACE · 05_demo.sql · contenido de muestra para la revisión
-- ----------------------------------------------------------------------------
--  Corre DESPUÉS de crear tu cuenta en el sitio (y la de Yoel, si ya la tiene).
--  No inventa usuarios: reparte el contenido entre las cuentas que ya existen.
--
--  Qué hace:
--    · La PRIMERA cuenta que se registró queda como admin, con 500 óbolos,
--      suscripción de vendedor por 30 días y un puesto con 6 productos.
--    · Enciende 4 velas en la Capilla (duran 3 días).
--    · Abre 5 hilos en el Grimorio, con respuestas.
--    · Deja firmas en el muro de la primera cuenta.
--
--  Se puede volver a correr: no duplica nada (y vuelve a encender las velas).
--  Las canciones del Cementerio no vienen aquí: se entierran desde el sitio,
--  porque el título y la portada los da Deezer al buscarlas.
-- ============================================================================

do $$
declare
  v_ids     uuid[];
  v_a       uuid;      -- primera cuenta
  v_b       uuid;      -- segunda cuenta (o la primera, si solo hay una)
  v_pago    uuid;
  v_tienda  bigint;
  v_hilo    bigint;
begin
  select array_agg(id order by creado_en) into v_ids from public.usuarios;
  if v_ids is null then
    raise exception 'Primero crea tu cuenta en el sitio y luego corre este archivo.';
  end if;
  v_a := v_ids[1];
  v_b := coalesce(v_ids[2], v_ids[1]);

  -- ── Primera cuenta: admin, óbolos y suscripción de vendedor ───────────────
  update public.usuarios set rol = 'admin', obolos = greatest(obolos, 500) where id = v_a;

  if not public.es_vendedor(v_a) then
    insert into public.pagos (usuario_id, concepto, monto, estado, proveedor, aprobado_en)
    values (v_a, 'suscripcion', 99, 'aprobado', 'simulado', now())
    returning id into v_pago;
    insert into public.suscripciones (usuario_id, pago_id, inicio, fin)
    values (v_a, v_pago, now(), now() + interval '30 days');
  end if;

  -- ── Puesto en el Mercado negro ────────────────────────────────────────────
  select id into v_tienda from public.tiendas where dueno_id = v_a;
  if v_tienda is null then
    insert into public.tiendas (dueno_id, slug, nombre, descripcion)
    values (v_a, 'la-vitrina-negra', 'La Vitrina Negra',
            'Ropa intervenida a mano, discos de segunda y accesorios para la noche.')
    returning id into v_tienda;
  end if;

  if not exists (select 1 from public.productos where tienda_id = v_tienda) then
    insert into public.productos (tienda_id, nombre, descripcion, precio, stock, categoria) values
      (v_tienda, 'Gargantilla de encaje con cruz', 'Encaje negro con dije de cruz plateada. Broche ajustable.', 180, 6, 'accesorios'),
      (v_tienda, 'Camisa de holanes blanca', 'Camisa de segunda mano con holanes en pecho y puños. Talla M.', 420, 1, 'ropa'),
      (v_tienda, 'Casete: demo de banda local', 'Cuatro canciones grabadas en un ensayo. Edición de 30 copias.', 90, 12, 'musica'),
      (v_tienda, 'Lámina: lycoris en tinta', 'Impresión en papel algodón, tamaño carta, firmada.', 150, 8, 'arte'),
      (v_tienda, 'Delineador negro a prueba de lágrimas', 'Punta fina. Aguanta el concierto completo.', 110, 0, 'maquillaje'),
      (v_tienda, 'Guantes de red largos', 'Hasta el codo, sin dedos. Unitalla.', 130, 9, 'accesorios');
  end if;

  -- ── Capilla: velas encendidas ─────────────────────────────────────────────
  delete from public.velas
   where mensaje in (
     'Sigo guardando el boleto de un concierto al que fui sola.',
     'Le dije a todos que ya no me gustaba esa banda. Mentí.',
     'Aprendí a maquillarme viendo fotos de revistas que no podía leer.',
     'A veces pongo la misma canción doce veces y no me canso.');
  insert into public.velas (autor_id, mensaje, encendida_en, se_apaga_en, avivadas) values
    (v_a, 'Sigo guardando el boleto de un concierto al que fui sola.', now() - interval '5 hours', now() + interval '3 days', 2),
    (v_b, 'Le dije a todos que ya no me gustaba esa banda. Mentí.', now() - interval '20 hours', now() + interval '2 days', 0),
    (v_a, 'Aprendí a maquillarme viendo fotos de revistas que no podía leer.', now() - interval '40 hours', now() + interval '20 hours', 5),
    (v_b, 'A veces pongo la misma canción doce veces y no me canso.', now() - interval '60 hours', now() + interval '6 hours', 1);

  -- ── Grimorio: hilos con respuestas ────────────────────────────────────────
  if not exists (select 1 from public.hilos where titulo = 'Preséntate: ¿cómo llegaste a esta música?') then
    insert into public.hilos (autor_id, capitulo, titulo, contenido, fijado)
    values (v_a, 'aquelarre', 'Preséntate: ¿cómo llegaste a esta música?',
            'Cuenta qué canción o qué banda te abrió la puerta. Yo empiezo: un disco prestado que nunca devolví.', true)
    returning id into v_hilo;
    insert into public.paginas (hilo_id, autor_id, contenido) values
      (v_hilo, v_b, 'Por un video que salió en recomendados a las 3 de la mañana. Ya no hubo regreso.'),
      (v_hilo, v_a, 'Las 3 de la mañana es la hora oficial de estas cosas.');

    insert into public.hilos (autor_id, capitulo, titulo, contenido)
    values (v_b, 'musica', 'Discos para escuchar completos, sin saltar nada',
            'Busco discos que funcionen de principio a fin. Digan uno y por qué.')
    returning id into v_hilo;
    insert into public.paginas (hilo_id, autor_id, contenido) values
      (v_hilo, v_a, 'Cualquiera que tenga una intro instrumental de más de dos minutos. Es una señal.');

    insert into public.hilos (autor_id, capitulo, titulo, contenido)
    values (v_a, 'conciertos', '¿Quién va a tocadas en CDMX este mes?',
            'Armemos lista de fechas y lugares. Si vas sola o solo, avisa y nos juntamos en la entrada.')
    returning id into v_hilo;

    insert into public.hilos (autor_id, capitulo, titulo, contenido)
    values (v_b, 'estilo', 'Plataformas baratas que no se rompan en la primera salida',
            'Pregunta seria. Las últimas me duraron dos semanas.')
    returning id into v_hilo;
    insert into public.paginas (hilo_id, autor_id, contenido) values
      (v_hilo, v_a, 'Segunda mano y un buen zapatero. Sale más barato que comprar nuevas cada mes.'),
      (v_hilo, v_b, 'Anotado. Gracias.');

    insert into public.hilos (autor_id, capitulo, titulo, contenido)
    values (v_a, 'videojuegos', 'Juegos con castillos, catedrales y música de órgano',
            'Recomienden juegos por su ambiente. No importa si son viejos.');
  end if;

  -- ── Muro de la primera cuenta ─────────────────────────────────────────────
  if v_b <> v_a and not exists (select 1 from public.muro where perfil_id = v_a and autor_id = v_b) then
    insert into public.muro (perfil_id, autor_id, contenido) values
      (v_a, v_b, 'Primera firma. Bonita cripta, casi no huele a humedad.'),
      (v_a, v_b, 'Paso otra vez a dejar flores.');
    insert into public.amistades (usuario_id, amigo_id, en_top) values (v_b, v_a, 1), (v_a, v_b, 1)
    on conflict do nothing;
  end if;
end $$;

select 'Listo: ' || (select count(*) from public.velas where se_apaga_en > now()) || ' velas, '
    || (select count(*) from public.hilos) || ' hilos y '
    || (select count(*) from public.productos) || ' productos.' as resultado;
