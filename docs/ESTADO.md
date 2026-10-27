# Estado de implementación

Actualizado: 26 de octubre de 2026.

## Implementado localmente

- Auditoría reproducible y normalización de ambas bases sin modificarlas.
- Reconciliación de 4.547 registros y 390 secciones normalizadas: 374 BTI y 16 Dana.
- Clasificación de 4.388 apariciones de piezas y 159 filas informativas/especiales.
- Preservación de 19 registros auxiliares de Dana.
- Advertencia documentada en Powertrain BTI: 49 subgrupos declarados frente a 50 títulos distintos.
- Modelo y migraciones de catálogo, acceso, listas, bloqueo y exportación coherente.
- Interfaz React y entorno local persistente con dos identidades de prueba.
- Cliente preparado para Supabase, pendiente de configurar y probar en proyecto real.

## Validación

- Pruebas Python de cantidades, clasificación, escape SQL, repetibilidad, preservación de códigos y páginas y separación de títulos repetidos.
- Pruebas SQL en PGlite con datos reales: migraciones, reimportación, acceso, mutaciones no autorizadas, ciclo de bloqueo, revisión, rollback y listas compartidas.
- Compilación TypeScript y Vite.
- Prueba de navegador con dos contextos Edge: aprobada. Verifica lista compartida, guardado de cantidad, rechazo del segundo editor, relevo de edición, contenido del Excel, render del PDF y ancho móvil.
- Capturas de escritorio y móvil revisadas visualmente. La tabla mantiene desplazamiento horizontal en pantallas pequeñas.

PGlite ejecuta PostgreSQL embebido con contratos mínimos de Auth y Storage simulados. Estas pruebas no equivalen a demostrar concurrencia multiconexión, disponibilidad en nube ni seguridad completa del despliegue final.

## Próximos hitos

1. Revisar la experiencia local con el usuario y validar muestras contra las páginas originales.
2. Completar búsqueda global, navegación visual y ajustes derivados de uso real.
3. Crear/configurar Supabase cuando el usuario lo decida; subir datos y documentos privados.
4. Verificar con dos cuentas reales y 5–10 sesiones representativas.
5. Implementar/probar respaldo-restauración, revisar consumo y publicar en Cloudflare Pages.

E1: auditoría automatizada disponible; revisión visual completa de muestras pendiente. E2: modelo y flujo implementados; validación de experiencia pendiente. E3–E6: base y flujo local implementados, integración real pendiente. E7–E8: no finalizados. Las horas originales son una estimación de planificación, no horas ya consumidas ni fases certificadas como cerradas.
