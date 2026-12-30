# Waveline

Reproductor HTML independiente. Serví la carpeta `player/` completa por HTTPS o localhost. Para probar desde esta carpeta, ejecutá `python3 -m http.server 8000` y abrí http://localhost:8000/. No requiere compilación, archivos de la raíz, credenciales ni paquetes.

## Playlists

- El selector de la barra inferior permite cambiar de lista directamente y muestra la posición del tema a su lado. En pantallas pequeñas, el botón Playlists muestra solo el ícono. **Playlists** abre el panel lateral. **Fijar en player** deja una versión compacta debajo del reproductor. Podés quitarla desde la barra o el panel. La preferencia se guarda en el navegador.
- **Explorar** busca por nombre de playlist e incluye Favoritos. Abrir o cerrar el panel, buscar y fijar la cola mantienen la reproducción. Elegir otra playlist detiene la anterior.
- La búsqueda por tema o artista y las acciones de gestión quedan en el panel. Pulsá el título del pie para quitar el filtro y volver al tema actual.
- Las duraciones se leen de `duration` en segundos enteros, se reutilizan por ID y se aprenden al reproducir. **Personalizar → Precargar duraciones** permite consultar los tiempos faltantes con una clave propia de YouTube Data API v3. Restringila a esta API y a los orígenes autorizados. Se envía directamente a Google, no se guarda en la biblioteca. Las siguientes listas se consultan automáticamente durante esa sesión, en lotes de hasta 50 IDs. Se conservan al exportar. `--:--` indica que todavía se desconoce el tiempo.

## Biblioteca

- **+ Lista** crea una playlist. Pegá una URL de YouTube o agregá videos por ID. **Agregar tema** abre el editor de la lista activa con el foco en el enlace. Se consulta el título público y, si hay clave, la duración. Si faltan datos, completalos a mano.
- **Editar** permite cambiar nombre, títulos y artistas o quitar temas antes de guardar. **Modo avanzado** admite una línea por video con `ID | título`. Al volver a importar el mismo ID de playlist, Waveline conserva el nombre local, el orden y los cambios. Agrega al final los IDs nuevos y recuerda los eliminados. Los cambios quedan en el navegador. Para sincronizar durante la reproducción se usa la API si hay clave o una copia local si existe.
- En una lista abierta, un enlace `watch?v=…&list=…` añade el video. Para importar una playlist sin video usá **+ Lista**. La entrada individual rechaza un ID repetido. El modo avanzado admite filas repetidas. Si la lista ya tiene temas, no podés guardar una edición sin ninguno. Para quitarla usá **Eliminar**.
- **Biblioteca JSON** suma las listas nuevas. Si coincide el `listId`, la copia aporta el nombre, el orden y las ediciones de sus filas. Se respetan las bajas explícitas (`removed`) de ambas versiones y se agregan al final los IDs locales que falten. Volver a cargar esa copia no duplica sus temas. Las listas manuales sin `listId` se agregan por separado. Si el tema actual sigue presente, se conserva su posición, incluso después de recargar antes de pulsar Play. La exportación incluye favoritos como una lista más. Las preferencias y las listas se guardan en el navegador, por origen. Exportá una copia antes de cambiar de dominio.
- **Video** muestra u oculta el iframe sin interrumpir la pista desde Waveline. La portada es la vista inicial y la preferencia se guarda por tema. En [el laboratorio](./?lab=1) podés alternar portada y simulación visual con un reloj silencioso y preferencias separadas. **Pausa** conserva la posición; **Stop** detiene el iframe, reinicia el contador a 00:00 y conserva la pista elegida para el siguiente Play. Las imágenes se solicitan por ID. Si falla la primera solicitud, se prueba la ruta opcional de Vercel `player/art/:id` y otro dominio de miniaturas de YouTube antes de recurrir a la ilustración local. YouTube puede mostrar su marca, avisos o enlaces propios.
- **Detalles** oculta o muestra el título y artista sin detener la reproducción. El estado, los tiempos y la barra de posición siguen visibles.
- **Volumen** abre un control vertical sobre el botón. Bajalo a cero para silenciar. Se cierra con Escape, al pulsar de nuevo o al interactuar fuera.
- **Personalizar** comparte escala, espaciado, redondeo, ancho, escala de ítems, límite de menú, acento, preset y onda entre temas. El menú usa altura automática de forma predeterminada en instalaciones nuevas. Avanzado permite ajustar los colores, contraste de bordes, tamaño de miniaturas y vista de portada de cada tema por separado. El reset global respeta esos ajustes.
- La barra espaciadora alterna reproducción y pausa fuera de los controles. Detener destruye el iframe.

`library.json` se lee al inicio si todavía no hay una biblioteca guardada. Podés distribuirlo vacío con `[]`. Las siete listas de ejemplo contienen títulos e IDs del catálogo de WebDeck. Si solo está guardada la lista de ejemplo original intacta, se agregan las otras seis una vez. En bibliotecas personalizadas, usá **Biblioteca JSON → Sumar listas de ejemplo** para agregar las que falten por nombre. No se incluye audio.

```json
[
  {"name":"Videos","tracks":[{"id":"abcdefghijk","title":"Artista - Tema"}]},
  {"name":"Lista pública","listId":"PL_REEMPLAZAR"}
]
```

Cada tema permite activar **Portada y video flotante** en Personalizar → Avanzado. Pulse la trae activa por defecto. Al contraer el panel se conserva la línea de tiempo y se libera el espacio del título. La vista expandida usa un panel alto con la portada de fondo, sin duplicar la imagen. Al activar Video, la ventana flota sobre el player incluso con la playlist fijada. Arrastrá la cabecera; el botón diagonal cambia el tamaño con clic, arrastre o flechas, y el borde inferior derecho admite el resize CSS nativo donde el navegador lo soporta. La X vuelve a la portada y conserva el mismo iframe. No es el Picture-in-Picture nativo del sistema operativo.

## Integración

La [IFrame Player API](https://developers.google.com/youtube/iframe_api_reference) se carga bajo demanda. Solo la precarga opcional usa YouTube Data API. Los nombres desconocidos muestran el ID hasta que YouTube entrega el título durante la reproducción. El navegador puede exigir otro clic. La disponibilidad depende del propietario, la región, los permisos de inserción y el envío del Referer. Los errores indican si falló el script, el iframe o YouTube devolvió un código; Play reintenta una carga fallida del script sin borrar la biblioteca. El reproductor oficial transmite video y sonido juntos. Se utiliza controls=0, fs=0 y rel=0; este último limita recomendaciones al mismo canal, no las elimina. La marca, el avatar, el título y otros elementos propios de YouTube no se pueden desactivar mediante parámetros documentados.

## Personalización y mantenimiento

- `assets/css/themes.css` define Carbon, Arctic y Pulse mediante variables. Las preferencias guardadas tienen prioridad sobre esos valores.
- `assets/css/controls.css` adapta los controles Toolskin y el selector CSS de v3 con respaldo nativo. `deck.css` contiene la distribución y las consultas de contenedor.
- `assets/css/toolskin.css` agrupa los módulos locales de primitivas, superficies, gradientes, botones, chips y campos. Para actualizarlo desde el repo completo ejecutá `node sync-toolskin.mjs`. Este paso es opcional. No se necesita el inicializador global de Toolskin.
- `assets/images/` contiene las ilustraciones. Los íconos SVG están en `assets/js/icons.js`. La personalización, la lectura de fuentes y el reproductor se separan en módulos ES.
- Ejecutá `node sources.test.mjs` con Node 22.12+ para probar la lectura de enlaces y JSON.

- Prueba opcional de interfaz sin audio ni solicitudes externas: `python ui.test.py` (requiere Python Playwright y Chromium instalados solo en el entorno de pruebas). Verifica transporte simulado, tamaño de video, picker, sidebar, temas y persistencia en cinco viewports. No verifica reproducción real de YouTube.

- `python window.test.py`: comprueba ratios y herencia de altura, ventanas superpuestas con cola fijada, resize por clic/arrastre/teclado/nativo, pie de playlist y máximo de recálculos en una ráfaga de arrastre. Ver `AGENTS.md`.

- `python loading.test.py`: bloquea la primera solicitud de la API, comprueba reintento, carga remota simulada e importación inline sin conexión al contenido.

- La sesión conserva playlist, favoritos, pista y tiempo localmente. Se toma un checkpoint cada cinco segundos durante playback y al buscar/pausar/ocultar o salir de la página. Al volver, Play recupera la posición sin autoplay; Stop reinicia a cero. La reproducción con la pantalla bloqueada depende de YouTube y del sistema.
- `python resume.test.py`: verifica la recuperación de sesión, el segundo de inicio y Stop sin reproducir contenido externo.

- En pantallas táctiles, la ventana flotante tiene objetivos de al menos 44 px, barra inferior para ajustar tamaño y margen de seguridad en los bordes. Los gestos capturan el puntero y bloquean el clic residual; el scroll normal se mantiene, y se contiene la recarga por overscroll mientras el video flota.

- La importación de una playlist remota crea el iframe sin declarar un videoId vacío: la API real rechaza esa propiedad incluso si su valor es undefined. Si YouTube no expone los IDs de la lista, se conserva el enlace y se puede importar un JSON o IDs explícitos.

- Al pegar una URL, se intenta cargar el nombre oficial mediante oEmbed, y se consultan los títulos faltantes por ID sin reproducir cada video. El catálogo de metadatos `playlist-snapshots.json` permite abrir listas conocidas aun cuando el iframe no devuelve la cola; no es una entrada nueva en la biblioteca hasta que se pega su URL. VJ Sets contiene los 29 elementos con títulos y duraciones comprobados el 25/12/2026. Sincronizar vuelve a consultar la fuente. Para playlists arbitrarias cuyo iframe no expone los IDs, una clave opcional de YouTube Data API habilita `playlists.list`, `playlistItems.list` paginado y la consulta de duraciones, sin persistir la clave.

### Regresión de restauración L020

Desde la raíz, ejecutá `node --test player/sources.test.mjs` y `python -B player/editor.test.py /tmp/waveline-editor` con Playwright y Chromium. El segundo usa un iframe silencioso y bloquea la red externa.

En 972e16f, importar la copia sobre A/B/C devolvía A y perdía las ediciones de B. Importar otra lista sin iframe cambiaba el tema pendiente. La prueba descarga el archivo de la interfaz y lo vuelve a subir, primero sobre la misma biblioteca y después sobre la lista original. Tras sincronizar A/B/C/E y repetir la importación, la captura `restore-b.png` debe mostrar B editado a 00:42, C, D y E. También se comprueba que un error de red mantiene la cola y el iframe, y que cada reset respeta el ámbito del acento y del color de panel.

### Interacción y color · L021

- En **Personalizar → Apariencia**, Acabado ajusta el fondo en reposo de los campos, grupos y acciones auxiliares. Atenuado es el valor inicial y reemplaza Auto en las preferencias guardadas. Oscuro, Claro y Atenuado permiten graduar la intensidad. Contorno deja solo el borde en reposo. En Layout, Alto de ítems escala las opciones y las filas de playlist del 80 % al 120 % sobre sus bases anteriores. Minimal permanece plano.
- **Paleta** permite elegir una base de Sistema, Tema, Superficies, Claros u Oscuros. Cambiar de base vuelve a 100 % de opacidad y conserva el modo y la variante. El selector nativo y el campo hexadecimal permiten crear un color propio. Solo los colores manuales directos se guardan en Recientes.
- **Directo** aplica el color elegido. **This BG** lo trata como superficie y **Accent** usa sus variantes de acento. La variante modifica la base antes de aplicar la opacidad. Los degradados se ofrecen para los fondos y el acento. El acento con degradado pinta las acciones primarias y el encabezado abierto. Los controles de transporte y el texto siguen usando color sólido.
- Para volver al diseño original, restablecé el tema para recuperar el panel y el texto o los ajustes globales para el acento. Un contraste insuficiente puede dificultar la lectura con colores personalizados.
- El candado mantiene abierto el panel completo de playlists al lado del player en pantallas amplias y debajo en pantallas angostas. Volvé a pulsarlo para recuperar el panel flotante. **Fijar** mantiene la opción anterior de insertar solo los temas en el player. Reproducir ya no cierra el panel.
- El texto de interfaz evita selección accidental. Se puede seleccionar en los campos de escritura y mensajes copiables. El teclado mantiene la navegación con señales de texto, iconos y superficie. El área de arrastre del rango y la marca visible tienen dimensiones independientes.

Desde la raíz, ejecutá `python -B player/interaction.test.py /tmp/waveline-interaccion` para comprobar arrastre antes de soltar, paleta, preferencias y anclaje con una biblioteca sintética. Completá con groups, geometry, settings, surfaces, editor, window y ui. El SDK simulado no reproduce audio.

Para verificar la migración de preferencias, la distribución del editor y el cambio de vista sin recrear el iframe, ejecutá `python player/layout.test.py` desde la raíz con Playwright y Chromium instalados. La prueba simula la reproducción.

### Contrato de la paleta

El estado guarda la elección de cada destino. Por ejemplo, `{"base":"--ts-success","mode":"this-bg","variant":"dark","opacity":64}`. El nombre del token permanece estable durante el ajuste de opacidad. El valor sRGB aproximado solo alimenta el input nativo. El editor sigue aceptando colores manuales #RRGGBB y #RRGGBBAA de versiones anteriores.

Cada instancia usa `--ts-this-bg-mix-perc` para el porcentaje de color conservado en su mezcla con transparente. Al publicar el resultado en el tema, cada destino usa su propia variable de porcentaje. Un fondo puede seguir al acento sin alterar la opacidad de las otras muestras. Las referencias circulares consultan el valor original del tema para evitar invalidar las variables CSS. Las imágenes se asignan por separado del color sólido.

Ejecutá `python player/palette.test.py` desde la raíz para probar variantes, nombres, actualización de tokens en vivo, persistencia, referencias circulares y reinicios.

### Ajuste fino de controles y listas

**Barra de progreso** conserva la preferencia de onda anterior. **Acabado** acepta un porcentaje escrito, flechas del teclado o arrastre vertical. Contorno oculta el porcentaje. **Alto de ítems** usa un único multiplicador. El 100 % conserva las bases guardadas de ambas listas. La ayuda se abre con el puntero, el tacto o el teclado y se cierra con Escape.

La flecha de reinicio junto a una muestra solo restablece ese color. Restablecer tema conserva el acento global. Restablecer ajustes globales pide confirmación y conserva listas y ajustes particulares del tema.

En Metadatos, usá [Credenciales de Google Cloud](https://console.cloud.google.com/apis/credentials) y seleccioná tu proyecto. Restringí la clave por sitio y por API. El reproductor la usa solo en la pestaña, en la cabecera de la consulta. Para probar la interfaz sin credenciales ejecutá `python player/fine.test.py destino` desde la raíz. Esta prueba sirve archivos locales, impide peticiones externas y mide las filas y las opciones por separado.

### Personalizar v2

El selector Tema de Apariencia y el de la cabecera comparten la misma selección. El interruptor Modo portada se activa con un toque o con Espacio.

- **Guardar tema** exporta los cuatro colores del tema, el contraste, el modo portada y las miniaturas. **Importar tema** los aplica al tema activo.
- **Guardar** en Ajustes globales exporta la escala, las dimensiones de Layout, el acento, el estilo de controles, su intensidad y la barra de progreso. **Importar** acepta únicamente ese formato.
- **Deshacer** recupera el estado previo a la última importación hasta que edites los ajustes o cambies de tema. Un archivo inválido o un error de almacenamiento conserva el estado anterior.

Los archivos JSON de versión 1 son independientes de la biblioteca, las posiciones de reproducción y la clave de API. Para verificar ambos ámbitos ejecutá `python -B player/personalize.test.py /tmp/waveline-personalizar` desde la raíz.

### Acciones de Personalizar

Guardar descarga la configuración del ámbito seleccionado. Se habilita si hay valores propios distintos de los predeterminados y del último archivo guardado o importado en esta sesión. Los ajustes se aplican en el navegador al modificarlos. El ícono de verificación de Importar indica que los valores coinciden con la última importación.

En los anchos compactos, tocá el ícono de una fila para leer su etiqueta. Cambiá el valor desde el control de la derecha. La ayuda de cada deslizador explica la escala. Los botones conservan el nombre accesible aunque se muestre solo el ícono.
