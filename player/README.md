# Waveline

Reproductor HTML independiente. Serví la carpeta `player/` completa por HTTPS o localhost. Para probar desde esta carpeta, ejecutá `python3 -m http.server 8000` y abrí http://localhost:8000/. No requiere compilación, archivos de la raíz, credenciales ni paquetes.

## Playlists

- El selector de la barra inferior permite cambiar de lista directamente y muestra la posición del tema a su lado. En pantallas pequeñas, el botón Playlists muestra solo el ícono. **Playlists** abre el panel lateral. **Fijar en player** deja una versión compacta debajo del reproductor. Podés quitarla desde la barra o el panel. La preferencia se guarda en el navegador.
- **Explorar** busca por nombre de playlist e incluye Favoritos. Abrir o cerrar el panel, buscar y fijar la cola mantienen la reproducción. Elegir otra playlist detiene la anterior.
- La búsqueda por tema o artista y las acciones de gestión quedan en el panel. Pulsá el título del pie para quitar el filtro y volver al tema actual.
- Las duraciones se leen de `duration` en segundos enteros, se reutilizan por ID y se aprenden al reproducir. **Personalizar → Precargar duraciones** permite consultar los tiempos faltantes con una clave propia de YouTube Data API v3. Restringila a esta API y a los orígenes autorizados. Se envía directamente a Google, no se guarda en la biblioteca. Las siguientes listas se consultan automáticamente durante esa sesión, en lotes de hasta 50 IDs. Se conservan al exportar. `--:--` indica que todavía se desconoce el tiempo.

## Biblioteca

- **Agregar** acepta un enlace de playlist pública o varios videos de YouTube, uno por línea, IDs separados por coma/espacio o un enlace inline con `video_ids` o `playlist`. Si el enlace incluye `list`, se interpreta como playlist. Para agregar solo un video, pegá su ID o quitá ese parámetro.
- **Editar** permite renombrar, reordenar y eliminar líneas en las listas locales. Cada línea admite `ID | Artista - Tema`. Las playlists remotas se actualizan con el botón de sincronización. Al sumarles videos se crea una copia local.
- **Biblioteca JSON** importa listas sin borrar las existentes. La exportación incluye favoritos como una lista más. Las preferencias y las listas se guardan en el navegador, por origen. Exportá una copia antes de cambiar de dominio.
- **Video** en el encabezado alterna entre portada y vista de video mediante CSS, sin invocar Play/Pausa, reemplazar el iframe ni modificar la posición. La preferencia se conserva al cambiar de tema o pista. Si Video está apagado, la portada reemplaza visualmente el iframe. La continuidad de un iframe no visible depende de YouTube y del navegador. **Pausa** conserva la posición; **Stop** detiene el iframe, reinicia el contador a 00:00 y conserva la pista elegida para el siguiente Play. Las imágenes se solicitan por ID. Si falla la primera solicitud, se prueba la ruta opcional de Vercel `player/art/:id` y otro dominio de miniaturas de YouTube antes de recurrir a la ilustración local. YouTube puede mostrar su marca, avisos o enlaces propios.
- **Detalles** oculta o muestra el título y artista sin detener la reproducción. El estado, los tiempos y la barra de posición siguen visibles.
- **Volumen** abre un control vertical sobre el botón. Bajalo a cero para silenciar. Se cierra con Escape, al pulsar de nuevo o al interactuar fuera.
- **Personalizar** ajusta acento, ancho, altura de fila, altura del menú de playlists y onda decorativa por tema. El menú muestra hasta 4 filas por defecto, ajustables de 2 a 10 según el espacio disponible. En navegadores sin `base-select`, el sistema controla el menú nativo. La onda es una máscara decorativa por ID sobre el control de posición real. Su parte con el color de acento del tema indica el tiempo transcurrido. Desactivala para usar la barra clásica. Los controles Clásicos, Estudio, Compactos y Minimalista se eligen por tema.
- La barra espaciadora alterna reproducción y pausa fuera de los controles. Detener destruye el iframe.

`library.json` se lee al inicio si todavía no hay una biblioteca guardada. Podés distribuirlo vacío con `[]`. Las siete listas de ejemplo contienen títulos e IDs del catálogo de WebDeck. Si solo está guardada la lista de ejemplo original intacta, se agregan las otras seis una vez. En bibliotecas personalizadas, usá **Biblioteca JSON → Sumar listas de ejemplo** para agregar las que falten por nombre. No se incluye audio.

```json
[
  {"name":"Videos","tracks":[{"id":"abcdefghijk","title":"Artista - Tema"}]},
  {"name":"Lista pública","listId":"PL_REEMPLAZAR"}
]
```

**Pulse** usa un panel alto con la portada de fondo, sin duplicar la imagen. Video está apagado por defecto y su preferencia se guarda por tema. Si se activa, se muestra una ventana fija del iframe oficial por encima del player, incluso con la playlist fijada. Arrastrá la cabecera; el botón diagonal cambia el tamaño con clic, arrastre o flechas, y el borde inferior derecho admite el resize CSS nativo donde el navegador lo soporta. La X muestra nuevamente solo la portada, sin detener la pista. No es el Picture-in-Picture nativo del sistema operativo.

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

- En pantallas táctiles, la ventana de Pulse tiene objetivos de al menos 44 px, barra inferior para ajustar tamaño y margen de seguridad en los bordes. Los gestos capturan el puntero y bloquean el clic residual; el scroll normal se mantiene, y se contiene la recarga por overscroll mientras el video flota.

- La importación de una playlist remota crea el iframe sin declarar un videoId vacío: la API real rechaza esa propiedad incluso si su valor es undefined. Si YouTube no expone los IDs de la lista, se conserva el enlace y se puede importar un JSON o IDs explícitos.

- Al pegar una URL, se intenta cargar el nombre oficial mediante oEmbed, y se consultan los títulos faltantes por ID sin reproducir cada video. El catálogo de metadatos `playlist-snapshots.json` permite abrir listas conocidas aun cuando el iframe no devuelve la cola; no es una entrada nueva en la biblioteca hasta que se pega su URL. VJ Sets contiene los 29 elementos con títulos y duraciones comprobados el 25/12/2026. Sincronizar vuelve a consultar la fuente. Para playlists arbitrarias cuyo iframe no expone los IDs, una clave opcional de YouTube Data API habilita `playlists.list`, `playlistItems.list` paginado y la consulta de duraciones, sin persistir la clave.
