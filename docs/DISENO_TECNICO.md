# Diseño técnico inicial

## Decisiones confirmadas

- Acceso por internet para una empresa; 5–10 usuarios, sin roles diferenciados.
- Catálogo común y listas compartidas. `created_by` es trazabilidad, no propiedad privada.
- Cada lista tiene un código automático permanente `LISREP0001`, separado de su nombre y de su UUID interno. La secuencia es común a todos los usuarios, no se reinicia cada año y no reutiliza números al eliminar. Reintentos o transacciones fallidas pueden dejar saltos. Después de `LISREP9999` continúa `LISREP10000` sin truncar. Renombrar conserva el código; duplicar asigna uno nuevo.
- Solo una sesión puede editar una lista; la consulta y exportación no requieren bloqueo.
- No hay sincronización ni uso sin conexión.
- El uso principal es en PC. La tabla prioriza densidad y comparación por columnas; en móvil conserva desplazamiento horizontal.
- Los manuales se incorporan mediante scripts. Se preservan las fuentes originales.

## Modelo implementado

```mermaid
erDiagram
  MANUALS ||--o{ SECTIONS : contiene
  SECTIONS o|--o{ SECTIONS : organiza
  SECTIONS ||--o{ SECTION_PAGES : referencia
  SECTIONS ||--o{ PART_OCCURRENCES : documenta
  MANUALS ||--o{ MANUAL_SUPPLEMENTARY_DATA : preserva
  QUOTATION_LISTS ||--o{ QUOTATION_LIST_ITEMS : contiene
  PART_OCCURRENCES ||--o{ QUOTATION_LIST_ITEMS : origina
  QUOTATION_LISTS ||--o| LIST_EDIT_LEASES : controla
  PROFILES ||--o{ LIST_EDIT_LEASES : adquiere
```

Las claves de apariciones y secciones son UUID deterministas de manual, versión y clave de origen. La versión incorpora hashes de SQLite y PDF y versión del adaptador. Al cambiar una fuente se genera otra versión; las listas anteriores conservan sus referencias y copias de datos. Solo una versión por código de manual queda vigente, sin borrar versiones históricas.

BTI: grupo principal → entrada del índice identificada por su ID/página → apariciones. Se conservan las 349 entradas del índice, incluidas continuaciones y repeticiones. En el selector se muestra el contexto del grupo y el orden de la entrada. No se pretende inferir automáticamente una jerarquía adicional de conjuntos que no está expresada de forma inequívoca en la base.

Dana: subgrupo → apariciones; `section_pages` conserva sus páginas múltiples. Metadatos del manual, recomendaciones de stock y especificaciones de bridas se preservan en JSON estructurado sin una pantalla especializada inicial.

Una aparición no equivale a un producto único: dos ocurrencias con el mismo N/P no se fusionan. Las filas REF, NOTE, N.S.S., sin N/P o no aplicables permanecen en la consulta con su clasificación.

## Flujo de interfaz implementado

1. Entrada local de prueba o inicio de sesión Supabase según configuración.
2. Manuales: seleccionar manual, filtrar por subgrupo o buscar en el manual activo.
3. Ver la página PDF de una fila, incluidas filas informativas.
4. Crear una lista o abrir una lista compartida en edición.
5. Agregar piezas y ajustar cantidad; el original permanece intacto.
6. Revisar en panel lateral, guardar y exportar.
7. Cerrar edición para liberar el permiso.

La pantalla de listas permite consulta, edición, duplicación, exportación y eliminación. El borrado se inicia desde el listado o el editor y requiere confirmar en un modal que identifica la lista y advierte que también se borran sus ítems. Cancelar o pulsar Escape conserva los datos. Al confirmar desde el listado se obtiene primero el bloqueo; si otra sesión está editando se rechaza el borrado. El modal bloquea nuevos envíos mientras la eliminación está en curso.

La tabla de consulta separa posición, N/P, descripción, subgrupo, cantidad del manual, PDF, cantidad solicitada y agregado. Descripción y subgrupo muestran hasta dos líneas; un detalle desplegable accesible conserva el texto completo, notas, estado y referencias de página. Las dos columnas de operación permanecen visibles durante el desplazamiento horizontal.

El catálogo, las solicitudes guardadas y los ítems de una lista se muestran en páginas de 10 registros por defecto, con opciones de 20 y 40. Cambiar el tamaño vuelve a la primera página conservando filtros. En las listas, solo se pagina la presentación: guardado y exportación utilizan todos los ítems, incluidas las páginas no visibles.

El Excel exportado incluye las columnas Ítem, N/P, Descripción, Cantidad, Unidad, Observaciones y Categoría, en ese orden. Las celdas de categoría muestran el nombre y el color de su selección; sin selección muestran “Sin categoría”, sin relleno. El título conserva el código y nombre de la lista. Manual y página PDF permanecen en los datos de la aplicación, pero se omiten del archivo exportado.

Cada lista admite una OT opcional, visible antes de Referencia / equipo en el editor y guardada con el resto del encabezado. Las listas anteriores comienzan con OT vacía; duplicar conserva su valor. La OT se muestra al consultar la lista y no se incluye en el Excel.

Cada ítem admite una categoría opcional: ORIGINAL (amarillo fluorescente), ALTERNATIVO (verde claro), TRABAJO TERCERO (anaranjado fluorescente), COMPRA LOCAL (celeste) y TRABAJO INTERNO (rosado fluorescente). Se selecciona después de agregar la pieza y se guarda con el mismo bloqueo y revisión de la lista. La consulta muestra una etiqueta de color; duplicar conserva la categoría. Los ítems anteriores y nuevos comienzan sin categoría. La categoría se exporta con su color a Excel.

Las apariciones se ordenan antes de paginar por página del PDF y posición natural (`1`, `1A`, `2`, … `10`), con el orden del registro de origen como desempate. Las posiciones vacías quedan al final de su página. Las claves de orden son columnas calculadas: no cambian los textos ni los identificadores originales. El modo local y Supabase usan el mismo criterio.

## Contratos RPC implementados

- `create_quotation_list(p_id, p_title)`: crear con UUID del cliente para evitar duplicados por reintento.
- `acquire_list_lease(p_list, p_session)`: devuelve permiso, token privado y revisión; si está ocupada devuelve editor y vencimiento sin revelar token.
- `renew_list_lease(p_list, p_session, p_token)`: renueva únicamente un permiso válido.
- `release_list_lease(p_list, p_session, p_token)`: libera solo el permiso correspondiente; una liberación atrasada no afecta al siguiente editor.
- `save_quotation_list(p_list, p_session, p_token, p_revision, p_title, p_reference, p_notes, p_items)`: reemplazo transaccional del contenido, con control de revisión y copias de datos generadas en el servidor.
- `delete_quotation_list(p_list, p_session, p_token)`: borrado con bloqueo vigente.
- `export_quotation_list(p_list)`: instantánea coherente del encabezado y los ítems guardados, producida en una sola consulta.

Cada ítem de guardado contiene `id`, `occurrence_id`, `quantity` y `notes`. El servidor no confía en N/P ni descripción enviados por el cliente: toma esos campos del catálogo para ítems nuevos y preserva la copia para ítems existentes.

Adquisición, renovación, liberación y guardado usan la fila de la lista como mutex con `FOR UPDATE`. La vigencia inicial es 120 s, con renovación cada 30 s. Un vencimiento entrega un token nuevo; el editor anterior no puede sobrescribir. Una falla de renovación bloquea el formulario y mantiene el borrador visible. Para volver a editar hay que cerrar el borrador y abrir la lista otra vez; no hay recuperación automática del borrador al recargar.

El guardado de la lista completa reduce operaciones separadas en una primera versión de listas pequeñas. Si una respuesta se pierde después del commit, el reintento con revisión antigua se rechaza; el usuario debe recargar/revisar el contenido. No se crea una segunda pieza silenciosamente.

## Seguridad

RLS habilitada y permisos explícitos. Usuarios anónimos no tienen acceso a tablas; perfiles no habilitados no leen el catálogo ni ejecutan operaciones de listas. Un usuario habilitado no escribe tablas directamente ni habilita perfiles. El catálogo se carga como propietario. Tokens de bloqueo no son consultables mediante tablas públicas.

Las funciones con privilegios de propietario fijan `search_path` vacío, califican tablas por esquema y comprueban identidad/habilitación. Las escrituras requieren además sesión, token y revisión. Solo las funciones RPC necesarias se conceden a `authenticated`; helpers privados no son endpoints de aplicación.

Los PDF se guardan en Storage privado. La aplicación pide una URL firmada al abrir el visor. En local se leen archivos del manifiesto autorizado, con soporte HTTP Range; nunca una ruta arbitraria proporcionada en la URL.

## Límites explícitos de esta versión local

- Búsqueda por código/descripción dentro del manual activo; búsqueda global entre manuales pendiente.
- Navegación inicial con selector de grupo/subgrupo; un árbol visual expandible queda pendiente de revisión de experiencia.
- Tailwind y componentes React propios; aún no se incorporó el catálogo de componentes shadcn/ui.
- Historial: creador, último editor y revisión; no hay auditoría completa de cada cambio.
- La duplicación revalida la condición cotizable del origen. Si una clasificación cambia entre versiones futuras, deberá revisarse ese caso antes de importar cambios.
- El entorno local simula contratos de Auth y Storage; su validación no certifica el comportamiento de esos servicios reales.
- No se ha completado una prueba de carga de 5–10 usuarios en nube ni una restauración de respaldo.
