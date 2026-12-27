# L016 · Waveline en revisión

Las doce anotaciones del propietario cubren tres temas en 320, 390 y 1440 px y sus paneles de control. Los originales y su índice se conservan en Core privado. Los círculos indican zonas a revisar. Las medidas siguientes son decisiones de esta candidata, pendientes de revisión visual.

| Zona | Criterio | Verificación |
|---|---|---|
| Cabecera, información y panel | Alinear marca y contenido con el mismo margen. Aumentar el control de detalle y mantener la portada de Pulse atenuada hasta el borde superior. | surfaces.test.py, select-brand.test.py |
| Transporte | Centrar Classic con ancho limitado por la altura del botón. En columna eliminar su segundo margen, unificar altura en Studio y separar las celdas de Compact. Conservar Minimal al ras y las proporciones de escritorio marcadas en Pulse. | ui.test.py, surfaces.test.py |
| Ajustes | Mantener el flujo intrínseco de L013 y el área táctil de 44 px. Igualar el espacio vertical de las filas apiladas y comprobar contraste mínimo 4,5:1 del encabezado abierto con los tres acentos originales. | contract.test.py, settings.test.py, density.test.cjs con --check |
| Cola | Reservar el margen de flecha de Toolskin, agrupar acciones, dejar visible el fondo lateral y mantener al menos 300 px de panel a 320 px. Preservar el corazón sin relleno de fondo de L014. Priorizar diez imágenes cuando se monta la cola. | drawer-design.test.py, favorites.test.cjs, density.test.cjs |

## Reproducción

En la ruta normal Mini cambia la presentación del mismo iframe visible. Al cerrar se guarda la posición y se pausa. Stop vuelve al inicio. La altura útil excluye bordes, cabecera y tirador. El margen vertical cede primero en horizontal. Si el espacio físico sigue siendo insuficiente se informa al usuario.

Desde la raíz ejecutar con Playwright instalado y los navegadores de prueba disponibles.

- `python -B player/playback-modes.test.py` distingue la simulación silenciosa del doble de SDK en la ruta normal. Incluye WebKit a 640 × 320, interacción, reintento y retorno a la pestaña.
- `python -B player/media.test.py` requiere ffmpeg. Genera barras en movimiento y un tono fijo local. Chromium decodifica WebM dentro del iframe con un adaptador de prueba. Comprueba continuidad, cierre y recarga.
- `python -B player/resume.test.py` y `python -B player/loading.test.py` verifican sesión y carga. Para validar el servicio externo hace falta una prueba separada con el SDK real y material autorizado.
- `python -B player/surfaces.test.py capturas` genera las 36 vistas de la ruta normal con red externa deshabilitada. Las portadas locales repetidas de las capturas son material de prueba.
