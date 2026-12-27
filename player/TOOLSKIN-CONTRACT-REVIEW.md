# Waveline / revisión del contrato de Toolskin (candidata local)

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