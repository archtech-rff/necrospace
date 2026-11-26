# Necrópolis

**El MySpace gótico: una red social de música con mercado.**

Equipo: Edward Reyes y Yoel Moreno · Materia: Portales Web

## La idea
MySpace murió y con él se fue el lugar donde la gente decoraba su perfil, ponía su canción y descubría bandas. Foros hay muchos; lo que no hay es una red social hecha para la escena alternativa, con su propia estética, y donde además la gente de la escena pueda vender lo que hace.

Necrópolis es una ciudad: cada persona tiene su cripta y la ciudad tiene siete zonas.

## Zonas

| Zona | Qué es |
|---|---|
| Criptas | Perfil estilo MySpace: tema propio, canción, muro, Top 8 y contador de visitas |
| Cementerio | Cada lápida es una canción con su epitafio (reseña); las flores son los votos |
| Capilla | Confesiones anónimas en velas que se consumen solas; los demás pueden avivarlas |
| Grimorio | El foro, organizado como un libro por capítulos |
| Mercado negro | Tiendas de quienes pagan la suscripción de vendedor |
| Relicario | Donde se compran óbolos, la suscripción y las reliquias |
| Oráculo | La fase real de la luna cambia el ambiente del sitio |

## Cómo deja dinero
1. **Suscripción de vendedor**: $99 al mes para abrir tienda en el Mercado negro.
2. **Óbolos**, la moneda del sitio: se compran con dinero y sirven para reliquias (temas de cripta, insignias y velas que duran más).
3. **Comisión del 8 %** sobre cada venta del mercado.

Para la clase los cobros corren en el modo de prueba de Mercado Pago: el flujo es el real, con tarjetas de prueba.

## Tecnología
- **Servidor**: PHP. Maneja cuentas, sesiones, consultas y arma cada página.
- **Datos**: Supabase con base de datos PostgreSQL, autenticación y almacenamiento de imágenes.
- **Navegador**: HTML, CSS y JavaScript para la portada 3D y los efectos de luz.

### APIs externas
| API | Uso |
|---|---|
| Deezer | Buscador de canciones, portadas y fragmentos de 30 segundos |
| MET Norway | Fase lunar del día |
| Mercado Pago | Cobros en modo prueba |

## Base de datos
19 tablas en cuatro módulos:

- **Identidad**: usuarios, perfiles, amistades, muro, inventario
- **Comunidad**: velas, llamas, tumbas, flores, hilos, paginas, reportes
- **Dinero**: pagos, suscripciones, reliquias
- **Mercado negro**: tiendas, productos, pedidos, pedido_items

Decisiones de diseño:
- Seguridad por fila (RLS) en las 19 tablas: cada quien solo puede tocar lo suyo.
- Las reglas de dinero viven en funciones de la base: el navegador nunca decide precios, saldos ni totales.
- Un pago solo lo puede confirmar el servidor, y confirmarlo dos veces no duplica nada.
- Las velas son anónimas de verdad: la base nunca entrega quién escribió una vela ajena.
- El esquema se probó con más de 200 casos de permisos, reglas y cobros.

## Plan
| Fecha | Entrega |
|---|---|
| Jueves 19 de noviembre | Base funcional en línea: todas las páginas, registro, criptas y lo básico de cada zona |
| Jueves 26 de noviembre | Música con APIs, pagos y Mercado negro completo, moderación y pulido |
