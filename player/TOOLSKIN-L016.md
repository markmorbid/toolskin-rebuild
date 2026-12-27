# L016 · Waveline en revisión

Las doce anotaciones del propietario cubren tres temas en 320, 390 y 1440 px y sus paneles de control. Los originales y su índice se conservan en Core privado. Los círculos indican zonas a revisar. Las medidas siguientes son decisiones de esta candidata, pendientes de revisión visual.

| Zona | Criterio | Verificación |
|---|---|---|
| Cabecera, información y panel | Alinear marca y contenido con el mismo margen. Aumentar el control de detalle y mantener la portada de Pulse atenuada hasta el borde superior. | surfaces.test.py, select-brand.test.py |
| Transporte | Centrar Classic con ancho limitado por la altura del botón. En columna eliminar su segundo margen, unificar altura en Studio y separar las celdas de Compact. Conservar Minimal al ras y las proporciones de escritorio marcadas en Pulse. | ui.test.py, surfaces.test.py |
| Ajustes | Mantener el flujo intrínseco de L013 y el área táctil de 44 px. Igualar el espacio vertical de las filas apiladas y comprobar contraste mínimo 4,5:1 del encabezado abierto con los tres acentos originales. | contract.test.py, settings.test.py, density.test.cjs con --check |
| Cola | Reservar el margen de flecha de Toolskin, agrupar acciones, dejar visible el fondo lateral y mantener al menos 300 px de panel a 320 px. Preservar el corazón sin relleno de fondo de L014. Priorizar diez imágenes cuando se monta la cola. | drawer-design.test.py, favorites.test.cjs, density.test.cjs |

## Reproducción

La candidata retoma el comportamiento de producción ec4ea70. Video y la X de Pulse cambian la presentación del mismo iframe. Ni las dimensiones ni el desplazamiento ni la visibilidad de la pestaña envían órdenes de pausa o destrucción. El objetivo de 200 px solo afecta a la geometría visible. La pérdida de visibilidad guarda la posición. Stop vuelve al inicio. Esto reemplaza el ensayo Mini de da85478. La continuidad externa y los requisitos del proveedor se evalúan por separado antes de publicar.

Desde la raíz ejecutar con Playwright instalado y los navegadores de prueba disponibles.

- `python -B player/playback-modes.test.py` distingue la simulación silenciosa del doble de SDK en la ruta normal. Incluye WebKit a 640 × 320, interacción, reintento y retorno a la pestaña.
- `python -B player/media.test.py` requiere ffmpeg. Genera barras en movimiento y un tono fijo local. Chromium decodifica WebM dentro del iframe con un adaptador de prueba. Comprueba continuidad bajo la portada, pausa manual y recarga.
- `python -B player/resume.test.py` y `python -B player/loading.test.py` verifican sesión y carga. Para validar el servicio externo hace falta una prueba separada con el SDK real y material autorizado.
- `python -B player/surfaces.test.py capturas` genera las 36 vistas de la ruta normal con red externa deshabilitada. Las portadas locales repetidas de las capturas son material de prueba.

## Complemento de la revisión L015

Se mantiene la distribución generada. El marco de panel no agrega padding. Su hijo directo `.ts-panel__body` consume la reducción de profundidad una sola vez. Cuando la consola usa `display: contents`, los márgenes de sus dos celdas trasladan esa misma medida al grid. Las superficies interiores `.ts-plain` usan el radio local con límite de 25 px. La ventana flotante conserva el radio cero del video.

La altura y el área de interacción de los dos controles de tamaño siguen independientes del icono. El botón y el tirador táctil existentes consumen tamaño, radio, color, acento y opacidades de Toolskin. En navegadores con consultas de estilo de contenedor, `--ts-resize-enabled: 0` en el panel oculta ambos y desactiva el resize nativo. Sin soporte se conserva la operación anterior. No se agrega otro controlador de eventos.

El acordeón abierto deriva el contraste del fondo activo configurado. Se conserva el umbral local .6 para el acordeón, el estado activo de botón y la opción elegida. La cabecera y los favoritos mantienen sus excepciones transparentes. Classic usa el tono primario atenuado del CSS de inspector para los controles secundarios en reposo. Play conserva el tono primario. En columna, el margen del panel determina la separación entre información y controles.

Las pruebas de superficies cambian las reducciones en dos ámbitos, el radio máximo, el padding, los dos porcentajes de gradiente y el color activo. Las de ventana comprueban el ratio .15 y los controles de tamaño. Las de contrato cambian el fondo del acordeón sin tocar el acento. Las de selector esperan el fin de la rotación. Las de scrollbar miden 10/6 px y el reemplazo local en los motores que exponen esas medidas.

## Escala y espaciado

La cabecera y el selector comparten la escala del control. En paneles de hasta 340 px se reserva espacio para el nombre de la lista quitando su icono redundante, se mantiene el botón de playlists y el título admite tres líneas. El ancho del panel determina el tamaño del título dentro de los límites tipográficos de Toolskin. Studio toma el redondeo configurado. En móvil se mantiene la separación antes de Minimal y la unión con el pie.

`surfaces.test.py` comprueba los límites de escala en los tres temas a 320 px. Para el título de referencia compara la altura limitada y la altura natural. El desborde de tinta de una fuente puede aumentar scrollHeight sin que se pierda una línea.
