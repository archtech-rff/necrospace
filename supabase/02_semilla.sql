-- ============================================================================
--  NECROSPACE · 02_semilla.sql · catálogo inicial del Relicario
-- ----------------------------------------------------------------------------
--  Corre después de 01_esquema.sql. Se puede volver a correr sin duplicar:
--  si la reliquia ya existe (mismo slug) solo se actualiza.
--
--  "datos" es lo que el front lee para dibujar cada reliquia:
--    tema      → {"vars": {variables CSS que pintan la cripta}, "patron": opcional}
--    insignia  → {"icono": nombre del ícono}
--    vela      → {"horas": cuánto dura encendida, "color": cera, "llama": opcional}
--
--  Todo usuario nuevo recibe 50 óbolos de bienvenida, así que puede comprar
--  una insignia barata desde el primer minuto (ver precios() en el esquema).
-- ============================================================================

insert into public.reliquias (slug, nombre, descripcion, tipo, precio_obolos, datos) values

  -- ── Temas de cripta ───────────────────────────────────────────────────────
  ('terciopelo', 'Terciopelo', 'El tema de casa: tinta, papel y turquesa.', 'tema', 0,
   '{"vars": {}}'),

  ('catedral-de-sangre', 'Catedral de sangre', 'Carmesí por todas partes, como vitral al atardecer.', 'tema', 150,
   '{"vars": {"--fondo": "#140506", "--superficie": "#260A0D", "--texto": "#F1E4DC", "--acento": "#B3122A", "--acento-vivo": "#E2263F", "--borde": "#7A3B40", "--enlace": "#E08A8F"}}'),

  ('luna-de-plata', 'Luna de plata', 'Azul medianoche y metal frío.', 'tema', 150,
   '{"vars": {"--fondo": "#0B0E14", "--superficie": "#161B26", "--texto": "#E6EAF2", "--acento": "#7C8CA8", "--acento-vivo": "#B4C3DE", "--borde": "#8A93A6", "--enlace": "#A9B8D6"}}'),

  ('rosa-marchita', 'Rosa marchita', 'Rosa viejo sobre negro, romántico y polvoso.', 'tema', 200,
   '{"vars": {"--fondo": "#150D10", "--superficie": "#241519", "--texto": "#F0E2DC", "--acento": "#9C5A66", "--acento-vivo": "#C98592", "--borde": "#8C6E73", "--enlace": "#D4A5AD"}, "patron": "rosas"}'),

  ('vitral', 'Vitral', 'Morado, turquesa y oro: una ventana de catedral.', 'tema', 250,
   '{"vars": {"--fondo": "#0C0A14", "--superficie": "#17142A", "--texto": "#EDE8F7", "--acento": "#6B3FA0", "--acento-vivo": "#2F9E8F", "--borde": "#B08D3C", "--enlace": "#E0B84C"}, "patron": "vitral"}'),

  ('visual-shock', 'Visual shock', 'Blanco, negro y rojo de flyer visual kei. El único tema claro.', 'tema', 300,
   '{"vars": {"--fondo": "#F2EEE8", "--superficie": "#FFFFFF", "--texto": "#141014", "--acento": "#C4122B", "--acento-vivo": "#8E0D20", "--borde": "#141014", "--enlace": "#8E0D20"}, "patron": "encaje"}'),

  -- ── Insignias ─────────────────────────────────────────────────────────────
  ('alma-fundadora', 'Alma fundadora', 'Para quienes llegaron cuando la ciudad apenas abría.', 'insignia', 0,
   '{"icono": "llave"}'),

  ('murcielago', 'Murciélago', 'Criatura de la noche, certificada.', 'insignia', 40,
   '{"icono": "murcielago"}'),

  ('rosa-negra', 'Rosa negra', 'Para corazones dramáticos.', 'insignia', 60,
   '{"icono": "rosa"}'),

  ('luna-menguante', 'Luna menguante', 'Vas de salida, pero con estilo.', 'insignia', 80,
   '{"icono": "luna"}'),

  ('cruz-de-plata', 'Cruz de plata', 'Clásica. Nunca falla.', 'insignia', 80,
   '{"icono": "cruz"}'),

  ('corona-de-espinas', 'Corona de espinas', 'La insignia más cara del Relicario.', 'insignia', 150,
   '{"icono": "corona"}'),

  -- ── Velas ─────────────────────────────────────────────────────────────────
  ('vela-carmesi', 'Vela carmesí', 'Arde 3 días en lugar de 1.', 'vela', 60,
   '{"horas": 72, "color": "#8E1B2B"}'),

  ('vela-negra', 'Vela negra', 'Arde una semana, con llama violeta.', 'vela', 120,
   '{"horas": 168, "color": "#1B161D", "llama": "#9B7BC4"}'),

  ('cirio-de-luna', 'Cirio de luna', 'Arde 30 días. Para lo que no se quiere olvidar.', 'vela', 250,
   '{"horas": 720, "color": "#D8DCE6", "llama": "#B4C3DE"}')

on conflict (slug) do update set
  nombre        = excluded.nombre,
  descripcion   = excluded.descripcion,
  tipo          = excluded.tipo,
  precio_obolos = excluded.precio_obolos,
  datos         = excluded.datos,
  activa        = true;

-- Listo. Sigue 03_verificar.sql.
