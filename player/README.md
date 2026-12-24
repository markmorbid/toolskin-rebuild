# Waveline

Reproductor HTML independiente. Serví la carpeta `player/` completa por HTTPS o localhost. Para probar desde esta carpeta, ejecutá `python3 -m http.server 8000` y abrí http://localhost:8000/. No requiere compilación, archivos de la raíz, credenciales ni paquetes.

## Playlists

- La barra inferior muestra la lista activa y la posición del tema. **Playlists** abre el panel lateral. **Fijar en player** deja una versión compacta debajo del reproductor. Podés quitarla desde la barra o el panel. La preferencia se guarda en el navegador.
- **Explorar** busca por nombre de playlist e incluye Favoritos. Abrir o cerrar el panel, buscar y fijar la cola mantienen la reproducción. Elegir otra playlist detiene la anterior.
- La búsqueda por tema o artista y las acciones de gestión quedan en el panel. Pulsá el título del pie para quitar el filtro y volver al tema actual.
- Las duraciones aparecen cuando el reproductor las informa o el JSON incluye `duration` en segundos enteros. Se conservan al exportar. `--:--` indica que todavía se desconoce el tiempo.

## Biblioteca

- **Agregar** acepta un enlace de playlist pública o varios videos de YouTube, uno por línea. Si el enlace incluye `list`, se interpreta como playlist. Para agregar solo un video, pegá su ID o quitá ese parámetro.
- **Editar** permite renombrar, reordenar y eliminar líneas en las listas locales. Cada línea admite `ID | Artista - Tema`. Las playlists remotas se actualizan con el botón de sincronización. Al sumarles videos se crea una copia local.
- **Biblioteca JSON** importa listas sin borrar las existentes. La exportación incluye favoritos como una lista más. Las preferencias y las listas se guardan en el navegador, por origen. Exportá una copia antes de cambiar de dominio.
- **Video** o **Reproducir** abre el video sin la barra de controles de YouTube. **Portada** pausa y muestra la miniatura. Volvé a pulsar **Video** para seguir desde la misma posición. Si la imagen falla se usa la ilustración local. YouTube puede mostrar su marca, avisos o enlaces propios.
- **×** en el panel del tema oculta el título, el artista y la onda sin detener la reproducción. **ⓘ** los vuelve a mostrar. El estado, los tiempos y la barra de posición siguen visibles.
- **Volumen** abre un control vertical sobre el botón. Bajalo a cero para silenciar. Se cierra con Escape, al pulsar de nuevo o al interactuar fuera.
- **Personalizar** ajusta acento, ancho, altura de fila, altura del menú de playlists y onda decorativa por tema. El menú muestra hasta 4 filas por defecto, ajustables de 2 a 10 según el espacio disponible. En navegadores sin `base-select`, el sistema controla el menú nativo. La onda y las ilustraciones son decorativas. La barra de posición sí refleja el tiempo del iframe.
- La barra espaciadora alterna reproducción y pausa fuera de los controles. Detener destruye el iframe.

`library.json` se lee al inicio si todavía no hay una biblioteca guardada. Podés distribuirlo vacío con `[]`. Las siete listas de ejemplo contienen títulos e IDs del catálogo de WebDeck. Si solo está guardada la lista de ejemplo original intacta, se agregan las otras seis una vez. En bibliotecas personalizadas, usá **Biblioteca JSON → Sumar listas de ejemplo** para agregar las que falten por nombre. No se incluye audio.

```json
[
  {"name":"Videos","tracks":[{"id":"abcdefghijk","title":"Artista - Tema"}]},
  {"name":"Lista pública","listId":"PL_REEMPLAZAR"}
]
```

## Integración

La [IFrame Player API](https://developers.google.com/youtube/iframe_api_reference) se carga bajo demanda. No se usa YouTube Data API. Los nombres desconocidos muestran el ID hasta que YouTube entrega el título durante la reproducción. El navegador puede exigir otro clic. La disponibilidad depende del propietario, la región, los permisos de inserción y el envío del Referer. El reproductor oficial transmite video y sonido juntos.

## Personalización y mantenimiento

- `assets/css/themes.css` define Carbon, Arctic y Pulse mediante variables. Las preferencias guardadas tienen prioridad sobre esos valores.
- `assets/css/controls.css` adapta los controles Toolskin y el selector CSS de v3 con respaldo nativo. `deck.css` contiene la distribución y las consultas de contenedor.
- `assets/css/toolskin.css` agrupa los módulos locales de primitivas, superficies, gradientes, botones y campos. Para actualizarlo desde el repo completo ejecutá `node sync-toolskin.mjs`. Este paso es opcional. No se necesita el inicializador global de Toolskin.
- `assets/images/` contiene las ilustraciones. Los íconos SVG están en `assets/js/icons.js`. La personalización, la lectura de fuentes y el reproductor se separan en módulos ES.
- Ejecutá `node sources.test.mjs` con Node 22.12+ para probar la lectura de enlaces y JSON.
