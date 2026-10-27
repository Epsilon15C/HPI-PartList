# Plan de implementación — Gestor de manuales y listas de repuestos

Fecha: 26 de octubre de 2026. Estado: propuesta técnica basada en una inspección de los dos SQLite y una revisión textual de páginas seleccionadas de sus PDF. Este documento define el trabajo; la aplicación todavía no se ha implementado.

## 1. Objetivo y alcance

Aplicación web interna accesible por internet para 5–10 usuarios concurrentes. Permite consultar dos manuales iniciales, navegar sus secciones, buscar repuestos, consultar su página de PDF, preparar listas compartidas y exportarlas a Excel.

Todos los usuarios habilitados tienen inicialmente las mismas capacidades. Las listas son compartidas: cualquier usuario puede consultarlas o editarlas, pero solo una sesión puede editar cada lista a la vez. El creador es un dato de trazabilidad, no una restricción de propiedad.

Se requiere conexión. Fuera de alcance inicial: uso sin conexión, edición simultánea, roles diferenciados, inventario, precios, compras, OCR, selección sobre dibujos y pantalla de administración/importación de manuales. La incorporación de manuales se realizará mediante scripts documentados.

## 2. Inspección de las fuentes reales

### BTI VPS SCALER

- SQLite: 1.019.904 bytes, aproximadamente 1,02 MB.
- Tabla `partes`: 4.145 registros.
- Tabla `grupos_principales`: 25 registros.
- Tabla `indice_subgrupos`: 349 entradas; no equivalen necesariamente a 349 conjuntos únicos.
- PDF: 58.755.335 bytes y 722 páginas.
- Referencias `pagina_pdf`: entre 13 y 709, dentro del rango del archivo.
- Hay nombres de subgrupo repetidos dentro del mismo grupo en distintas entradas del índice. Se requiere analizar continuidad de páginas antes de fusionar secciones.
- Existen 74 filas con código `REF`, con muestras descritas como `Reference Only`.
- Hay 111 registros con cantidad textual `0`; no se interpretarán automáticamente como solicitudes de cantidad cero.
- Muestras: página física 13 del PDF corresponde a página impresa 12; página física 15 a impresa 14.

### Dana Spicer R32362-633

- SQLite: 114.688 bytes, aproximadamente 0,11 MB.
- Tabla `partes`: 402 registros.
- Tabla `subgrupos`: 16 registros.
- Tablas adicionales: `manual_info`, `recomendaciones_stock`, `bridas_especificaciones`.
- PDF: 948.242 bytes y 46 páginas.
- Referencias `pagina_pdf`: entre 3 y 43, dentro del rango del archivo.
- Hay 75 registros con número de parte vacío; las muestras corresponden a `Not Used On This Model`.
- Hay 79 cantidades vacías y 9 cantidades `AR`.
- No se detectaron partes sin subgrupo en la comprobación de relaciones realizada.
- Muestra: página física 3 del PDF corresponde a página impresa 1.

### Conclusiones de la revisión

- Total: 4.547 registros de origen; no son necesariamente 4.547 piezas distintas ni cotizables.
- Tamaño real combinado de SQLite: aproximadamente 1,13 MB; PDF: aproximadamente 59,70 MB, en unidades decimales.
- `PRAGMA integrity_check` devolvió `ok` en ambos SQLite. Esto verifica integridad estructural, no exactitud de toda la digitalización.
- Se necesitan dos adaptadores de importación hacia un modelo común.
- Se conservarán referencias, notas, cantidades textuales y filas informativas; los filtros de cotización no deben destruir información.
- No deduplicar por número de parte ni por título de subgrupo. Una pieza puede aparecer en varios conjuntos.
- La revisión no constituye una auditoría visual completa de las 768 páginas ni una validación exhaustiva de cada fila contra el PDF.

## 3. Stack y organización técnica

- Frontend: React, TypeScript y Vite.
- Navegación: React Router.
- Interfaz: Tailwind CSS y shadcn/ui.
- Datos remotos: cliente de Supabase; TanStack Query para consultas, caché temporal e invalidación. La caché no ofrecerá funcionamiento sin conexión.
- Servicios: Supabase PostgreSQL, Auth y Storage privado.
- PDF: PDF.js, cargado al abrir el visor para reducir el peso inicial.
- Excel: ExcelJS, cargado al exportar.
- Importación: Python y biblioteca estándar `sqlite3`, con adaptadores separados.
- Hosting del frontend: Cloudflare Pages.
- Verificación: Vitest para transformaciones y Playwright para recorridos críticos; pruebas SQL/integración para acceso y concurrencia.

Estructura propuesta: `src/features/auth`, `manuals`, `parts`, `lists`; `src/lib`; `supabase/migrations`; `scripts/import`; `tests`; `docs`.

No se introduce un backend independiente. Las operaciones que requieren transacciones o control de bloqueos se implementan como funciones PostgreSQL accesibles mediante RPC. Las credenciales administrativas nunca se incluyen en el frontend.

## 4. Modelo de datos propuesto

### Catálogo

- `manuals`: identificador, código estable, título, fabricante, modelo, versión, ruta privada del PDF, cantidad de páginas, checksum del archivo y versión de importación.
- `sections`: manual, sección padre opcional, tipo, título, orden, referencia de origen y metadatos específicos. Permite grupos y subgrupos sin forzar niveles artificiales para Dana.
- `section_pages`: sección, página física del PDF basada en 1, etiqueta de página impresa y orden. Permite varias páginas por sección sin listas separadas por comas.
- `part_occurrences`: manual, sección, tabla/ID de origen, posición, número de parte textual, descripción, cantidad original textual, cantidad numérica nullable, unidad, notas, página física y etiqueta impresa, clasificación y campos específicos preservados.
- `manual_supplementary_data`: datos auxiliares de Dana preservados con tipo y referencia de origen. Su presentación especializada queda fuera de la interfaz inicial.
- `import_runs`: versión del adaptador, hashes de entrada, conteos, fecha y resultado.

El registro central representa una aparición de una pieza en un manual. No se crea inicialmente un catálogo maestro de piezas equivalentes entre fabricantes.

### Listas y colaboración

- `profiles`: usuario de Auth, nombre visible y habilitación.
- `quotation_lists`: título, referencia, observaciones, creador, último modificador, fechas y revisión de contenido.
- `quotation_list_items`: lista, aparición de origen, orden, cantidad solicitada positiva, observaciones y copia de N/P, descripción, unidad y referencia del manual al agregarlo.
- `list_edit_leases`: lista, usuario, sesión de edición, token, vencimiento y última renovación.

Las copias de los datos en los ítems conservan el contenido de listas anteriores aunque cambie un manual. La referencia al origen permite volver al PDF; no se borra en cascada una lista cuando se actualiza un catálogo.

## 5. Reglas que debe implementar el sistema

### Importación y calidad

1. Abrir SQLite en modo lectura; no modificar los archivos proporcionados.
2. Identificar cada origen por manual, tabla e ID; no reutilizar IDs locales entre manuales.
3. Conservar números de parte como texto, incluidos guiones y ceros iniciales.
4. Preservar el texto original; generar campos auxiliares para búsqueda sin alterar lo mostrado.
5. Conservar cantidades `AR`, vacías y cero. Solo proponer automáticamente una cantidad solicitada cuando la cantidad original sea numérica y positiva; en los demás casos pedir una cantidad explícita.
6. Propuesta inicial: mostrar filas `REF`, `NOTE` o sin N/P como informativas y excluirlas de la adición normal. Revisar todas las categorías antes de aprobar esta regla; no inventar códigos de parte.
7. Resolver los subgrupos repetidos de BTI mediante grupo, título, páginas y relación con filas del origen. Conservar entradas separadas cuando no haya evidencia de continuidad.
8. Importación repetible: mismo origen y versión no duplica registros; incluir modo de simulación, transacción y reporte de cambios.
9. No eliminar silenciosamente apariciones en uso por listas; conservar historial o desactivar versiones antiguas.

### Consulta y listas

1. Búsqueda por N/P y descripción, parcial y sin distinguir mayúsculas; filtros por manual y sección. Usar índices apropiados, con `pg_trgm` si las consultas lo justifican.
2. Mantener contexto de manual, sección y posición en los resultados.
3. Conservar página física y etiqueta impresa por separado. No aplicar un desplazamiento global inferido de unas pocas muestras.
4. Todas las cuentas habilitadas ven las listas. Solo el poseedor del bloqueo vigente puede modificarlas.
5. Un ítem repetido de la misma aparición permite sumar cantidad o mantener una línea separada. Un mismo N/P en otra sección no se fusiona automáticamente.
6. Cantidad solicitada positiva y finita. Propuesta inicial: decimal, para permitir unidades no enteras; validar reglas finales al revisar las unidades.
7. Guardar cada operación y mostrar `Guardando`, `Guardado` o error. No mostrar un cambio como persistido antes de confirmarlo el servidor.
8. Solicitar confirmación antes de eliminar una lista. La eliminación también respeta el bloqueo.

### Bloqueo de edición

- Adquirir mediante operación atómica por lista, evitando carreras entre dos solicitudes simultáneas.
- Valores iniciales ajustables: vigencia de 120 segundos y renovación cada 30 segundos mientras se edita.
- Diferenciar sesiones, incluso si pertenecen al mismo usuario o a dos pestañas.
- Cada modificación valida usuario, sesión, token, vigencia y revisión de contenido dentro de la misma transacción que actualiza la lista.
- Serializar la adquisición y las escrituras sobre el mismo recurso en PostgreSQL; no separar la validación de bloqueo de la escritura.
- Al salir, liberar como mejor esfuerzo; la recuperación tras cierre abrupto depende del vencimiento, no de un evento del navegador.
- Si falla la renovación, bloquear nuevas ediciones y conservar el texto pendiente en memoria para poder copiarlo o reintentar. No prometer guardado sin conexión.
- Si el bloqueo vence y otra sesión lo obtiene, la sesión anterior no puede sobrescribir sus cambios. Releer la lista y gestionar explícitamente cualquier borrador pendiente.
- Las operaciones reintentables usan identificadores para evitar duplicar ítems tras una respuesta perdida.

### Acceso y PDF

- Habilitar únicamente cuentas autorizadas de la empresa; desactivar registro público abierto.
- Aplicar RLS a las tablas y controles de Storage; lectura compartida para habilitados y sin escrituras directas al catálogo.
- Impedir que escrituras directas por API evadan los bloqueos. Limitar permisos y usar RPC de mutación con validación explícita de `auth.uid()` y configuración segura de funciones.
- PDF privado con acceso autorizado o URL firmada temporal; manejar expiración y solicitudes parciales del visor.
- En Excel, escribir N/P y descripción como texto; no interpretar contenido de origen como fórmulas.

## 6. Etapas, dependencias y entregables

Estimación para una persona con experiencia inicial y apoyo de IA. Horas de trabajo efectivo; no son una fecha contractual. Las decisiones rutinarias se resuelven dentro del alcance; las validaciones de usuario se concentran en flujo y contenido.

### E1 — Auditoría de datos y cierre funcional · 10–14 h

Dependencia: acceso a las cuatro fuentes, ya verificado.

Tareas: completar perfilado, analizar títulos repetidos y referencias especiales, comprobar muestras de cada manual y revisar el comportamiento de listas compartidas.

Entregables: inventario y reporte de calidad, reglas de filas cotizables, mapa de fuentes y criterios de aceptación.

Salida: los 4.547 registros quedan contabilizados; excepciones identificadas sin pérdida de información. La inspección preliminar que sustenta este plan es un avance de esta etapa, no su cierre.

### E2 — Diseño de datos y experiencia · 14–18 h

Dependencia: E1.

Tareas: modelo relacional, contratos RPC, bocetos navegables y diseño de importación/bloqueo.

Entregables: diagrama de datos, especificación de campos y funciones, bocetos de acceso, manuales, consulta y listas, formato de Excel.

Salida: revisar un recorrido de búsqueda, adición, consulta PDF, bloqueo y exportación antes de cerrar las pantallas.

### E3 — Base técnica e importación · 18–24 h

Dependencia: E2.

Tareas: proyecto, migraciones, Storage, adaptadores Python, simulación y validación de cargas.

Entregables: repositorio, configuración de ejemplo sin secretos, migraciones reproducibles, dos importadores, reporte y datos iniciales en entorno de prueba.

Salida: conciliación de conteos, referencias válidas, ninguna relación huérfana y segunda ejecución sin duplicados; fuentes intactas.

### E4 — Acceso y exploración de manuales · 26–34 h

Dependencia: E3.

Tareas: login, cuentas habilitadas, RLS, catálogo, árbol de secciones, tablas paginadas, búsqueda y visor PDF.

Entregables: flujo completo de consulta y protección de datos/PDF.

Salida: ambos manuales navegables, muestras de búsqueda por código y descripción correctas, páginas del PDF verificadas y acceso anónimo rechazado.

### E5 — Listas y edición exclusiva · 28–36 h

Dependencia: E4; contratos de bloqueo definidos en E2.

Tareas: CRUD, cantidades, duplicados, copia de datos, guardado, funciones atómicas, renovación y recuperación del bloqueo.

Entregables: listas compartidas con editor exclusivo, trazabilidad de creación/último cambio y mensajes de guardado/bloqueo.

Salida: dos sesiones que solicitan editar simultáneamente producen un solo ganador; una sesión vencida no puede escribir; un cierre abrupto no bloquea indefinidamente; fallos de guardado son visibles.

### E6 — Excel · 8–12 h

Dependencia: E5.

Tareas: formato, exportación de una instantánea coherente de datos guardados, tipos y validación en Excel.

Entregables: archivo `.xlsx` con referencia, fecha, ítems, N/P, descripción, cantidad, unidad y observaciones; origen disponible según formato acordado.

Salida: filas y cantidades coinciden con la revisión exportada; N/P conserva ceros y formato; cadenas que empiezan con `=` permanecen texto.

### E7 — Verificación integral y piloto · 20–26 h

Dependencia: E4–E6. Las pruebas de cada módulo se realizan durante su desarrollo; esta etapa integra y valida el conjunto.

Tareas: pruebas de acceso, importación, listas, bloqueos y exportación; simulación representativa de 5–10 usuarios; piloto con usuarios de empresa.

Entregables: resultados de pruebas, incidencias corregidas y acta breve de validación del flujo.

Salida: sin fallos que comprometan datos, permitan acceso indebido o impidan preparar una lista; búsquedas comunes con objetivo inicial p95 menor a 2 s bajo condiciones registradas de red y carga, excluyendo descarga del PDF. Medir antes de afirmar cumplimiento.

### E8 — Producción, respaldo y transferencia · 10–16 h

Dependencia: E7.

Tareas: despliegue, variables y redirecciones Auth, cuentas, respaldo y restauración de prueba en entorno aislado, documentación.

Entregables: URL HTTPS, código y migraciones, guía de uso, manual de despliegue/importación, procedimiento de recuperación y reporte de consumo inicial.

Salida: recorrido de aceptación en producción, acceso de usuarios comprobado y restauración de datos y referencias a documentos verificada. No basta con generar un archivo de respaldo.

## 7. Calendario y reserva

Suma de etapas: 134–180 horas. Reserva: 16–20 horas. Total de planificación: 150–200 horas.

- A 15 h/semana: aproximadamente 10–14 semanas.
- A 25 h/semana: aproximadamente 6–8 semanas.
- Para seguimiento, objetivo central de 12 semanas a 15 h/semana, con margen hasta la 14.
- Las semanas se cuentan desde el inicio efectivo, no desde la fecha de este documento.

Secuencia orientativa a 15 h/semana: semanas 1–2, E1/E2; semanas 3–4, E3 y comienzo E4; semanas 5–6, E4 y comienzo E5; semanas 7–8, E5; semana 9, E6 e integración; semanas 10–11, E7; semana 12, E8; semanas 13–14 disponibles para reserva. Los límites exactos dependen del esfuerzo real de cada etapa.

## 8. Riesgos y controles concretos

- Datos semiestructurados: informe de excepciones y muestras por manual antes de publicar.
- Subgrupos repetidos: identidad basada en origen y páginas, no únicamente en nombre.
- Filas sin pieza cotizable: clasificación explícita y preservación del registro original.
- PDF BTI de 58,76 MB: carga diferida, comprobar soporte de rangos y medir transferencia. Si cada usuario descarga el archivo completo 10 veces, 10 usuarios consumirían aproximadamente 5,88 GB. Es un escenario de dimensionamiento, no una medición del tráfico del visor.
- Presupuesto de US$15/mes: verificar límites, precios y política de inactividad antes de contratar/publicar; no asumir que el tamaño de almacenamiento garantiza bajo consumo de transferencia. No se contratan servicios en este plan.
- Sesiones abandonadas: bloqueo con vencimiento y validación transaccional.
- Actualización de manuales: versionar fuentes y conservar instantáneas en listas.
- Dependencia de servicios gratuitos: respaldos externos y procedimiento probado; acordar aumento de presupuesto o alternativa antes de exceder límites.

## 9. Criterios de entrega final

1. Los dos manuales se consultan con su estructura y sus filas de origen contabilizadas.
2. Solo usuarios habilitados acceden a datos y documentos.
3. Se encuentra una pieza por N/P o descripción y se abre la página física correcta.
4. Se crea una lista con piezas de ambos manuales y cantidades independientes del catálogo.
5. Otro usuario ve y edita una lista existente cuando está libre.
6. Solo una sesión modifica cada lista y el bloqueo se recupera tras interrupciones.
7. La exportación representa los datos guardados y conserva los identificadores como texto.
8. El flujo se valida con 5–10 sesiones representativas, errores visibles y resultados documentados.
9. Se entregan código, scripts, migraciones, documentación y recuperación comprobada.

## 10. Primer bloque ejecutable

Completar E1: producir un informe reproducible del perfilado, revisar todos los tipos de filas especiales y decidir la correspondencia de las 349 entradas BTI con secciones/páginas. Después, generar el modelo y las migraciones de E2/E3. El desarrollo parte de los datos reales; no se reconstruyen los manuales mediante OCR ni se vuelven a digitalizar.
