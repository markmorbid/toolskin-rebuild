# Toolskin — contrato operativo de construcción y revisión (L001–L016)

Versión: 2026-12-27. Reglas del propietario; no equivalen a aprobación de una nueva distribución Core. Este documento es la síntesis portable. La evidencia original, el registro completo y las decisiones viven en el contrato privado de Core. Aplicar solo las reglas pertinentes; nunca reintroducir una decisión rechazada por usar una versión antigua.

1. **Una arquitectura (L001):** Primitive → System → Component → instancia. Un solo motor de this-bg, gradientes, acento y proporciones. Reanclar `--ts-this-bg` donde se pinta una superficie y recalcular sus derivados allí. No declarar tokens de derivación masivamente en `:root *`. No inventar colores ni mezclas en consumidores. Consumir mappings de componente y sus swaps existentes; si falta un token, rastrear el proveedor antes de adaptar.
2. **Disclosure (L002):** detalles nativos, summary neutro cerrado, acento pleno + on-accent abierto, icono izquierdo en compartimento, chevron a la derecha. Reutilizar registro/iconos existentes. Comprobar contraste real en ambos temas; no declarar un criterio global de contraste aprobado.
3. **Select (L003/L005):** base-select cuando disponible, fallback nativo. Picker con radio independiente del select/wrapper; fuente y peso controlables, regular en reposo y bold en selección, checkmark al final con order 2, margin-inline-start:auto y sin espacio extra. Estados intercambian tokens con una regla base. Brand semántico con container query en su propio espacio asignado; texto se oculta antes que el icono desborde.
4. **Aprendizaje (L004):** conservar originales de Mark byte por byte con SHA-256; comparar con CSS y DOM efectivamente cargados, separar experimentos de la intención, no sustituir por gusto del agente. Registrar regla, caso negativo, prueba, commit, alcance y aprobación. El feedback del propietario manda; aprendizaje externo es suplementario.
5. **Modal (L006/L011):** harness común header/body/footer hermanos. Body sin padding impuesto y overflow:auto; secciones internas pueden aportar padding, columnas y grids de tokens. Header/footer visibles. Backdrop cierra por defecto, opt-out explícito; no cerrar tras arrastrar desde dentro. Mismo alto/alineación para acciones, sin filas colapsadas. Scrollbar modal 6px.
6. **Anti-default (L007):** checkbox/radio e input file nativos, escalables por tokens y estilizados sin exigir clases; grupos y labels semánticos, teclado/foco/disabled, no controles falsos. Padding-x = alto efectivo × ratio .38–.45; padding-y = pad-x × .25–.30; fuente = alto × ratio configurable. Preservar geometría específica de icon-only.
7. **Una línea (L008):** controles de alto fijo nunca parten el texto en dos. Slot flexible min-inline-size:0, nowrap, overflow:hidden, ellipsis; conservar nombre completo y accesible. Si se necesita wrapping, el contenedor debe tener alto flexible real. Título/autor separados; verificar 320/390/desktop.
8. **Disciplina (L009):** eliminar overrides y hardcodes nuevos, no reescribir Core por arreglar un consumidor. Conservar estilos Core y harnesses; reparar derivaciones dinámicas y scoping en el proveedor correcto. Evitar !important, nuevos aliases redundantes, dependencias/frameworks o un segundo motor.
9. **Scrollbar (L010):** WebKit/Chromium usan pseudo-elementos nativos y ts-sb-size/thumb/track/border-w/rad y estados personalizables (10px global en L015 (antes 12px), 6px panel/modal/sidebar/select). Solo html.ts-moz-env recibe scrollbar-width/color estándar (detectar capacidad Gecko, no substring Mozilla). Scope individual, thumb derivado de this-bg efectivo. Firefox admite keyword/colores sólidos.
10. **Chrome y preferencias (L012):** botones de headers transparentes idle, foco visible sin relleno idle; separador de un solo lado, sin líneas superpuestas; hover/active mediante estados ya definidos. Ajustes por categorías con details/summary y name exclusivo; uno abierto. Guardar escala de controles, tipografía, espacio, radio, dimensiones, presets y comportamiento global en un solo scope; preferencias propias del tema separadas (p. ej. acento), resets independientes, migrar datos históricos sin descartarlos.

11. **Área interactiva y superficies (L013, Waveline aprobado).** Una pista fina puede tener una zona táctil amplia. Dar espacio al range desde el padding proporcional del input. Usar columna flex y filas intrínsecas sin comprimir los campos. A ancho reducido, apilar etiqueta y slider. Limitar al viewport sólo el diálogo, con scroll interno y pie visible. Derivar el borde de this-bg y el fondo del picker de bg-0 opaco. Un range fijo de 20 px y una portada visible a través del picker reproducen el fallo. Probar con `density.test.cjs <destino> --check` a escala 110%, también con teclado y toque.
12. **Favoritos (L014, Waveline aprobado).** Verificar en la lista Favoritos el filtro y las filas generadas. Si fondo e icono reciben el mismo acento al pulsar, desaparece el corazón aunque aria-pressed sea correcto. Limitar el cambio a ghost con data-icon=heart. Usar fondo transparente y borde cero mediante los tokens de estado, acento en el icono marcado, SVG heredado y relleno currentColor sólo al marcar. Probar persistencia y acción primaria intacta con `favorites.test.cjs <destino>`. Ver casos y commits en `player/TOOLSKIN-CONTRACT-REVIEW.md` de Rebuild. Mark aprobó L013 y L014 el 27/12/2026 para el Showcase experimental.

13. **Superficies y estados (L015, propuesta de Showcase, pendiente visual).** Calcular radio y padding en el contenedor con profundidad 0/1/2, pasos independientes y suelo de cero. Resolver el fallback de panel a card en el elemento, porque un alias en la raíz congela el valor y pierde el ámbito local. Para controles con relleno calcular el primer plano sobre el fondo intercambiado con umbral .6 y alfa opaca. Un icono sobre el hover clásico heredaba alfa .295 y perdía contraste. Al pulsar debe ganar el estado activo incluso con el cursor encima. Mantener las excepciones transparentes L014 y Minimal, respetar SVG de relleno y de trazo. Cabecera transparente en reposo y hover con un separador. En el picker, altura de opción = .8 del input local y selección oscura derivada del acento. Verificar con player/surfaces.test.py y scrollbar.test.py. Las mezclas indicadas por el dueño se definen en el proveedor de superficie o scrollbar. El consumidor sólo elige parámetros.

**Puerta de entrega:** comprobar raíz y SHA, archivos de verdad cargados y sus tokens computados por estado. Reproducir caso negativo, cambiar un parámetro en dos scopes independientes, probar claro/oscuro, estados, teclado/touch, contenido largo, 320/390/desktop, overflow y funcionamiento. Usar Impeccable cuando corresponda, review después; Council solo si hay una decisión arquitectónica nueva. No afirmar ahorro, paridad, aprendizaje autónomo o playback real sin evidencia. Una captura no basta. No publicar sin autorización explícita de esa revisión.

**Pruebas de referencia Waveline:** player/contract.test.py, select-brand.test.py, modal.test.py, modal-dismiss.test.py, anti-default.test.py, drawer-design.test.py, scrollbar.test.py y settings.test.py. Las pruebas de UI usan un iframe simulado silencioso. L012: 27 combinaciones navegador x tema x viewport (Chromium/Firefox/WebKit; Carbon/Arctic/Pulse; 320/390/1440), aprobación visual del propietario el 26/12/2026. El Core general y la evaluación independiente de aprendizaje mantienen sus propios gates.

### Regresiones de referencia · Showcase experimental aprobado el 27/12/2026

- Firefox (L010, Rebuild ccebc8f). El reconocimiento de un selector WebKit no demuestra que Gecko pinte sus partes. El veto anterior perdía el color local en tres temas. Verificar la detección por capacidad y los colores por ámbito con `player/scrollbar.test.py`.
- Video y controles (Rebuild 893c8dd). El diseño mini descartado reservaba 200 px al montar el iframe. A 390 px reducía la barra de 348 a 140 px. Verificar con `player/ui.test.py` que el estado visual no desplace el transporte, Play quede centrado, los controles sigan en una fila y alternar la vista conserve el iframe. El modo `/player/?lab=1` permite probar la portada con una simulación silenciosa. En la candidata, Video y la X de Pulse solo cambian la presentación. Los 200 px son un objetivo de diseño para la ventana visible. Verificar por separado los requisitos del servicio antes de publicar. Verificar ambas rutas con `player/playback-modes.test.py`. La simulación no acredita audio real ni continuidad en segundo plano.

### L016 · Candidata Waveline pendiente de revisión visual

Las anotaciones señalan problemas compartidos entre temas. Ajustar una vez el componente o su contenedor. Alinear la marca con el margen de contenido, reservar espacio para la flecha del select y evitar márgenes duplicados al apilar. Medir el contraste sobre el fondo pintado del encabezado abierto y probar que los controles de rango conservan su área táctil. Verificar las imágenes decodificadas antes de capturar la cola. Conservar las proporciones de los presets aprobados en cada ancho.

Separar el estado de vista, el transporte y la posición persistida. Medir el espacio útil después de barras y bordes. En WebKit a 640 × 320, un margen fijo dejó solo 194–196 px y disparó el cierre antes de Play. Verificar Video, cerrar, reanudar y Stop en la ruta normal. Registrar por separado simulación de SDK, decodificación multimedia local y reproducción remota. Ver player/TOOLSKIN-L016.md en Rebuild.

### L016 · Complemento de consumo de tokens

Verificar la propiedad pintada al cambiar el parámetro en dos ámbitos. El marco de un panel puede quedar al ras si el cuerpo aplica la reducción una sola vez. En grids sin caja para el cuerpo, comprobar las celdas. Distinguir el radio interior limitado del proporcional de botones. Derivar contraste de la pintura activa efectiva, incluso si se sustituye sin cambiar el acento. En controles de tamaño separar el glifo del objetivo táctil y usar el gesto existente. Conservar pestañas, precarga e índice como patrones pendientes donde falte consumidor.

### L017 · Separadores, marcos y geometría de Waveline

Un separador pertenece al contenedor. En la cabecera elegir un solo color para el borde de botones y labels. Recortar el relleno interactivo al padding para que tampoco cambie el fondo bajo la línea semitransparente. Los estados conservan su color, relleno y foco. La escala de tinta de Toolskin usa el texto primario al 6, 10, 16, 20 y 24 % para --ts-border-0 a --ts-border-4. Esta candidata usa el nivel 1 en divisores y el 2 en marcos exteriores. Las utilidades de currentColor se resuelven con el color local y --_ts-alpha-perc. Comprobar color y alfa efectivos.

En Minimal móvil medir la distancia real entre información, siete celdas iguales y pie. Debe ser cero aun si la información se contrae. Mantener la geometría del volumen independiente de los detalles y la onda. Verificar con `python -B player/geometry.test.py capturas` en Rebuild. El contorno de foco se conserva dentro del botón. La revisión visual del propietario sigue pendiente.

### L018 · Minimal plano y valores de rango

En Waveline comprobar el fondo efectivo de toda la cadena que se ve tras el transporte. Un botón transparente puede exponer el gradiente de la consola en móvil y el de su panel padre en escritorio. Minimal mantiene tinta plana, divisores y estados. Conservar la máscara de progreso y la legibilidad de la portada. Los demás presets consumen el gradiente relativo de la superficie. La candidata de Arctic reduce la parada oscura al 2 %. Probar mutaciones de ambas mezclas sobre la superficie que pinta.

En el personalizador usar la disposición apilada de ts-range. Dar aire a la fila, acercar el texto a la pista y anclar el valor con flecha sobre el extremo final incluso cuando el texto ocupa dos líneas. Usar un mismo relleno para valor y flecha. Conservar asociación nativa, teclado, arrastre y área táctil de al menos 44 px. El espaciado visual se ajusta sin recortar el área interactiva. Ejecutar surfaces.test.py, geometry.test.py y density.test.cjs con --check en Rebuild. Las proporciones nuevas y el alto automático del selector quedan para una fase posterior a la aprobación de la base.

El margen exterior móvil usa la base de espaciado sin multiplicarla por la densidad interna. Verificar en WebKit a 390 px que aumentar espaciado mantenga el ancho del panel y la escala de cabecera. Una variación de dos píxeles puede cruzar el umbral de 370 px.

### L019 · Proporciones del valor, separadores y restablecimiento

Elegir la referencia de tamaño según el componente. Para el valor apilado de Waveline, el padding horizontal es el tamaño tipográfico local multiplicado por --ts-range-value-pad-x-ratio (.65). El vertical parte del horizontal y usa --ts-range-value-pad-y-ratio (.6), equivalente a .39em. La flecha se alinea con el mismo padding horizontal. Conservar los ratios basados en altura para botones e inputs. Comprobar los valores calculados con escala tipográfica modificada y el área táctil del range.

En Minimal, asignar cada línea a una única superficie. En móvil la información aporta la separación respecto a la portada y el transporte. En Pulse la cabecera ya delimita el borde superior. En escritorio con dos columnas, el transporte separa la fila completa de la información. Evitar una segunda línea con sombra interior. Los dos botones de restablecimiento son primarios con el icono reset del registro. Preservar la independencia entre preferencias del tema y globales. Reproducir en Rebuild con settings.test.py, geometry.test.py y ui.test.py.

### L020 · Campos agrupados, edición y personalización

El contenedor de un campo compuesto consume el contrato de pintura del campo autónomo. El control nativo conserva foco, nombre y teclado. Su caja interior es transparente, sin borde ni radio, con texto heredado. Cambiar los tokens de estado en el grupo y mantener el picker independiente. Comparar colores, radio, borde y opacidad reales en reposo, hover, foco y deshabilitado. Probar apertura y teclado.

Editar en un borrador separado de la reproducción. Mantener el origen, identidad de pista, tiempo y datos locales. En Waveline, combinar novedades por ID y registrar las exclusiones voluntarias. El formato por líneas queda en el modo avanzado. Una respuesta tardía de metadatos no debe sobrescribir el texto del usuario.

El acento elegido y la onda son globales. Los ajustes avanzados de paleta, contraste y proporciones tienen ámbito de tema. El menú se adapta al espacio salvo elección explícita. El resumen abierto se fija al área desplazable. En filas de rango, usar una columna común de etiquetas y otra para el badge y la pista. Asociar la etiqueta explícitamente al input cuando hay un output. Derivar el thumb de la pista y conservar un área táctil mínima de 44 px. Probar desplazamiento vertical y arrastre horizontal.

En Rebuild ejecutar groups.test.py, editor.test.py, geometry.test.py, settings.test.py y sources.test.mjs junto a las regresiones de L019. El 37 % de columna, el 24 % de altura relativa de pista y el 120 % de thumb son propuestas de Waveline sujetas a revisión visual.

### L021 · Interacción táctil, superficies y panel persistente

En la interfaz de Waveline, evitar el resaltado táctil y la selección accidental manteniendo los campos editables. El foco de teclado debe seguir siendo perceptible mediante texto, icono o superficie. No pintar el contorno de botones internos transparentes. Conservar separadores y bordes estructurales. No trasladar una supresión de foco global al Core.

Separar el área nativa de interacción de la marca del range. Probar arrastre desde el borde antes de soltar y desplazamiento vertical. El valor nunca intercepta el puntero. El separador ocupa toda la celda de etiqueta. Con poco espacio, apilar la etiqueta y mover valor y flecha al costado de la pista. Comprobar el tamaño de lectura del diálogo por separado en escritorio.

Aplicar las variantes de reposo en el nodo que pinta el grupo mediante las derivaciones de superficie existentes. Preservar los estados semánticos. Resolver muestras de la instancia activa, comprobar alfa y persistencia. El transporte no decide si cerrar una lista. Al anclar, retirar offsets flotantes y verificar recarga, ausencia de superposición y continuidad del iframe. Ver interaction.test.py y regresiones L020. Alcance experimental de Waveline, pendiente de aprobación.

### L022 · Editor adaptable y preferencias de vista de Waveline

Usar la misma división en todas las filas de ajuste. El label enlazado al control contiene un span con data-icon y otro span de texto. Inyectar una sola vez el icono decorativo con alternativa por defecto. Tamaño 1.4em y separación .5em. Cada celda aporta su padding y el borde ocupa la altura completa. Si el contenedor obliga a apilar, pasar el valor al costado del range. En el summary activo derivar el separador del color de lectura mediante --ts-this-color-border.

En Waveline, Atenuado sustituye al antiguo Auto de L021. Retirar acabados sin efecto verificable. Compartir el alto de opciones y guardar la portada con ventana flotante por tema. Contraer debe recuperar espacio. Verificar migración, persistencia, ambos resets, geometría y continuidad del iframe con layout.test.py. Esta validación simulada no acredita audio real. Pendiente de aprobación.

### L023 · Componer color, modo y opacidad

Guardar por destino la base original, el modo, la variante y la opacidad. Una referencia de token conserva su nombre. No reconstruir su identidad comparando colores ni guardar el hexadecimal de la vista previa. El selector ofrece primitivas, semánticos y superficies separados de los modos Directo, This BG y Accent. Evitar muestras dim de opacidad fija y estados de interacción. Al elegir otra base volver a 100 %. Al mover el rango conservar la base y el modo. Derivar los tonos antes de mezclar con transparente mediante --ts-this-bg-mix-perc local. En degradados hacerlo por parada y reservar un color sólido para texto y contraste. Una autorreferencia usa la base original del tema. Probar mutación de tokens, ciclos, recarga, opacidades independientes y reset de tema frente al global en palette.test.py.

En Waveline, intensidad pertenece a la celda de botones y campos y conserva su propia etiqueta. Ocultarla con Contorno. El selector del header queda transparente en reposo y Video tiene estado neutro. En ancho angosto ubicar los tiempos en extremos bajo la onda. En escritorio distribuir el transporte clásico de lado a lado. Ver layout.test.py, editor.test.py, ui.test.py e interaction.test.py. Cambios en revisión.

### L024 · Ajuste fino por espacio y por función

Atenuar las cabeceras cerradas con derivados locales de superficie y lectura. Recuperar contraste al enfocar o pasar el puntero. Conservar acento, inversión y un único separador derivado de currentColor al abrir. Medir por grupo el ancho útil y los mínimos de sus hijos. Ocultar primero el texto visible, conservar el nombre accesible y el icono, luego apilar la fila y quitar el divisor vertical. El padding pertenece a las celdas. Verificar estas tres disposiciones con el viewport fijo.

Compartir un multiplicador entre tipos de ítems sin igualar sus alturas base. Validar las medidas reales con fine.test.py. Usar el wrapper de entrada con icono y el nombre accesible explícito. Diferenciar el reinicio de un color del reinicio de tema y del global mediante alcance y confirmación. Mantener el acento de peligro limitado al botón. L023 aprobado como punto de partida. L024 en revisión.

### L025 · Filas, cabeceras y acciones de restablecimiento

En un mismo grupo de preferencias, conservar la misma superficie, columna de títulos, tono de icono y arranque del control para colores, rangos y casillas. Mantener el nombre accesible al truncar o mostrar solo el icono. Apilar cuando las dos celdas ya no entren. Medir el texto con las fuentes cargadas y la ayuda en un máximo de dos líneas en las vistas de referencia.

Resolver en la cabecera un único separador con el fondo y la tinta del estado actual. Aplicarlo a ambos ejes sin sumar un borde del contenedor. Comparar grosor y color calculados en reposo, hover, foco de teclado y apertura. Para reinicios de tema y global usar la variante local de peligro con lectura sobre su propio fondo. Ni la transparencia ni el degradado del acento general deben alterar las acciones. Validar con advanced.test.py y fine.test.py. L025 en revisión.

En la paleta, indicar hover y foco con el color del borde. Una transformación que achica el botón puede alternar la detección del puntero cerca de sus extremos. Comprobar que el rectángulo de la muestra permanezca estable en palette.test.py.

### L026 · Herramientas de playlist y reproducción

Agrupar selector y exploración, acciones y búsqueda con conteo. Conservar el nombre accesible y el título en el botón. Si falta ancho de contenedor ocultar solo .ts-btn-text y reservar un cuadrado con la altura real del control. Medir también la acción condicional de sincronización y el escalado máximo. Usar los iconos existentes. El acceso a Favoritos permanece en Explorar y en cada tema.

Distinguir lista compacta, panel modal y panel anclado. Al entrar en el diseño anclado estrecho plegar las herramientas sin reservar su altura y conservar la preferencia del panel normal. Un solo desplazamiento nativo abarca herramientas y filas. Mantener el foco de búsqueda al ampliar. Al plegar, trasladar el foco que quedaría oculto al botón de herramientas y dejar el panel visible. Verificar también cambios de orientación sin reiniciar el iframe.

Solo una elección explícita solicita reproducción. Restaurar datos, importar y sincronizar no son gestos de reproducción. Ante errores de un ID, conservar el contenido de la lista y acotar la búsqueda de alternativas por sesión. Una espera por gesto requiere al usuario y el estado del proveedor confirma la reproducción. Derivar la cuadrícula del lienzo de WebDeck v3 bajo la luz radial. Liberar la carga por el estado de la aplicación, sin demoras artificiales ni dependencia de medios. Ver playlist.test.py, availability.test.py y startup.test.py. L026 en revisión.

### L027 · Personalizar y controles binarios

La ubicación de un control y el ámbito que guarda su valor son independientes. Al mover filas, conservar identidad, ayuda, estados y fuente de datos. En Waveline la portada y miniaturas pertenecen al tema, el acento es global. Al exportar preferencias antiguas completar los campos ausentes con los mismos valores que muestra la interfaz. Validar claves y tipos por ámbito, incluidas las recetas de color. Verificar rechazo atómico y reversión con datos ficticios.

Para un interruptor nativo conservar el área interactiva estable y medir la pista desde el tamaño del control local. En Waveline la proporción es 52/32. El knob ocupa 16/32, 24/32 y 28/32 del alto en reposo, activo y pulsado. Comprobar marca, foco de teclado, estado deshabilitado, movimiento reducido y estabilidad al cambiar escala. La prueba del consumidor no modifica los valores predeterminados de Core.

### L028 · Acciones y etiquetas compactas

Compartir --ts-accordion-h entre la cabecera y los límites mínimo y máximo de la columna de íconos. Centrar el glifo y mantener el nombre accesible. Con texto contraído, mostrar data-tooltip al tocar o pasar el puntero sin modificar la preferencia. El control permanece operativo en su celda.

Usar ts-btn con ts-btn-primary, ts-btn-secondary, ts-btn-success, ts-btn-danger o ts-btn-outline según el propósito. Resolver el fondo con --ts-btn-bg y la tinta con --ts-on-accent o inversión sobre la pintura efectiva, con umbral 0.6. Ajustar proporciones desde los ratios. Envolver texto directo una sola vez en ts-btn-text. El ícono de data-icon queda fuera. Usar ts-btn--icon para ocultar el texto visualmente, conservar el nombre y medir un cuadrado. Mantener la fila sin saltos, con tamaños intrínsecos y margen automático antes de restablecer. Compactar solo las acciones que no entran.

Verificar los dos extremos del arrastre. Una ayuda colocada encima del riel puede capturar el inicio aunque no cubra el dibujo. Probar acciones habilitadas y deshabilitadas, cambios de escala y archivos de ambos ámbitos.

## L029 · Prioridad, contraste y edición sin efectos de transporte

Medir cada fila de acciones con su tipografía, alto, padding y separación efectivos. En una fila horizontal con espacio limitado, contraer primero Guardar e Importar y conservar Restablecer mientras quepa. Recuperar los textos al crecer. Mantener el nombre y el ámbito accesibles. Inicializar también botones insertados después del montaje. No reemplazar semántica nativa de envío, teclado o deshabilitado. Probar a ambos lados del ancho intrínseco.

La decisión de tinta de L029 toma la luminosidad HSL del color local en sRGB. Blanco por debajo de 0,60 y negro desde ese punto. Medir aparte el contraste WCAG sobre la superficie pintada. Derivar un relleno legible conservando el token de origen, la receta y la muestra. Comprobar los estados y las fronteras con colores reales.

Unificar el divisor de las filas del mismo grupo. En Layout, usar el ancho del icono de summary y colocar el nombre junto a la ayuda encima del riel. El PiP flotante cede la interacción a dialog:modal sin desmontar su contenido. Una cola anclada permanece disponible. Probar también al cambiar de modo dentro del modal.

Separar consulta, borrador y confirmación. Validar la identidad de la copia o pedir credenciales temporales en el flujo de edición. Conservar enlace y cambios manuales. Permitir cancelar, reintentar y revisar las filas antes de guardar. No usar el reproductor para obtener datos ni guardar claves en la biblioteca.

## L030 · Comprobar el ámbito durante la transición

Ampliación de L027. Inventariar cada clave por propietario real, normalizar una sola vez y validar archivos por versión y ámbito. Si varios perfiles proponen valores distintos para una propiedad compartida, documentar la precedencia efectiva y conservar los originales válidos antes de reescribir. Simular falta de cuota durante el respaldo y comprobar el aviso después de inicializar la vista. Probar A → B → A, recarga y restablecimiento desde cada acceso. Mantener credenciales fuera de archivos y copias.

Al cambiar la composición, contar rutas visibles para la misma acción y verificar la ruta inversa con teclado y tacto. Un divisor por límite, compartiendo token y estado entre ambos ejes. Medir el texto realmente visible junto al icono, el indicador y los controles vecinos. Una etiqueta truncada puede pasar una prueba de desborde. Probar estados del indicador por separado de la operación que representa y comprobar la tinta secundaria sobre el fondo seleccionado.
