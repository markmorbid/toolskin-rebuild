# L015 · Revisión visual de Waveline

Candidata del 27/12/2026. Requiere aprobación visual de Mark. Se conserva la distribución generada de Toolskin. El HTML carga el panel, la hoja de controles importa las extensiones en la capa ts.surface y el proveedor de scrollbar sigue importado desde Toolskin. No ejecutar sync-toolskin.mjs para esta candidata, pues recompone una distribución anterior.

| Grupo | Decisión | Verificación o motivo |
|---|---|---|
| Panel flotante, fondo, borde, sombra y recorte | IMPLEMENTADO | main usa ts-ui-panel y su propia sombra. El grid ancho conserva su composición. El cuerpo de las tarjetas recibe padding y el marco de panel queda al ras. |
| Acento interno del panel | NO APLICA | El alias privado carece de lectores. El acento ya se hereda. |
| Reducciones de radio y padding | YA EXISTE | El proveedor de tokens declara dos pasos independientes de 2 px. |
| Límite de 25 px y fallback de radio | ADAPTADO | min con límite configurable y fallback de var anidado válido. Se mantiene separado del radio proporcional del botón. |
| Registro, niveles 1–3 y alias de panel | IMPLEMENTADO | Dos longitudes tipadas, profundidad 0/1/2, suelo 0 y combinaciones mixtas. La profundidad se limita en nivel 3. Se recalcula en cada contenedor. |
| Reducción indiscriminada, raíz ya reducida y ramas duplicadas | NO APLICA | Rompen la primera capa y el aislamiento. Un alias de panel inicializado en la raíz dio 6,9 px en dos paneles configurados a 15 y 9. |
| Scroll global y local, thumb normal, hover y activo, pista, borde, radio, puntero y recorte | ADAPTADO | 10 y 6 px. Proveedor ts-scrollbar con degradados de −73° y −23°. En ausencia de bright-3, border-0, dark-1 y border-1 se usan bright, border-hover o border, dark y borde de superficie. El espesor gobierna el offset. |
| Ejemplo comentado de 6 px global, líneas repetidas y prioridades de inspector | NO APLICA | Contradicen la separación local, la declaración final o la personalización por ámbito. |
| Lista, select y picker | ADAPTADO | Pulgar plano, pista transparente y gutter automático. Solo Gecko real recibe ancho estándar y colores sólidos. Se mantiene ts-moz-env y la detección de capacidad. |
| Checkbox | ADAPTADO | 25 px a escala base de 40 px mediante el ratio de tipografía de ts-form-controls. Se conservan los tamaños explícitos y el control nativo. |
| Radios de pestañas, barra de carga e índice | PENDIENTE EN CORE | Sin consumidor en Waveline. Se conservan como patrones de Core. |
| Parámetros del resizer | ADAPTADO EN L016 | Ver [complemento de L016](TOOLSKIN-L016.md). Se aprovechan los controles existentes de la ventana flotante. |
| Teclas cuadradas y alineación | YA EXISTE | Flex y aspect-ratio conservan Play centrado y la fila en anchos estrechos. |
| Radio clásico, bordes y color | IMPLEMENTADO | Ratio .15 × escala, hover .18 y bordes .5/.75 en ts.surface. Color atenuado en reposo, primario al pasar y contraste al enfocar. |
| Cabecera y selector de tema | IMPLEMENTADO | Fondo transparente en reposo y hover, borde inicial único y radio cero. El wrapper recibe el borde de reposo. Se conserva la excepción de la barra flotante. |
| Intercambio de estados, bloqueo disabled | YA EXISTE | A igual especificidad la regla activa viene después de hover. Se quitó un color directo de aria-pressed que anulaba el intercambio. |
| Contraste activo y SVG | ADAPTADO | Umbral .6 sobre el fondo efectivo, con alfa del glifo 1. El registro de iconos ya diferencia trazo de relleno. Los iconos heredan color. Se conservan Minimal y el favorito ghost de L014. |
| Altura de opción y checked | IMPLEMENTADO | Ratio .8 sobre el input local, altura y mínimo iguales. El fondo oscuro deriva del acento y permanece al pasar el cursor. Fallback nativo cuando el navegador no admite base-select. |
| Peso, marca, padding de consola, flex de información, distribución y gap de transporte | YA EXISTE | Se mantienen los tokens de peso y checkmark, el espacio 1 y la estructura responsive. |
| Espacios internos y degradado clásico | ADAPTADO | Gap de consola de 6 unidades (24 px base), padding de transporte y gap de información según pad. Gradiente de 128°, 2% y 8% en cinco paradas. En el grid ancho la consola usa display contents y pinta main. |

## Reproducción

Desde la raíz, con Playwright y los motores instalados, ejecutar `python -B player/surfaces.test.py capturas`. Cubre 3 temas × 4 presets × 3 anchos. Compara estados de Aleatorio con hover y pulsación simultáneos, foco, disabled, Play relleno, cambio del fondo activo a blanco, picker y paneles independientes. El contraste en canvas mide el color del SVG contra el fondo de control sobre bg-1. No incluye la opacidad del grupo disabled ni garantiza cualquier acento personalizado. No reproduce audio y bloquea red externa, por lo que se ve la ilustración local.

Repetir scrollbar.test.py, settings.test.py y modal-dismiss.test.py en Chromium, Firefox y WebKit. Usar también ui.test.py, window.test.py, contract.test.py, select-brand.test.py, modal.test.py, drawer-design.test.py, anti-default.test.py, density.test.cjs con --check y favorites.test.cjs. Las pruebas antiguas de radio circular, hover de acento en Clásico, 12 px globales y opción de alto completo se sustituyeron por los valores de esta revisión.
