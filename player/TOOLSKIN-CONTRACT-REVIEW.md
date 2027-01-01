# Waveline / revisión del contrato de Toolskin (historial)

**Estado del 27/12/2026.** Mark aprobó L013 y L014 para el Showcase. El checkpoint 6c79d01 separa el laboratorio silencioso de YouTube visible. El bloqueo histórico descrito abajo corresponde al código anterior. [L015](TOOLSKIN-L015.md) queda en revisión visual, sin autorización de producción. La cronología conserva las decisiones de cada corte.

Base publicada: 8f14299. Candidato rechazado preservado: 9e5bbfe y su enlace documental f8d6cc9.

Referencia del propietario: `toolskin-core/docs/Learning material/owner-feedback-2026-12-26/toolskin-tokenized-template-record-keep.html`, SHA-256 f9d8ccc8f92aa37957c0730aea256074d2927040abcdc4a277a6ca8b754c39b2. No es una distribución final de Core. En el candidato se adapta solamente la capa reusable del HTML: registro de this-bg, config, sistema, derivaciones en límites de superficie, fórmulas proporcionales y componentes nativos. Se reemplaza el CSS cargado antiguo en esta rama; no se carga otro motor. Ningún CSS del Core o repositorios donantes fue modificado.

## Mapa de color y estados verificable

| Componente | Propiedad base | Mapping activo / hover | Proveedor |
|---|---|---|---|
| Botón | background, color, border → ts-btn-bg/color/border | mismas variables se intercambian con *-hover y *-active; variantes parametrizan *-rest, no inventan colores | toolskin.css ts.components, derivados ts.surface |
| Input y select | background/color/border → ts-input-bg/color/border | hover/foco intercambian tokens; wrapper modifica parámetros y no el color como propiedad | toolskin.css ts.components |
| Picker | ts-select-dropdown-bg-dim, ts-option-bg/color | this-bg = accent en seleccionado y sus derivados oscuros; X/check SVG de la fuente, negrita y orden según criterio del dueño | toolskin.css ts.system, ts.surface, ts.components |
| Details/summary | ts-accordion-header-bg/color, border this-bg | open reancla this-bg a acento y consume header-bg-active / color-active; panel conserva anclaje neutro | toolskin.css ts.components |
| Geometría | ts-btn-h, ts-btn-fs, ts-input-h, ts-input-fs, padding proporcional | fórmulas originales reevaluadas en header, instancia y scope | toolskin.css ts.system |

Los selectores del reproductor conservan geometría, disposición y funciones; no introducen color-mix. En revisión negativa 9e5bbfe: 17 color-mix en controls/deck/themes. En candidata: 0. La prueba permanente comprueba el color efectivo del encabezado abierto contra el token de acento, on-accent, selector X/check, Font Awesome, dos scopes y escala independiente. Checks visuales no sustituyen aprobación del dueño ni certifican contraste para cualquier color de acento.

Fuente Font Awesome 6.4.0 indicada en el HTML de Mark; font solid 900 guardada localmente con licencia. Usa markup estático compatible con ToolskinIcons, no carga un segundo JS de iconos. La fuente es para el acordeón; los SVG del transporte siguen intactos.

## Alcance y límites

No cambios JS de reproducción, APIs, playlists ni almacenamiento. Las pruebas de UI bloquean red externa y usan iframe silencioso. No se certifica reproducción real ni el funcionamiento de autoplay en segundo plano. No se acredita aprendizaje independiente de un agente sin historial; sí comprobación reproducible de casos del contrato. La publicación y aceptación estética quedan pendientes de Mark.

## L006: estructura modal (26/12)
Se recupera la anatomia y los nombres de slots del asset original assets/css/components/ts-modal.css de Toolskin Rebuild (SHA-256 dc0dda3676423d860544b82707038238d0a39a9b5d18661d42a8155eae2523fb). El modulo candidato es assets/css/ts-modal.css, cargado por la unica entrada del motor; no introduce color-mix, ni overlay alternativo, ni estilos de shell por ID. Se adapta a dialog nativo y a los tokens relativos ya cargados. La variante drawer conserva su movimiento y su posicion independiente. El JS reusable assets/js/modal.js prefiere closedby="any", admite closedby="closerequest" como exclusion, y usa fallback solo si el navegador carece de la propiedad nativa (presiona y suelta fuera; no cierra tras arrastrar desde dentro). El formulario es el body y su submit en footer usa el atributo form. La grilla se determina por ts-modal-content-display/ts-modal-content-columns; el header configura acciones compactables con etiquetas accesibles y consulta su propio ancho.
Pruebas: modal.test.py (36 casos, 3 temas x 3 tamanos x 4 modales); modal-dismiss.test.py (Chromium/Firefox nativos, WebKit fallback, arrastre, click exterior, exclusiones, Escape). Importacion, restauracion, UI y ventanas ejecutadas con simulacion silenciosa. No se publica sin revision del dueno.
## L007: controles nativos, anti-default y anti-slop
Contrato central TOOLSKIN-LEARNING-CONTRACT.md, L007, enlazado desde AGENTS. Se recuperan los patrones originales de Showcase (checkbox/radio, ratio 1.7, mark inset 22%, polygon) y Rebuild UI-kit (grupos, filas, columnas y aliases). ts-form-controls.css se importa en la misma capa de componentes; no introduce un motor, colores ni color-mix alternativos. Checkbox/radio funcionan por tipo nativo, sin clase y con posibilidad de override por scope, estados y presets. File input consume tokens; la variante ts-file localiza etiqueta y nombre, preservando input real. El footer modal usa flex responsivo, y el cierre ajusta su alto al header. Gate: anti-default.test.py debe pasar 9 combinaciones; diagnostico negativo de checkbox 13px, file-button Arial y footer desalineado. El contrato exige capturas, pruebas de estado y ausencia de regresiones, sin confundirlas con aprobacion visual de Mark.
## L008: disciplina de composicion y una linea en controles acotados
El negativo de la captura 320x480 se reproduce en 9 casos: 36 fallos (title wrap, label de select sin slot, nav con fondo, stripe seleccionado). Se mantiene el input/select nativo: prepareSelect monta selectedcontent solo en base-select, deja el fallback original y conserva opciones y valores. La etiqueta de cada pista/autor y las acciones se truncan por su propio slot. CSS decide el ancho del drawer a partir de --ts-modal-visible-w (dimensiones aportadas por JS); se elimina el ancho inline duplicado 480/.12. Se conservan footer visible y acciones flex, sin nuevo color ni motor. drawer-design.test.py pasa 9/9; la vista estrecha recupera 23px de ancho y los titulos no rompen la fila. Pendiente aprobacion visual.
## L010-L011: scrollbars y contenido modal
Se adapta el API original de Toolskin v4 (fuente y SHA inventariados en contrato central, L010). Un modulo CSS compartido ts-scrollbar.css y deteccion por capacidad en toolskin-env.js. El fallback estandar se limita a html.ts-moz-env, solo Gecko. Chromium/WebKit conservan auto y consumen el pseudo-elemento con defaults relativos al this-bg efectivo y overrides ts-sb-* sin recalcular globalmente. 12px global; 6px sidebar/modal; 17px fixture de scope. Firefox usa solid colors y keywords y el headless suprime el ancho visible aun bajo inline important, por lo que no se afirma una prueba visual del ancho Gecko. El shell modal tiene padding cero y overflow auto; contenido usa secciones inset opt-in, labels/accordion de apariencia tienen layout al ras. Regresiones: scrollbar.test.py, modal.test.py, anti-default.test.py y loading.test.py. Sin publicar.
## L012: chrome y ajustes globales por categoria
Los botones del header del player, modal y video flotante comparten una variante de componente con fondo idle transparente, separador de un solo lado y foco de teclado visible sin relleno idle. Los estados hover/activo siguen usando mappings ts-btn existentes. El modal Personalizar usa details/summary nativos con name compartido, secciones a ras, sin paneles redundantes ni chequeo visual por IDs aislados. Ajustes comunes (escala de control, tipo, espaciado, radio, ancho, alto de fila, menu, preset y onda) se guardan una vez en styles.global y se aplican a todos los temas; el acento sigue siendo por tema. Los valores previos del tema activo se migran una sola vez y el resto de las preferencias originales se conserva. Ambos resets son independientes. Las escalas consumen ts-btn-base, ts-font-scale, ts-sp-density y ts-radius-scale; ts-ui-scale ajusta el base responsive sin pisar las proporciones. Ver settings.test.py.

Aprobacion visual de Mark: 26/12/2026 22:53 ART, autorizada la integracion de este candidato y sus pruebas. No implica aprobar Core general ni los hallazgos de contraste previamente pendientes. Las reglas portables y reutilizables se publican en docs/TOOLSKIN-LEARNING-RULES.md.

## Revisión L013 y L014

La [producción](https://toolskin-rebuild.vercel.app/player/) ya incorpora PR #3 (ec4ea707, L012). El [candidato d13dc0e](https://toolskin-rebuild-iq6quqw2n-riberomarcos2-3200s-projects.vercel.app/player/) requiere acceso a Vercel. [Diferencias](https://github.com/markmorbid/toolskin-rebuild/compare/ec4ea707...gerald/waveline-density-20261227). No reaplicar el layout anterior que devolvía el video de Pulse al flujo. La ventana flotante y el estado de reproducción son independientes.

- [L013](TOOLSKIN-L013-DENSITY.md), e94affb. Reproducido el range de 20 px. Candidato con área de 52.625 px en móvil y 48.9375 px en escritorio a escala 110%, picker opaco, scroll y pie visible. Pasaron 18 combinaciones.
- [L014](TOOLSKIN-L014-FAVORITES.md), d13dc0e. Reproducidos seis corazones del mismo color que su fondo. Pasaron 12 combinaciones con filtro y filas visibles, persistencia y botón primario intacto.

Para repetir desde la raíz con Playwright de Node, definir CHROME_PATH y BRAVE_PATH si los ejecutables están fuera de las rutas Windows predeterminadas. Usar un directorio temporal nuevo para el control. Sólo los scripts de prueba se copian al control.

```sh
out=$(mktemp -d)
git archive ec4ea707 player | tar -x -C "$out"
cp player/density.test.cjs player/favorites.test.cjs "$out/player/"
node "$out/player/density.test.cjs" "$out/before"
node "$out/player/favorites.test.cjs" "$out/before" --baseline
node player/density.test.cjs "$out/density" --check
node player/favorites.test.cjs "$out/favorites"
node --test player/sources.test.mjs
python -B player/settings.test.py "$out/settings"
```

Las comprobaciones usan datos de prueba e iframe silencioso. No acreditan audio real, reproducción en segundo plano ni aprobación visual. Mark aprobó L013 y L014 el 27/12/2026.

### Regresión L010 en Firefox

En ec4ea707 y d13dc0e, Firefox de Playwright reconoce el selector ::-webkit-scrollbar sin pintar sus partes. El veto por selector desactivaba ts-moz-env y perdía los colores locales de los tres temas. La corrección posterior al preview usa la capacidad -moz-appearance por sí sola. Repetir `python -B player/scrollbar.test.py` en ambos árboles y en la corrección para verificar el fallback, los colores locales y los canales de 6 y 12 px de Chromium y WebKit.

### Revisión integrada sobre 893c8dd · bloqueo histórico

La prueba de la variante mini descartada dio una columna de 200 px y controles de 140 px en Arctic a 390 px de viewport. La barra original tenía 348 px. El montaje del iframe activaba la división por presencia del nodo. El candidato conserva el ancho y la identidad del iframe al alternar la presentación. Repetir `python -B player/ui.test.py <directorio>` y `python -B player/window.test.py`. Comparar las capturas de cada preset en pausa y reproducción, con Video apagado. Comprobar el centro de Play, la fila única y el ancho antes y después de iniciar. No reincorporar el árbol de la variante mini.

**Bloqueo histórico anterior a 6c79d01.** Con Video apagado, el candidato permite iniciar reproducción con el iframe oculto. Las [políticas de YouTube](https://developers.google.com/youtube/terms/developer-policies) excluyen un reproductor que reproduce estando oculto. La [referencia IFrame](https://developers.google.com/youtube/iframe_api_reference#Requirements) exige al menos 200 × 200 px visibles. Para una versión publicable, reservar la portada sola para reposo o pausa y mantener visible el reproductor durante playback de YouTube. Volver a validar con el proveedor y el propietario antes de integrar. El doble silencioso sólo acredita comportamiento local de UI.

## L030 · Cómo comprobar preferencias y presentación

La biblioteca mantiene su clave waveline.v1. Dentro de ella, styles.version pasa a 2. Cada tema admite panelColor, surfaceColor, inkColor y mutedColor. El resto de los ajustes del editor se comparte, incluidos portada, contraste y miniaturas. El acento sin personalizar sigue el color nativo del tema. La ventana de video tiene su propio estado.

Al actualizar se prefiere cada valor global válido, luego el valor válido del tema seleccionado y por último el valor inicial. En el perfil antiguo de Pulse se conserva la portada implícita. Si había ajustes compartidos bajo los temas, se respaldan antes de guardar. Para recuperar una variante anterior, consultar en el almacenamiento local del mismo origen waveline.preferences.v1, buscar carbon, arctic o pulse y aplicar sus valores desde Personalizar. Esta copia no se importa al alternar temas. Si el respaldo falla, se avisa que los cambios son temporales. Liberar espacio y recargar vuelve a intentar la migración.

Los JSON nuevos declaran versión 2 y ámbito. Al importar un tema de versión 1 se toma únicamente su paleta. Al importar ajustes globales de versión 1 se mantienen los tres campos ausentes. Probar con archivos separados, una clave temporal ficticia, cambios de tema y recarga.

Ejecutar desde la raíz con Playwright y las dependencias del proyecto.

```sh
python -B player/preferences.test.py /tmp/preferences
python -B player/personalize.test.py /tmp/personalize
python -B player/audit.test.py /tmp/audit
```

El recorrido usa un doble de reproducción. Revisar la fila activa en las tres paletas, los seis separadores en Compactos, la vuelta desde el anclaje y el ajuste de Acabado en 360. Para quitar la lista compacta abrir Playlists y elegir Desfijar. Comprobar los dos estados del punto de Video sin cambiar el transporte. Comparar una miniatura HQ 4:3 con bandas con una imagen de proporción nativa. El recorte se limita a la portada de fondo.

## L031 · Biblioteca inicial y fuentes

La ruta normal sin listas ni favoritos muestra la biblioteca en lugar del transporte. El perfil guardado tiene prioridad. Los recorridos que necesitan catálogo lo solicitan con `?examples=1`. El laboratorio sigue en `?lab=1`. El editor de enlaces conserva el alta manual, la importación remota y el borrador. El selector y la entrega de archivos usan la misma validación previa. Solo se acepta un JSON de listas por vez, hasta 8 MiB. Los lotes de audio son independientes y se incorporan completos o se cancelan.

El navegador decodifica MP3, WAV, OGG, FLAC o M4A según sus códecs. El archivo se conserva solo en memoria. Se persisten nombre, tamaño, fecha de modificación y metadatos de reproducción. Al recargar hay que elegir el mismo archivo y volver a pulsar reproducir. La coincidencia de estos tres campos no comprueba identidad binaria. El JSON de YouTube excluye archivos locales. No se incluyen permisos persistentes, transcodificación ni subida de audio.

Fuentes variables normales de `expert-designer/toolskin-logos`, directorios Space_Grotesk y JetBrains_Mono. Se conservan las licencias OFL y los glifos originales. Conversión reproducible con FontTools 4.61.1 y Brotli 1.2.0 desde los TTF VariableFont_wght, usando TTFont con recalcTimestamp=False, flavor woff2 y save. Space Grotesk 2.000 se precarga y JetBrains Mono 2.211 se descarga al usarla. Se mantiene FA6. La ruta autónoma prescinde del cargador completo de Designer y no requiere Ionicons.

- `python -B player/fonts.test.py /tmp/fonts` admite como último argumento la URL de la candidata. Comprueba bytes, MIME, modo CORS, FontFaceSet y glifos con CDP en frío.
- `python -B player/welcome.test.py /tmp/welcome` usa WAV silenciosos generados, entrada por teclado, selección, arrastre, errores, cancelación, transporte, recarga, revinculación, JSON y alta manual.
- Referencias de implementación [File API](https://developer.mozilla.org/en-US/docs/Web/API/File_API/Using_files_from_web_applications) y [FontFaceSet](https://developer.mozilla.org/en-US/docs/Web/API/FontFaceSet).
