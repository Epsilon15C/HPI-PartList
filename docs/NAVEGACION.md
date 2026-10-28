# Navegación por páginas

La aplicación sigue siendo una SPA React. React Router asocia cada pantalla con una URL; las bases, UUID y códigos LISREP conservan su estructura y contenido.

## Rutas

- `/`: redirige a manuales.
- `/manuales`: biblioteca con búsqueda, filtros y paginación; no carga las piezas hasta seleccionar un manual.
- `/manuales/:manualId`: consulta del manual identificado por su UUID.
- `/listas`: listado compartido de solicitudes.
- `/listas/:codigo`: consulta de una lista por su código LISREP, sin adquirir permiso de edición.
- `/listas/:codigo/editar`: revisión y edición; requiere adquirir o recuperar un permiso válido.
- `/listas/:codigo/agregar`: catálogo para agregar piezas a esa lista, con el mismo permiso de edición que la revisión.

El código visible es, por ejemplo, `LISREP0010`. La relación con ítems y bloqueos sigue utilizando el UUID interno. Cambiar el nombre no modifica la URL de la solicitud.

## Parámetros de consulta

- `q`: búsqueda en el manual o listado correspondiente.
- `marca`, `clase`, `tipo`, `modelo`: filtros combinables de la biblioteca de manuales. Su búsqueda `q` consulta identificación del documento; en el catálogo, `q` consulta piezas.
- `grupo`: identificador del subgrupo del catálogo.
- `principal`: identificador del grupo principal. Los enlaces anteriores con solo `grupo` siguen funcionando y permiten reconstruir su grupo principal.
- `pagina`: página de resultados, basada en 1; por defecto 1.
- `tamano`: 10, 20 o 40; por defecto 10.
- `manual`: manual seleccionado cuando el catálogo está dentro de una solicitud (`/agregar`).

Ejemplo: `/listas/LISREP0010/agregar?manual=<UUID>&q=gear&pagina=2&tamano=20`.

La biblioteca muestra bloques de 10, 20 o 40 manuales y conserva sus filtros al volver desde una consulta. La consulta presenta únicamente el manual seleccionado, su identificación y sus piezas. Cambiar manual abre un selector con la misma búsqueda y filtros; dentro de una lista mantiene el borrador y el permiso de edición. Crear una lista desde la biblioteca permite elegir primero el manual mediante ese selector.

Los cambios de pantalla agregan entradas al historial. Los ajustes de búsqueda, filtros y paginación reemplazan los parámetros de la entrada actual para no crear un paso de historial por cada tecla. Al cambiar de actividad durante la sesión se recuerda la búsqueda de cada pantalla. Recargar o compartir una URL reconstruye el contexto que contiene esa URL; no recupera borradores que no llegaron a guardarse.

## Guardado y permisos

- Agregar y revisar la misma lista comparten el borrador y el permiso; alternar entre esas rutas no lo libera.
- Salir a otra lista, al listado o a otra pantalla pasa por el mismo bloqueo de navegación, incluidos Atrás/Adelante y enlaces internos.
- Con cambios pendientes se ofrecen Guardar y salir, Seguir editando y Descartar cambios. Si falla el guardado, no cambia la ruta y se conserva el borrador.
- El permiso propio se libera antes de completar la salida. Si falla la liberación, se conserva la pantalla y se muestra el error.
- Una recarga vuelve a cargar la versión guardada y valida el permiso en PostgreSQL. Para recuperar la misma sesión en esa pestaña se conserva únicamente un identificador opaco de sesión en `sessionStorage`, separado por usuario. No se guardan allí los ítems ni el token de edición.
- Una pestaña/documento nuevo genera una sesión diferente, incluso si heredó almacenamiento del abridor. No puede editar una lista que ya esté ocupada. Si el almacenamiento de sesión no está disponible, una recarga puede requerir esperar el vencimiento del permiso anterior.
- Al abrir directamente una ruta de edición ocupada, se ofrece consultar la lista, reintentar o volver al listado. Una lectura nunca adquiere el permiso.
- Una solicitud de adquisición cancelada por una navegación se libera al completarse; las adquisiciones se serializan para evitar que una respuesta atrasada libere una sesión posterior.

## Errores y despliegue

Se muestran estados propios para carga, manual inexistente, solicitud eliminada/no accesible, fallo de lectura, permiso ocupado y ruta desconocida. El enlace con el código en el listado abre la consulta y admite apertura en otra pestaña.

Vite permite abrir las rutas directamente en desarrollo. `public/_redirects`, copiado a `dist/`, configura el fallback SPA para Cloudflare Pages. Al usar otro alojamiento hay que configurar el equivalente: servir `index.html` para rutas de aplicación que no correspondan a archivos estáticos existentes.

La comprobación local usa identidades de prueba. Antes de publicar debe verificarse también el inicio de sesión real, la apertura de enlaces protegidos y las políticas RLS en Supabase.

## Organización del código

- `src/router.tsx`: árbol de rutas y redirección inicial.
- `src/routing.ts`: interpretación de rutas, parámetros y sesión de edición por pestaña.
- `src/App.tsx`: diseño común y coordinación de datos, guardado y permisos.
- `src/workspace-context.ts`: contrato compartido con las páginas.
- `src/pages/ManualsPage.tsx`: catálogo y selección de piezas.
- `src/pages/ManualLibraryPage.tsx`: biblioteca y filtros en URL.
- `src/ManualLibrary.tsx` y `src/ManualPicker.tsx`: resultados paginados y selector compartido.
- `src/pages/ListsPage.tsx`: solicitudes y búsqueda.
- `src/pages/QuotePage.tsx`: consulta/revisión y agregado dentro de una solicitud.
- `src/pages/NotFoundPage.tsx`: ruta desconocida.

Fuentes técnicas: [rutas de React Router](https://reactrouter.com/start/declarative/routing) y [bloqueo de navegación](https://reactrouter.com/how-to/navigation-blocking).

## Selectores del catálogo

La tabla muestra Grupo principal antes de Subgrupo cuando el manual tiene grupos y está seleccionado Todos los grupos. Al filtrar por un grupo oculta esa columna para evitar repetir el contexto del selector. Los manuales sin grupos no la muestran. El detalle de cada pieza incluye su grupo principal cuando existe, independientemente del filtro seleccionado.

Grupo principal y Subgrupo permiten escribir para filtrar opciones. El primero aparece solo cuando el manual tiene grupos. Seleccionar un grupo muestra piezas de sus secciones y limita las opciones de subgrupo. Cambiarlo limpia el subgrupo y vuelve a la primera página. Desde Todos los grupos se puede buscar directamente un subgrupo por título, grupo de origen o página PDF; seleccionarlo establece también su grupo principal. Las entradas repetidas mantienen sus UUID y se distinguen por sus páginas. Escribir filtra opciones; confirmar aplica el filtro a la tabla, combinado con la búsqueda general de piezas. Los selectores admiten flechas, Enter, Escape y Tab. Cambiar de manual limpia ambos filtros.
