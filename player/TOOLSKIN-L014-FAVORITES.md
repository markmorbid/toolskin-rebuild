# L014 · Favorito es toggle ghost, no acción primaria

Feedback de Mark 26/12/2026, 23:22-23:25 ART: al abrir Favoritos todos los corazones (incluido el filtro Favoritos junto a la búsqueda) aparecían como cuadrados de acento sin icono. Fondo transparente, borde inexistente, color del acento, SVG con color heredado y fill currentColor cuando está marcado. Scope exclusivo de los corazones; no aplicar al resto de botones.

Reproducción: con cinco favoritos guardados y lista Favoritos abierta, los seis controles estaban aria-pressed=true. Fondo e icono computados eran rgb(255,112,46), de modo que los glifos desaparecían. La clase ghost ya existía pero sólo mapeaba reposo, y una regla global aria-pressed pintaba color sin usar el mapping de estado.

Corrección: mantener el rol y aria-pressed real; data-icon=heart identifica también los controles generados por JS. Scope .ts-btn--ghost[data-icon=heart] usa exclusivamente los mappings de estado del sistema: background activo = reposo transparente, borde activo = reposo transparente, ancho de borde = 0, color activo = ts-accent. SVG hereda color; sólo marcado recibe fill currentColor. La antigua regla de color directo no participa en estos corazones; el comportamiento del resto de botones no cambia.

Prueba: favorites.test.cjs usa 5 datos sintéticos, 3 temas, 390/1440 px, Chrome/Brave, interacción táctil/click/teclado, quitar/agregar, cambio de lista, recarga, y verificación de que la acción primaria del footer conserva relleno. No prueba playback. Mark aprobó L014 para el Showcase el 27/12/2026.
