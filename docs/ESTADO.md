# Estado de implementación

Actualizado: 2 de noviembre de 2026.

## Estado vigente

Versión 1.0.0 preparada y validada localmente para producción interna sobre los proyectos existentes. Catálogo: 20 manuales y 8.075 apariciones. La versión y las condiciones aceptadas se describen en [VERSION_1_0.md](VERSION_1_0.md); la operación vigente, en [MANTENIMIENTO.md](MANTENIMIENTO.md). Las secciones siguientes son el historial cronológico de implementación y no una lista actual de pendientes.

## Historial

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
- Escala tipográfica compartida en rem: formularios y texto general 15 px, tablas/acciones 13 px, metadatos 12 px y títulos 18–30 px (con tamaño base predeterminado). Contraste reforzado de textos secundarios y columnas/diálogos ajustados a la nueva escala.
- Espacio de trabajo de lista con actividades Agregar repuestos y Revisar lista a todo el ancho.
- Confirmación de adición, cantidades seleccionadas en catálogo y deshacer la última adición.
- Modal explícito para duplicados y soporte de líneas independientes con categorías diferentes.
- Cierre con guardar/continuar/descartar, guardado previo a exportación y aviso opcional de categorías pendientes.

- Selectores con búsqueda de grupo principal y subgrupo, filtro de grupo completo, páginas PDF para distinguir entradas y compatibilidad con manuales sin grupo principal.

## Validación

- Pruebas Python de cantidades, clasificación, escape SQL, repetibilidad, preservación de códigos y páginas y separación de títulos repetidos.
- Pruebas SQL en PGlite con datos reales: migraciones, reimportación, acceso, mutaciones no autorizadas, ciclo de bloqueo, revisión, rollback y listas compartidas.
- Compilación TypeScript y Vite.
- Prueba de navegador con dos contextos Edge: aprobada. Verifica lista compartida, guardado de cantidad, rechazo del segundo editor, relevo de edición, contenido del Excel, render del PDF y ancho móvil.
- Pruebas del flujo UX: deshacer, decisiones de duplicados, guardado antes de exportar, liberación al terminar, conservación/descartado de borrador y rechazo de exportación ante un fallo de guardado simulado.
- Pruebas de rutas: recarga de filtros y páginas, Atrás/Adelante con guardado/cancelación/descarte, fallo de guardado sin abandonar la URL, consulta sin bloqueo, recuperación al recargar y exclusión de otra pestaña.
- Pruebas de biblioteca: metadatos BTI/DANA, búsqueda por N/P y alias, filtros al recargar y volver, simulación de 50 manuales en navegador y cambio entre catálogos conservando una lista. La simulación no agrega manuales a la base real.
- Capturas de escritorio y móvil revisadas visualmente. La tabla mantiene desplazamiento horizontal en pantallas pequeñas.
- Revisión de tipografía en biblioteca, catálogo y editor; apertura/cierre del selector con texto al 200 % y comprobación de ancho a 390 px. Esto no constituye una auditoría completa de conformidad WCAG.

PGlite ejecuta PostgreSQL embebido con contratos mínimos de Auth y Storage simulados. Estas pruebas no equivalen a demostrar concurrencia multiconexión, disponibilidad en nube ni seguridad completa del despliegue final.

## Próximos hitos

Preparación del piloto (28 de octubre de 2026): paquete privado independiente en `data/pilot`, manifiesto de PDF/rutas, plantilla de variables sin credenciales y comandos de generación/verificación disponibles. La prueba en memoria aplica las nueve migraciones cronológicamente, repite el seed, comprueba conteos/permisos y confirma que no hay usuarios ni listas de prueba en el paquete. Posteriormente se autorizó el PDF parcial de demostración y se incorporó al paquete conservando el catálogo completo; no se creó ni configuró un proyecto Supabase.

1. Revisar la experiencia local con el usuario y validar muestras contra las páginas originales.
2. Completar búsqueda global, navegación visual y ajustes derivados de uso real.
3. Crear/configurar Supabase cuando el usuario lo decida; subir datos y documentos privados.
4. Verificar con dos cuentas reales y 5–10 sesiones representativas.
5. Implementar/probar respaldo-restauración, revisar consumo y publicar en Cloudflare Pages.

E1: auditoría automatizada disponible; revisión visual completa de muestras pendiente. E2: modelo y flujo implementados; validación de experiencia pendiente. E3–E6: base y flujo local implementados, integración real pendiente. E7–E8: no finalizados. Las horas originales son una estimación de planificación, no horas ya consumidas ni fases certificadas como cerradas.

Demostración BTI aprobada: catálogo completo con PDF parcial de páginas 1–400. Metadatos de disponibilidad, aviso y estado de página ausente implementados; paquete regenerable sin modificar el catálogo local. Esta excepción intencional de demostración reemplaza el pendiente de PDF completo para el piloto, pero no equivale a disponer de las 722 páginas en la nube.

Proyecto piloto `ohfeqvptgxgxqpwrlose` vinculado mediante CLI 2.122.0. Revisión remota: sin migraciones aplicadas, diez pendientes en dry-run y sin objetos de aplicación en conflicto. Auth/Storage disponibles. Paquete local validado nuevamente; resultado privado en `data/pilot/migration-review.json`. Las migraciones, catálogo y PDF todavía no se cargaron al proyecto.

Supabase piloto: diez migraciones aplicadas y catálogo importado/verificado (2 manuales, 4.547 registros, 390 secciones). BTI conserva 722 páginas de catálogo con 400 disponibles en PDF demo. RLS, permisos de tablas/RPC, bucket privado y rechazo anónimo comprobados en el servicio real. Las cuentas habilitadas y los objetos PDF todavía no se han cargado. Evidencia privada: `data/pilot/deployment-status.json`. La importación utiliza INSERT en lotes de 250 filas dentro de una transacción.

Storage piloto: PDF BTI demo (400 páginas) y DANA (46 páginas) subidos a sus rutas privadas. Descarga administrativa y comparación SHA-256 aprobadas para ambos; URLs públicas rechazan acceso. Vista previa local iniciada en modo piloto conectado a Supabase. Quedan creación/habilitación de cuentas y pruebas con sesión real. Guía: `docs/CUENTAS_PILOTO.md`; evidencia privada: `data/pilot/storage-status.json`.

Cloudflare Pages: compilación estática del piloto verificada, fallback SPA incluido y ZIP de publicación generado (solo frontend). Acceso anónimo muestra login en raíz, manuales, listas y URL de edición sin errores de JavaScript. Wrangler disponible pero sin sesión de Cloudflare al preparar el paquete; publicación pendiente de autorización de la cuenta. Guía: `docs/PUBLICACION_CLOUDFLARE.md`.

Piloto publicado y verificado en https://partes-piloto.pages.dev (Cloudflare Pages, proyecto partes-piloto, rama main). Se verificaron HTTPS, formulario de ingreso sin sesión, rutas directas, coincidencia SHA-256 de los siete archivos estáticos publicados y comunicación del navegador con Supabase Auth. Site URL configurada al dominio público; signup permanece desactivado. El acceso con credenciales de usuarios existentes queda para validación de los participantes. Evidencia: `data/pilot/cloudflare-publication-status.json`.

## Reorganización del frontend — 29 de octubre de 2026

Aplicada la organización por funcionalidades descrita en `docs/ESTRUCTURA_CODIGO.md`, con hooks separados para sesión, consultas, borrador, autoguardado, permisos, selección y comandos. Se reemplazó el contexto general por contratos de catálogo, listado y editor. Se añadió Prettier y comprobación de importaciones sin uso.

TypeScript, formato, compilación piloto y las 13 pruebas de navegador pasaron. Publicado en el proyecto existente de Cloudflare Pages (`a324ddd7-1200-41b7-b387-be648e9da96e`); siete archivos verificados por SHA-256 y rutas públicas de manuales/listas/edición comprobadas sin sesión. No hubo migraciones ni cambios de datos o permisos en Supabase.

## Manuales DANA adicionales — 30 de octubre de 2026

Incorporados 18 manuales nuevos (3 convertidores, 11 ejes y 4 transmisiones), con 3.528 apariciones y 174 subgrupos. Catálogo local y remoto: 20 manuales, 8.075 apariciones y 564 secciones. Se conservaron las identificaciones de los TXT, las ediciones separadas y las filas originales. Los 18 PDF nuevos permanecen privados y se verificaron por SHA-256 después de descargarlos.

No hubo cambios de esquema ni de permisos, ni modificación de catálogos existentes, perfiles o listas. No se requiere un nuevo despliegue de Cloudflare. Se regeneró y verificó el paquete del piloto completo. Pasaron 8 pruebas del importador, 17 de base de datos, la validación transaccional y de contenido del lote, las 13 pruebas existentes de navegador (una se ajustó y repitió por paginación) y una prueba adicional de las tres familias nuevas con PDF, lista y Excel. Las pruebas de interfaz son locales. La comparación final de registros y archivos se hizo contra Supabase real.

Procedimiento y observaciones de identificación: `docs/IMPORTACION_DANA.md`. Evidencia detallada privada y respaldo previo: `data/dana-import/`.


## 2 de noviembre de 2026 — Retiro de catálogo

Eliminado de Supabase Dana Spicer — Transmission R32362-633 y su PDF, con respaldo y comprobación de dependencias. Quedan 19 manuales y 7.673 apariciones. Los otros catálogos, listas y perfiles no cambiaron. Fuentes y paquete del piloto actualizados. La copia local se ocultó conservando una lista de pruebas que lo referencia. Procedimiento: [RETIRO_CATALOGO_DANA.md](RETIRO_CATALOGO_DANA.md).

Se completó también la eliminación definitiva en la base local después de verificar que ya no existían listas relacionadas: 19 manuales y 7.673 apariciones restantes, sin cambios en los otros datos.

## 2 de noviembre de 2026 — Nueva digitalización R32362-633

Importado el catálogo de `32000_SI` en Supabase y localmente: modelo R32362-633, N/P 4266660, documento TPL-2640, edición 20/10/2015. Contiene 402 apariciones, 16 subgrupos y PDF completo de 46 páginas. Total: 20 manuales y 8.075 apariciones. Se verificaron contenido remoto, PDF y preservación de datos anteriores; paquete del piloto regenerado y validado. El catálogo previamente retirado permanece ausente. Detalles en [IMPORTACION_DANA.md](IMPORTACION_DANA.md).


## Preparación de HPI PartList 1.0.0 — 2 de noviembre de 2026

Versión y lockfile actualizados a 1.0.0, documentación de producción/mantenimiento/cuentas revisada, alias de catálogo y comando de verificación de entrega añadidos. La configuración de Playwright ahora rechaza entornos sin adaptador local antes de ejecutar pruebas.

Pasaron formato, 8 pruebas del importador, 17 de base de datos, verificación del paquete, TypeScript, build, revisión de los archivos publicados, 13 pruebas de navegador y comprobación anónima de la compilación final en tres rutas. Se mantiene como condición aceptada el PDF BTI de 400/722 páginas y la recuperación completa diferida; la base local no copia las listas ni cuentas reales. Publicación pendiente del merge del responsable a main y del despliegue nativo de Cloudflare. No se aplicó SQL ni se modificó producción durante esta preparación de versión.


## Categoría desde el catálogo de adición — 2 de noviembre de 2026

Columna Categoría incorporada después de Solicitar durante la edición de una lista, reutilizando opciones y colores. La línea nueva recibe la selección; sumar a un duplicado conserva la categoría existente. Cantidad, categoría y adición permanecen fijas al desplazar horizontalmente la tabla. Se mantienen revisión, autoguardado y exportación existentes. Sin cambios de esquema ni datos remotos. TypeScript, formato, build y comprobación de publicación aprobados; 14 pruebas de navegador aprobadas, incluida la nueva comprobación de categoría, duplicados, persistencia, Excel y disposición de los controles.


## Categorías conservadas en Agregar repuestos — 2 de noviembre de 2026

La tabla del catálogo recupera las categorías de los ítems de la lista al regresar desde la revisión. Se añadió una barra lateral por fila, con segmentos si una aparición de repuesto tiene líneas de categorías distintas, y un indicador de categorías múltiples. Los colores se derivan de los ítems actuales; no de selecciones temporales ni de datos del manual. Cambiar o quitar categorías desde Revisar lista actualiza los indicadores al volver. No se cambiaron el modelo SQL, los permisos ni los datos de producción.

Verificación final de esta mejora: 14 pruebas de navegador aprobadas, incluido retorno entre pestañas, recarga después de guardar, colores, categorías mixtas, cambios y limpieza de categorías, duplicados y Excel. Formato, TypeScript, compilación y revisión de publicación aprobados.


## Adición del subgrupo completo — 2 de noviembre de 2026

Botón disponible durante la edición al seleccionar un subgrupo concreto. El modal recupera todas las páginas, independientemente de búsqueda/paginación de la tabla; resume piezas nuevas, duplicados omitidos, registros informativos excluidos y cantidades pendientes. Permite corregir cantidades y elegir una categoría común conservando ajustes por fila. La confirmación añade el lote como un cambio del borrador, con permiso/identidad y cantidades comprobados nuevamente. Deshacer adición retira el lote sin eliminar modificaciones posteriores inadvertidamente.

No hubo cambios de esquema, catálogos ni datos remotos. Pasaron TypeScript, formato, build, comprobación de publicación y 16 pruebas de navegador. Las dos pruebas nuevas validan un subgrupo de 41 piezas, lectura paginada completa, búsqueda activa, cantidades pendientes, categorías individuales/común, duplicados, cancelación, error de lectura sin carga parcial, persistencia local y deshacer protegido. Las listas temporales de estas pruebas se eliminaron al terminar.
