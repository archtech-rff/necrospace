# Prompts para Kiro

> Nota: estos prompts se escribieron para la primera versión en JavaScript. El sitio ahora es PHP y ya tiene todas las zonas. Si usas Kiro, pídele primero que lea `README.md` y `.kiro/steering/`, y usa estos prompts solo como idea de qué pedir.

## Cómo usarlos
1. Abre en Kiro la carpeta del proyecto con el kit ya descomprimido. En el panel de Kiro, sección Steering, deben verse 5 archivos: `product`, `tech`, `structure`, `estetica` y `datos`. Kiro los lee solo en cada conversación; por eso los prompts son cortos.
2. Un prompt = una conversación nueva en modo **Spec**. Si Kiro te ofrece **Quick Spec**, úsalo: el diseño ya está decidido en el steering y te ahorras las rondas de aprobación.
3. Antes de ejecutar, lee la lista de tareas que propone. Si mete algo que no está en el alcance, bórralo.
4. Al terminar cada prompt: prueba la lista "Hecho cuando", publica y guarda (commit).
5. Para errores usa el prompt de bug del final, uno por error.

Sobre los créditos: el plan gratis de Kiro trae 50 al mes y cada prompt gasta varios. Pide una cosa concreta por mensaje, nunca "mejora todo". Si se acaban, pídele a Claude los archivos que falten: ya conoce el proyecto entero.

Antes de cada fase revisa en `docs/PASOS.md` la parte que le toca.

## El plan en una mirada

| Cuándo | Prompt | Resultado |
|---|---|---|
| Para el jueves 19 | 0A, 0B y datos demo | Todas las páginas abren y lo básico de cada zona funciona, en línea |
| Vie 20 y sáb 21 | Fase 1 | Música real: buscador, enterrar canciones, previews |
| Dom 22 y lun 23 | Fase 2 | Pagos y Mercado negro completo |
| Mar 24 | Fase 3 | Capilla y Relicario completos |
| Mié 25 | Fase 4 y cierre | Oráculo con API, moderación y pulido |

En la base funcional del jueves todo corre solo con la base de datos: sin Edge Functions, sin pagos y sin APIs externas. Eso llega en las fases 1 a 4.

---

## Fase 0A — Cimientos y criptas

```
Lee el steering completo. La base de datos ya está instalada y verificada en Supabase (parte A de docs/PASOS.md).

Construye la FASE 0A. Antes de programar dime en 5 líneas tu plan y cualquier contradicción que veas en el steering.

Alcance:
1. Estructura de carpetas de structure.md, js/config.js con marcadores para mi URL y mi publishable key, js/supabase.js, js/sesion.js y js/ui.js.
2. Sistema visual de estetica.md en css/base.css y css/componentes.css: tokens, tipografías, friso, marco, botones, formularios y avisos.
   La estética es la prioridad número uno de este proyecto: lo quiero lo más bello y atmosférico posible, no una maqueta plana. Implementa completa la sección "Luz y sombra" de estetica.md: css/luz.css y js/luz.js con los tokens de sombra en capas, marcos con volumen, viñeta y textura de terciopelo, y el motor de luz (llamas con data-luz, halos, sombras proyectadas con data-sombra que apuntan en contra de la llama). Úsalo ya en el friso, la portada y la cripta. Antes de programarlo explícame en 5 líneas cómo vas a calcular las sombras.
3. TODAS las páginas de structure.md creadas desde ahora, cada una con friso, pie, su título y su marco principal, y enlazadas entre sí. Las que se llenan en la Fase 0B quedan con su estado "cargando" listo.
4. index.html: portada con las siete puertas, cada una lleva a su zona.
5. entrar.html: registro (correo, contraseña, username con verificación en vivo usando username_disponible, nombre visible) e inicio de sesión. Cerrar sesión desde el friso. El friso muestra mi nombre y mi saldo de óbolos con mi_resumen().
6. cripta.html?u=<username>: perfil con rpc cripta, muro paginado (leer, firmar y borrar según permisos), seguir y dejar de seguir, contador de visitas y Top 8. Aplica tema.datos.vars como variables CSS dentro de .cripta.
7. editar-cripta.html: nombre visible, epitafio, bio, color de acento, avatar y banner (subida al bucket media) y orden del Top 8 con fijar_top.
8. 404.html y el estado "cripta no encontrada".
9. README.md corto: qué es, cómo correrlo en local y cómo publicarlo.

Fuera de alcance: el contenido de las demás zonas (Fase 0B), Edge Functions, pagos y APIs externas.

Hecho cuando:
- Ningún enlace del sitio está roto: todas las páginas abren.
- Me registro, entro, edito mi cripta con foto, firmo el muro de otra cuenta y todo se ve también sin sesión.
- Se ve bien a 360 px y en escritorio, y se puede recorrer con teclado.
- Las llamas parpadean cada una a su ritmo, iluminan lo que tienen cerca y las sombras de los elementos apuntan en contra de la llama. Con prefers-reduced-motion todo queda iluminado pero quieto.
- El sitio se mueve fluido en un celular de gama media y el texto se lee bien incluso en las zonas en penumbra.
- No hay llaves secretas en el repositorio y ningún dato de usuario se pinta con innerHTML.

Al terminar dime qué probaste, qué no pudiste probar y los pasos exactos para publicarlo en Vercel.
```

## Fase 0B — Lo básico de cada zona

```
FASE 0B. Las páginas ya existen (Fase 0A). Ahora cada zona hace lo básico usando solo la base de datos: tablas y funciones RPC de datos.md. Nada de Edge Functions, pagos ni APIs externas todavía.

Alcance:
1. Cementerio: cementerio.html lista las lápidas con portada, título, artista, autor y flores, con orden por recientes o por más flores y paginación. tumba.html?id= muestra la lápida y su epitafio; dejar y retirar flor; editar el epitafio o borrar si es mía. El botón "Enterrar una canción" se ve, pero avisa que el buscador de música se abre en la siguiente etapa.
2. Capilla: capilla.html muestra velas_vivas() con mensaje, tiempo restante y veces avivada. Encender una vela común (hasta 280 caracteres, con contador), avivar (oculto si es mía o ya la avivé) y apagar la mía. Es la pieza estrella: aplica aquí toda la iluminación dinámica de estetica.md. Cada vela es una fuente de luz con halo y charco de luz, su altura e intensidad dependen del tiempo que le queda, las confesiones y la cera proyectan sombra según su llama, el cursor o el dedo lleva el cerillo que revela el altar, hay destello al encender, la luz crece al avivar y sale humo al apagar.
3. Grimorio: grimorio.html con los cinco capítulos (musica "Réquiem", conciertos "Misas", estilo "Vestuario", videojuegos "Otros mundos", aquelarre "Aquelarre") y sus hilos, primero fijados y luego por última actividad; crear hilo. hilo.html?id= con sus páginas paginadas, responder y borrar lo mío; aviso si está cerrado.
4. Mercado negro, solo lectura: mercado.html con tiendas visibles y productos, filtro por categoría y búsqueda por nombre; tienda.html?t=<slug> y producto.html?id=<id>. El botón "Comprar" avisa que los pagos se activan en la siguiente etapa.
5. Relicario: catálogo de reliquias por tipo con su precio en óbolos; Comprar con comprar_reliquia, estado "Ya la tienes" y Equipar o Quitar con equipar_reliquia para temas e insignias. Los paquetes de óbolos y la suscripción de vendedor se muestran con los precios de precios(), con el botón de pagar desactivado y el mismo aviso.
6. Oráculo: oraculo.html dibuja la luna y dice la fase de hoy calculándola en el navegador (la API lunar llega después), con un presagio del día tomado de una lista local según fecha y fase.
7. mi-tienda.html, pedidos.html, pago.html y admin.html: explican qué se podrá hacer ahí y cuándo. mi-tienda.html además dice si soy vendedor o no; admin.html solo deja pasar al rol admin.
8. Luz de ambiente de cada zona según estetica.md: luna fría y sombras largas en el Cementerio, faroles en el Mercado negro, vitrinas iluminadas en el Relicario y la luna como fuente de luz en el Oráculo.
9. Cada página maneja cargando, vacío, error y con datos.

Hecho cuando:
- Con datos demo cargados, todas las zonas muestran contenido y se pueden recorrer sin sesión.
- Con sesión puedo: dejar una flor, encender y avivar una vela, abrir un hilo y responder, y comprar y equipar una insignia con mis 50 óbolos de bienvenida.
- En ninguna respuesta de red aparece quién escribió una vela ajena.
- Ningún botón queda muerto: lo que aún no funciona lo dice con un aviso claro.
- En la Capilla, al mover el cursor el altar se revela con el cerillo, las sombras de cada vela apuntan en contra de su llama y una vela por apagarse da menos luz que una recién encendida.
- Con 30 velas en pantalla la página sigue fluida en celular.
```

## Datos demo — necesario antes de la revisión

Sin esto el Cementerio y el Mercado se ven vacíos, porque enterrar canciones y abrir tiendas llegan en las fases 1 y 2.

```
Crea scripts/sembrar-demo.mjs (Node) para llenar la base con contenido de muestra.

- Usa @supabase/supabase-js con SUPABASE_URL y SUPABASE_SECRET_KEY leídas de variables de entorno. La secret key nunca se escribe en el repositorio.
- Crea 8 cuentas demo con auth.admin.createUser (correo confirmado, contraseña común de demo, username y nombre_visible en user_metadata) y complétales la cripta: epitafio, bio y color.
- Para 20 canciones de una lista dentro del script (visual kei, gótico, post-punk, darkwave y rock mexicano oscuro) busca cada una en https://api.deezer.com/search y crea su tumba con datos reales de Deezer y un epitafio corto. Reparte flores entre las cuentas.
- Agrega seguimientos con Top 8, firmas en muros, 6 velas vivas y 3 hilos con respuestas.
- Crea 2 tiendas demo: para cada dueño inserta un pago de concepto 'suscripcion' con proveedor 'simulado', confírmalo con rpc confirmar_pago, y luego crea la tienda con 5 productos de distintas categorías.
- Como el script usa la secret key, las columnas de dueño (autor_id, usuario_id, dueno_id) sí se mandan explícitas.
- Que se pueda correr dos veces sin duplicar, y que exista --borrar para quitar solo lo demo.

No toques nada del front. Al terminar dime el comando exacto para correrlo.
```

---

## Fase 1 — Música real

```
FASE 1. Antes de empezar relee en tech.md las secciones de APIs externas y Edge Functions, y confirma en la documentación de Supabase la firma actual de withSupabase.

Alcance:
1. Edge Function musica (auth publishable) con las acciones buscar, cancion y artista. Una canción se responde como { deezer_id, titulo, artista, album, portada, preview, duracion, enlace }.
2. js/datos/musica.js y un buscador de canciones reutilizable: campo con espera de 400 ms, resultados con portada y botón para escuchar 30 segundos, un solo audio sonando a la vez.
3. Enterrar una canción desde cementerio.html: buscar, elegir, escribir el epitafio y guardar en tumbas. Si ya la enterré, avisar. Reemplaza el aviso de la Fase 0B.
4. tumba.html: reproducir el preview (pedirlo fresco con accion=cancion), bloque "Sobre el artista" con biografía corta, etiquetas y parecidos de Last.fm con su crédito, y otras tumbas de la misma canción.
5. Canción de perfil: en editar-cripta se elige con el buscador; en cripta aparece un reproductor con portada, sin reproducción automática.
6. Documenta en docs/PASOS.md los comandos para desplegar la función y registrar el secreto LASTFM_API_KEY.

Hecho cuando:
- Busco una canción, la entierro, otra cuenta le deja flor y el contador sube.
- El preview suena aunque la tumba tenga días de creada.
- Sin sesión se puede ver y escuchar todo; para enterrar o dejar flor se pide entrar.
- La API key de Last.fm no aparece en el front.
```

## Fase 2 — Dinero y Mercado negro

```
FASE 2. Relee completa la sección Pagos de tech.md. Trabaja todo con PAGOS_MODO=simulado; el modo mercadopago se enciende al final.

Alcance:
1. Edge Functions crear-pago, verificar-pago y mp-webhook, tal como las describe tech.md.
2. relicario.html: activa los botones de pagar de óbolos y suscripción. Pagar hace iniciar_pago, luego crear-pago y después redirige o muestra el éxito simulado. Muestra hasta cuándo está vigente mi suscripción.
3. pago.html: lee los parámetros de regreso, llama verificar-pago y muestra aprobado, pendiente o rechazado, con el siguiente paso en cada caso.
4. mi-tienda.html: si no soy vendedor, invita a suscribirse. Si lo soy y no tengo tienda, la creo (slug, nombre, descripción, logo y banner). Panel con abrir o cerrar la tienda, alta, edición y baja de productos con imagen, pedidos recibidos con marcar enviado y entregado, y ganancias_tienda().
5. Compra en el mercado: carrito separado por tienda en localStorage, luego crear_pedido y pago. Reemplaza el aviso de la Fase 0B.
6. pedidos.html: mis compras con su estado, cancelar si está pendiente y reintentar un pago pendiente.
7. Distintivo de vendedor en el friso y en la cripta.
8. Documenta en docs/PASOS.md los secretos y el despliegue de las tres funciones.

Hecho cuando:
- En modo simulado completo de punta a punta los tres cobros: óbolos, suscripción y pedido.
- Sin suscripción no puedo crear tienda, y una tienda con suscripción vencida deja de verse.
- En modo mercadopago, un pago de prueba con titular APRO queda aprobado y uno con OTHE queda rechazado.
- Confirmar dos veces el mismo pago no duplica óbolos ni descuenta stock dos veces.
- Ningún precio ni total se calcula en el navegador.
```

## Fase 3 — Capilla y Relicario completos

```
FASE 3.

Alcance:
1. capilla.html: pulido final de la iluminación dinámica. Revisa llamas, halos, sombras proyectadas, cerillo, destello, humo y rendimiento contra la sección "Luz y sombra" de estetica.md y corrige lo que no se vea de primer nivel. La lista se refresca cada 60 segundos sin que las llamas salten.
2. Al encender una vela se elige el tipo entre la común y las que tengo en mi inventario; cada tipo se dibuja con su color y su llama (vela_datos).
3. relicario.html: vista previa de cada reliquia (los temas como mini cripta pintada con sus vars, las insignias con su ícono, las velas con su duración). Si no alcanza el saldo, enlaza a comprar óbolos.
4. La insignia equipada se ve junto al nombre en cripta, muro, tumbas e hilos. Dibuja los íconos como SVG propios en assets/insignias/: llave, murcielago, rosa, luna, cruz y corona.

Hecho cuando:
- Compro una vela especial, la enciendo y dura lo que dice.
- Compro un tema, lo equipo y mi cripta cambia de colores, incluido el tema claro Visual shock.
- Cada tipo de vela da luz de su propio color (la negra, violeta; el cirio de luna, plateada).
- Con prefers-reduced-motion las llamas quedan quietas pero todo sigue iluminado.
```

## Fase 4 — Oráculo con API, moderación y pulido

```
FASE 4.

Alcance:
1. Edge Function oraculo y oraculo.html: la fase ahora viene de MET Norway, con el cálculo local de la Fase 0B como respaldo; porcentaje iluminado y crédito a MET Norway. Además el atributo data-luna en <html> ajusta el ambiente de todo el sitio de forma sutil: más plateado con luna llena, más oscuro con luna nueva.
2. Grimorio: editar mi hilo y mis páginas.
3. Botón Reportar en tumbas, velas, hilos, páginas, firmas del muro, productos, tiendas y criptas: inserta en reportes sin .select().
4. admin.html, solo para rol admin: reportes pendientes con enlace al contenido, resolver o descartar, borrar contenido, suspender tienda, fijar o cerrar hilo y apagar vela.
5. Pulido: estados vacío y de error en todas las páginas, títulos y metadatos, favicon, repaso responsive y de teclado, y README final con las APIs usadas y sus créditos.

Hecho cuando:
- El admin cierra un hilo y ya no admite respuestas.
- El oráculo responde aunque la API lunar falle (probar forzando el respaldo local).
- Un reporte hecho por un usuario aparece en admin.html y se puede resolver.
- Una cuenta sin rol admin no puede entrar a admin.html ni ejecutar sus acciones.
```

---

## Cierre — revisión antes de entregar

```
Revisión de entrega. No agregues funciones nuevas.

1. Recorre cada zona con dos cuentas y sin sesión siguiendo los "Hecho cuando" de las fases, y dame una tabla con zona, prueba y resultado.
2. Busca en todo el repositorio llaves secretas, tokens y usos de innerHTML con datos de usuarios. Lista lo que encuentres y arréglalo.
3. Revisa a 360 px de ancho y con solo teclado: lista los problemas y arréglalos.
4. Confirma que todas las Edge Functions están desplegadas, con sus secretos puestos, y dime en qué modo quedó PAGOS_MODO.
5. Actualiza README.md: qué es Necrópolis, zonas, tecnologías, APIs externas con sus créditos, cómo se instala la base y cómo se publica.
```

## Bug — un error a la vez

```
Bug en <página o función>.
Qué hice: <pasos>
Qué esperaba: <resultado>
Qué pasó: <resultado real y mensaje de consola o de red, copiado tal cual>

Encuentra la causa, explícamela en dos líneas y corrige solo eso. No reescribas otras partes.
```
