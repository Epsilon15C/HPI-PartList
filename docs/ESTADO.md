# Estado de implementación

Actualizado: 27 de octubre de 2026.

## Implementado localmente

- Auditoría reproducible y normalización de ambas bases sin modificarlas.
- Reconciliación de 4.547 registros y 390 secciones normalizadas: 374 BTI y 16 Dana.
- Clasificación de 4.388 apariciones de piezas y 159 filas informativas/especiales.
- Preservación de 19 registros auxiliares de Dana.
- Advertencia documentada en Powertrain BTI: 49 subgrupos declarados frente a 50 títulos distintos.
- Modelo y migraciones de catálogo, acceso, listas, bloqueo y exportación coherente.
- Interfaz React y entorno local persistente con dos identidades de prueba.
- Cliente preparado para Supabase, pendiente de configurar y probar en proyecto real.
- Navegación SPA con React Router: URLs de manuales, solicitudes, consulta, edición y agregado; pantallas separadas y diseño común.
- Filtros y paginación en URL, acceso directo, recuperación de sesión de edición al recargar y estados para rutas/registros inexistentes.
- Biblioteca de manuales con identificación suministrada por el usuario, búsqueda tolerante a acentos/separadores, filtros combinables y paginación 10/20/40; consulta individual y selector de manual que conserva la lista en edición.
- Espacio de trabajo de lista con actividades Agregar repuestos y Revisar lista a todo el ancho.
- Confirmación de adición, cantidades seleccionadas en catálogo y deshacer la última adición.
- Modal explícito para duplicados y soporte de líneas independientes con categorías diferentes.
- Cierre con guardar/continuar/descartar, guardado previo a exportación y aviso opcional de categorías pendientes.

## Validación

- Pruebas Python de cantidades, clasificación, escape SQL, repetibilidad, preservación de códigos y páginas y separación de títulos repetidos.
- Pruebas SQL en PGlite con datos reales: migraciones, reimportación, acceso, mutaciones no autorizadas, ciclo de bloqueo, revisión, rollback y listas compartidas.
- Compilación TypeScript y Vite.
- Prueba de navegador con dos contextos Edge: aprobada. Verifica lista compartida, guardado de cantidad, rechazo del segundo editor, relevo de edición, contenido del Excel, render del PDF y ancho móvil.
- Pruebas del flujo UX: deshacer, decisiones de duplicados, guardado antes de exportar, liberación al terminar, conservación/descartado de borrador y rechazo de exportación ante un fallo de guardado simulado.
- Pruebas de rutas: recarga de filtros y páginas, Atrás/Adelante con guardado/cancelación/descarte, fallo de guardado sin abandonar la URL, consulta sin bloqueo, recuperación al recargar y exclusión de otra pestaña.
- Pruebas de biblioteca: metadatos BTI/DANA, búsqueda por N/P y alias, filtros al recargar y volver, simulación de 50 manuales en navegador y cambio entre catálogos conservando una lista. La simulación no agrega manuales a la base real.
- Capturas de escritorio y móvil revisadas visualmente. La tabla mantiene desplazamiento horizontal en pantallas pequeñas.

PGlite ejecuta PostgreSQL embebido con contratos mínimos de Auth y Storage simulados. Estas pruebas no equivalen a demostrar concurrencia multiconexión, disponibilidad en nube ni seguridad completa del despliegue final.

## Próximos hitos

1. Revisar la experiencia local con el usuario y validar muestras contra las páginas originales.
2. Completar búsqueda global, navegación visual y ajustes derivados de uso real.
3. Crear/configurar Supabase cuando el usuario lo decida; subir datos y documentos privados.
4. Verificar con dos cuentas reales y 5–10 sesiones representativas.
5. Implementar/probar respaldo-restauración, revisar consumo y publicar en Cloudflare Pages.

E1: auditoría automatizada disponible; revisión visual completa de muestras pendiente. E2: modelo y flujo implementados; validación de experiencia pendiente. E3–E6: base y flujo local implementados, integración real pendiente. E7–E8: no finalizados. Las horas originales son una estimación de planificación, no horas ya consumidas ni fases certificadas como cerradas.
