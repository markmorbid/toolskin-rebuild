# Waveline: Toolskin, contrato de implementación

- La fuente de autoridad es la arquitectura Toolskin del propietario y las fórmulas que especificó, no los estilos ad hoc del reproductor. Antes de editar, inspeccionar los tokens realmente cargados y el DOM generado.
- Los controles de texto usan los tokens por defecto: `--ts-btn-pad-x-ratio: .42` (rango autorizado .38–.45), `--ts-btn-pad-y-ratio: .25`, `--ts-btn-fs-ratio: .31`. Pad-x = altura efectiva × ratio-x; pad-y = pad-x × ratio-y; font-size = altura efectiva × ratio-fs. Los inputs usan los ratios equivalentes. Reducir tamaño/densidad desde los parámetros del ámbito, no con padding/font-size/height rígidos por selector.
- `toolskin.css` es una distribución vendorizada generada; no editarla a mano. En `controls.css` existe un único mapeo de compatibilidad para los derivados de esa versión. Si se sincroniza Toolskin, revisar el contrato y eliminar el mapeo cuando el Core lo cumpla nativamente. No duplicar motores ni definir tokens globales con `:root *`. Mantener las reglas compartidas y variantes por scopes/variables; excepciones icon-only o de composición deben estar documentadas y no redefinir la geometría del botón de texto.
- La ventana Pulse es fixed, independiente del layout y superponible, también con cola fijada, en cualquier viewport. No introducir colisiones con el player, ni reinsertar el video en el flujo; limitar únicamente al viewport visual. Mantener la identidad del iframe y separar presentación de playback.
- Aceptación: ejecutar `node --test player/sources.test.mjs`, `python -B player/ui.test.py` y `python -B player/window.test.py` desde la raíz del repo. Si cambia un ratio, cotejar valores calculados y herencia real al modificar el ámbito. Verificar 3 temas, 4 presets, móvil/desktop, picker, footer y cola fijada. Las pruebas de UI usan un doble de iframe silencioso; no son evidencia de playback real.

- Para la rama candidata, la distribucion de pruebas se genera desde el HTML del propietario (documentado en el contrato central ../docs/TOOLSKIN-LEARNING-RULES.md (portable; contrato de evidencia privado de Core)). No cargar junto con otro motor, no publicar sin autorizacion.

- Leer [reglas L001–L030](../docs/TOOLSKIN-LEARNING-RULES.md) antes de tocar UI; el aprendizaje es aplicable a futuras sesiones. Las pruebas de settings, scrollbar, modal, select-brand y anti-default son gates adicionales cuando corresponda.
- Para ajustes y corazones, reproducir [L013 y L014](TOOLSKIN-CONTRACT-REVIEW.md#revisión-l013-y-l014) con Chrome y Brave. Ejecutar density con --check. Conservar el control de botones primarios. Mark aprobó L013/L014 para el Showcase el 27/12/2026.
- Revisar Firefox y video con scrollbar.test.py y playback-modes.test.py. El laboratorio silencioso usa ?lab=1. Verificar las condiciones del proveedor antes de publicar. En la candidata, cambiar la presentación no debe enviar órdenes de transporte.
- Para L015 leer TOOLSKIN-L015.md y ejecutar surfaces.test.py con un directorio de capturas. L015 requiere aprobación visual propia.

- Consultar [L016](TOOLSKIN-L016.md) para cambios de vista, geometría, contraste y pruebas con medios locales. Conservar las pruebas de sesión y distinguir un doble del SDK real.
- Para L017 ejecutar `python -B player/geometry.test.py` desde la raíz de Rebuild y verificar separadores, celdas de Minimal y volumen.
- L018 exige comprobar Minimal y Arctic en surfaces.test.py y los valores de rango apilados en geometry.test.py, incluso con títulos largos.
- Para L020 ejecutar también groups.test.py y editor.test.py. Usar fixtures sin audio para comprobar la continuidad y el merge remoto.
- En L021 ejecutar interaction.test.py además de los controles de L020. Comprobar el foco de teclado sin anillo y el área de arrastre nativa.
- En L022 ejecutar layout.test.py para validar el editor, la migración y el cambio de vista por tema sin recrear el iframe.
- En L023 ejecutar palette.test.py e interaction.test.py para comprobar la identidad del token, su modo, la opacidad local y la lectura de colores manuales anteriores.
- L024 añade fine.test.py. Verificar modos de fila con contenedor variable, escalas 80/90/100/120, ayuda, resets y metadatos sin usar credenciales.
- L025 añade advanced.test.py para comprobar alineación y contraste, el divisor común de cada cabecera por estado y la independencia del color de peligro.
- L026 requiere playlist.test.py, availability.test.py y startup.test.py. Probar los dos selectores, Explorar, anclaje, foco, gestos y recuperación de carga con el SDK silencioso.
- L027 requiere personalize.test.py y layout.test.py para probar el interruptor, la migración y el intercambio de ajustes por ámbito sin credenciales.
- L028 requiere buttons.test.py. Comprobar alineación, ayudas táctiles, botones en una línea, contraste y estado de exportación en ambos ámbitos.
- L029 verifica audit.test.py, contrast.test.py e import.test.py. Probar cambios de modo con el modal abierto, anclaje, prioridad de acciones, reintentos, cierre y duplicados sin alterar el transporte.
- L030 añade preferences.test.py. Comprobar actualización, recarga, temas, reset de paleta, modo anclado y límites de controles. Revisar «Atenuado» a 360 px y el recorte de la portada 4:3.
