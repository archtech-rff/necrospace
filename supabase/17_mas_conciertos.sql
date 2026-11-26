set client_min_messages = warning;

-- ============================================================================
--  NECROSPACE · 17_mas_conciertos.sql · 63 fechas reales más
-- ----------------------------------------------------------------------------
--  Corre DESPUÉS de 13 (se puede correr más de una vez: no duplica).
--  Rock y visual kei japonés de diciembre de 2026 a mayo de 2027 en Europa,
--  Reino Unido, Norteamérica, Latinoamérica, Asia y Australia. Datos revisados
--  el 27 de noviembre de 2026 en tokyonoizu.com, jambase.com y electricbloomwebzine.com.
--  Desde ahora además se pueden traer más desde el buscador de Conciertos.
-- ============================================================================

insert into public.eventos (propuesto_por, banda, titulo, fecha, hora, lugar, ciudad, pais, lat, lon, enlace, descripcion, estado)
select null, v.banda, v.titulo, v.fecha::date, null, v.lugar, v.ciudad, v.pais, v.lat, v.lon, v.enlace, v.descripcion, 'aprobado'
from (values
  ('BABYMETAL', 'WORLD TOUR 2026', '2026-12-01', 'Movistar Arena', 'Buenos Aires', 'Argentina', -34.6037, -58.3816, 'https://tokyonoizu.com/japanese-band-tours', 'Cierre latinoamericano de su gira más grande.'),
  ('BABYMETAL', 'WORLD TOUR 2026', '2026-12-03', 'Movistar Arena', 'Santiago', 'Chile', -33.4489, -70.6693, 'https://tokyonoizu.com/japanese-band-tours', 'Cierre latinoamericano de su gira más grande.'),
  ('BABYMETAL', 'WORLD TOUR 2026', '2026-12-07', 'Costa 21', 'Lima', 'Perú', -12.0464, -77.0428, 'https://tokyonoizu.com/japanese-band-tours', 'Cierre latinoamericano de su gira más grande.'),
  ('BABYMETAL', 'WORLD TOUR 2026', '2026-12-12', 'Estadio Fray Nano', 'Ciudad de México', 'México', 19.4326, -99.1332, 'https://tokyonoizu.com/japanese-band-tours', 'Cierre latinoamericano de su gira más grande.'),
  ('matsuri ''26', 'Hitsujibungaku, Kyary Pamyu Pamyu, Otoboke Beaver', '2026-12-14', 'Outernet Live', 'Londres', 'Reino Unido', 51.5074, -0.1278, 'https://tokyonoizu.com/japanese-band-tours', 'Festival de música japonesa en Londres.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-01-20', 'SWG3', 'Glasgow', 'Reino Unido', 55.8642, -4.2518, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-01-22', 'The Wardrobe', 'Leeds', 'Reino Unido', 53.8008, -1.5491, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-01-23', 'Manchester Academy', 'Mánchester', 'Reino Unido', 53.4808, -2.2426, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-01-25', 'O2 Institute Birmingham', 'Birmingham', 'Reino Unido', 52.4862, -1.8904, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-01-26', 'Clwb Ifor Bach', 'Cardiff', 'Reino Unido', 51.4816, -3.1791, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-01-28', 'The Fleece', 'Bristol', 'Reino Unido', 51.4545, -2.5879, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-01-30', 'Electric Ballroom', 'Londres', 'Reino Unido', 51.5074, -0.1278, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-01-31', 'Patronaat', 'Haarlem', 'Países Bajos', 52.3874, 4.6462, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-02-01', 'Live Music Hall', 'Colonia', 'Alemania', 50.9375, 6.9603, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-02-03', 'Fabrik', 'Hamburgo', 'Alemania', 53.5511, 9.9937, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-02-04', 'The Metropol', 'Berlín', 'Alemania', 52.52, 13.405, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-02-06', 'Prague Rock Café', 'Praga', 'República Checa', 50.0755, 14.4378, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-02-07', 'Batschkapp', 'Fráncfort', 'Alemania', 50.1109, 8.6821, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-02-09', 'Technikum', 'Múnich', 'Alemania', 48.1351, 11.582, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-02-10', 'De Casino', 'Sint-Niklaas', 'Bélgica', 51.1652, 4.1437, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-02-12', 'den Atelier', 'Luxemburgo', 'Luxemburgo', 49.6116, 6.1319, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-02-13', 'Élysée Montmartre', 'París', 'Francia', 48.8566, 2.3522, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-02-15', 'Mon Madrid', 'Madrid', 'España', 40.4168, -3.7038, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('SiM', 'HOOMAN AFTER ALL World Tour', '2027-02-16', 'Razzmatazz 2', 'Barcelona', 'España', 41.3874, 2.1686, 'https://tokyonoizu.com/japanese-band-tours', 'Punk y metal japonés de Shonan.'),
  ('MONO', 'World Tour 2027', '2027-02-01', 'Strom', 'Múnich', 'Alemania', 48.1351, 11.582, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-02-03', 'Dachstock', 'Berna', 'Suiza', 46.948, 7.4474, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-02-04', 'Marché Gare', 'Lyon', 'Francia', 45.764, 4.8357, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-02-06', 'Sala Apolo', 'Barcelona', 'España', 41.3874, 2.1686, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-02-07', 'Sala Jerusalem', 'Valencia', 'España', 39.4699, -0.3763, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-02-08', 'Sala But', 'Madrid', 'España', 40.4168, -3.7038, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-02-10', 'Lisboa ao Vivo', 'Lisboa', 'Portugal', 38.7223, -9.1393, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-02-11', 'Mouco', 'Oporto', 'Portugal', 41.1579, -8.6291, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-02-13', 'Dabadaba Club', 'San Sebastián', 'España', 43.3183, -1.9812, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-02-14', 'La Krakatoa', 'Mérignac (Burdeos)', 'Francia', 44.8386, -0.6436, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-02-15', 'Stereolux', 'Nantes', 'Francia', 47.2184, -1.5536, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-02-16', 'Cabaret Sauvage', 'París', 'Francia', 48.8566, 2.3522, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-02-17', 'TivoliVredenburg', 'Utrecht', 'Países Bajos', 52.0907, 5.1214, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-02-18', 'Le Botanique', 'Bruselas', 'Bélgica', 50.8503, 4.3517, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-02-20', 'Electric Ballroom', 'Londres', 'Reino Unido', 51.5074, -0.1278, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-04-22', 'The Tivoli', 'Brisbane', 'Australia', -27.4698, 153.0251, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-04-23', 'Manning Bar', 'Sídney', 'Australia', -33.8688, 151.2093, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-04-24', 'Max Watts', 'Melbourne', 'Australia', -37.8136, 144.9631, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-04-25', 'The Gov', 'Adelaida', 'Australia', -34.9285, 138.6007, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('MONO', 'World Tour 2027', '2027-04-27', 'The Rechabite', 'Perth', 'Australia', -31.9505, 115.8605, 'https://tokyonoizu.com/japanese-band-tours', 'Post-rock instrumental de Tokio.'),
  ('Kenshi Yonezu', 'GHOST World Tour 2027', '2027-01-14', 'INSPIRE Arena', 'Incheon (Seúl)', 'Corea del Sur', 37.4563, 126.7052, 'https://www.jambase.com/article/kenshi-yonezu-tour-dates-2027-ghost', 'Gira mundial en arenas.'),
  ('Kenshi Yonezu', 'GHOST World Tour 2027', '2027-01-16', 'INSPIRE Arena', 'Incheon (Seúl)', 'Corea del Sur', 37.4563, 126.7052, 'https://www.jambase.com/article/kenshi-yonezu-tour-dates-2027-ghost', 'Gira mundial en arenas.'),
  ('Kenshi Yonezu', 'GHOST World Tour 2027', '2027-01-17', 'INSPIRE Arena', 'Incheon (Seúl)', 'Corea del Sur', 37.4563, 126.7052, 'https://www.jambase.com/article/kenshi-yonezu-tour-dates-2027-ghost', 'Gira mundial en arenas.'),
  ('Kenshi Yonezu', 'GHOST World Tour 2027', '2027-01-29', 'Singapore Indoor Stadium', 'Singapur', 'Singapur', 1.3521, 103.8198, 'https://www.jambase.com/article/kenshi-yonezu-tour-dates-2027-ghost', 'Gira mundial en arenas.'),
  ('Kenshi Yonezu', 'GHOST World Tour 2027', '2027-02-04', 'Oakland Arena', 'Oakland', 'Estados Unidos', 37.7516, -122.2005, 'https://www.jambase.com/article/kenshi-yonezu-tour-dates-2027-ghost', 'Gira mundial en arenas.'),
  ('Kenshi Yonezu', 'GHOST World Tour 2027', '2027-02-06', 'Kia Forum', 'Inglewood (Los Ángeles)', 'Estados Unidos', 33.9617, -118.3531, 'https://www.jambase.com/article/kenshi-yonezu-tour-dates-2027-ghost', 'Gira mundial en arenas.'),
  ('Kenshi Yonezu', 'GHOST World Tour 2027', '2027-02-09', 'Palacio de los Deportes', 'Ciudad de México', 'México', 19.4326, -99.1332, 'https://www.jambase.com/article/kenshi-yonezu-tour-dates-2027-ghost', 'Gira mundial en arenas.'),
  ('Kenshi Yonezu', 'GHOST World Tour 2027', '2027-02-12', 'Prudential Center', 'Newark (Nueva York)', 'Estados Unidos', 40.7357, -74.1724, 'https://www.jambase.com/article/kenshi-yonezu-tour-dates-2027-ghost', 'Gira mundial en arenas.'),
  ('Kenshi Yonezu', 'GHOST World Tour 2027', '2027-02-14', 'Scotiabank Arena', 'Toronto', 'Canadá', 43.6532, -79.3832, 'https://www.jambase.com/article/kenshi-yonezu-tour-dates-2027-ghost', 'Gira mundial en arenas.'),
  ('Kenshi Yonezu', 'GHOST World Tour 2027', '2027-02-24', 'The O2', 'Londres', 'Reino Unido', 51.5074, -0.1278, 'https://www.jambase.com/article/kenshi-yonezu-tour-dates-2027-ghost', 'Gira mundial en arenas.'),
  ('Kenshi Yonezu', 'GHOST World Tour 2027', '2027-02-26', 'Accor Arena', 'París', 'Francia', 48.8566, 2.3522, 'https://www.jambase.com/article/kenshi-yonezu-tour-dates-2027-ghost', 'Gira mundial en arenas.'),
  ('Kenshi Yonezu', 'GHOST World Tour 2027', '2027-02-28', 'Ziggo Dome', 'Ámsterdam', 'Países Bajos', 52.3676, 4.9041, 'https://www.jambase.com/article/kenshi-yonezu-tour-dates-2027-ghost', 'Gira mundial en arenas.'),
  ('Centimillimental', 'LATIN AMERICA TOUR 2027', '2027-05-07', 'Circo Volador', 'Ciudad de México', 'México', 19.4326, -99.1332, 'https://www.electricbloomwebzine.com/tours/centimillimental-latin-america-tour-2027', 'Primera vez en Argentina, Brasil y Perú.'),
  ('Centimillimental', 'LATIN AMERICA TOUR 2027', '2027-05-09', 'C Art Media', 'Buenos Aires', 'Argentina', -34.6037, -58.3816, 'https://www.electricbloomwebzine.com/tours/centimillimental-latin-america-tour-2027', 'Primera vez en Argentina, Brasil y Perú.'),
  ('Centimillimental', 'LATIN AMERICA TOUR 2027', '2027-05-12', 'Terra SP', 'São Paulo', 'Brasil', -23.5505, -46.6333, 'https://www.electricbloomwebzine.com/tours/centimillimental-latin-america-tour-2027', 'Primera vez en Argentina, Brasil y Perú.'),
  ('Centimillimental', 'LATIN AMERICA TOUR 2027', '2027-05-14', 'Teatro Coliseo', 'Santiago', 'Chile', -33.4489, -70.6693, 'https://www.electricbloomwebzine.com/tours/centimillimental-latin-america-tour-2027', 'Primera vez en Argentina, Brasil y Perú.'),
  ('Centimillimental', 'LATIN AMERICA TOUR 2027', '2027-05-16', 'Centro de Convenciones Barranco', 'Lima', 'Perú', -12.0464, -77.0428, 'https://www.electricbloomwebzine.com/tours/centimillimental-latin-america-tour-2027', 'Primera vez en Argentina, Brasil y Perú.'),
  ('Centimillimental', 'LATIN AMERICA TOUR 2027', '2027-05-18', 'Showcenter Complex', 'Monterrey', 'México', 25.6866, -100.3161, 'https://www.electricbloomwebzine.com/tours/centimillimental-latin-america-tour-2027', 'Primera vez en Argentina, Brasil y Perú.'),
  ('HOTEI', 'GUITARHYTHM WORLD TOUR 2027', '2027-03-28', 'Por anunciar', 'Hong Kong', 'China', 22.3193, 114.1694, 'https://tokyonoizu.com/japanese-band-tours', 'Arranque de la gira mundial de Tomoyasu Hotei.')
) as v(banda, titulo, fecha, lugar, ciudad, pais, lat, lon, enlace, descripcion)
where v.fecha::date >= current_date
  and not exists (select 1 from public.eventos e where lower(e.banda) = lower(v.banda) and e.fecha = v.fecha::date)
on conflict (banda, fecha, ciudad) do nothing;

select count(*) as conciertos_aprobados_que_vienen from public.eventos where estado = 'aprobado' and fecha >= current_date;
