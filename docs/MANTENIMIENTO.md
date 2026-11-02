# Mantenimiento de HPI PartList

Esta guía corresponde a v1.0.0. Su alcance es el uso interno de la empresa, con listas compartidas y cuentas habilitadas. La publicación del frontend y la administración de datos son operaciones distintas.

## Entornos

**Desarrollo:** `npm run dev`, http://127.0.0.1:5173, PGlite en `data/local-postgres/`, identidades Ana/Luis y PDF originales locales. Las pruebas de base de datos usan PGlite desechable en memoria; las de navegador crean listas en la base local persistente. No guardar allí datos de trabajo que se deban conservar.

**Producción:** https://hpi-partlist.pages.dev, proyecto Supabase `ohfeqvptgxgxqpwrlose`, Auth real, RLS y bucket privado `manuals`. `.env.pilot` permite compilar o diagnosticar contra ese proyecto desde el equipo; no significa que los datos remotos sean desechables. No existe staging remoto independiente.

Antes de ejecutar pruebas de navegador se comprueba que la URL es loopback y que el adaptador local rechaza peticiones sin identidad y acepta la identidad de prueba. Si no se detecta el adaptador, las pruebas se cancelan. No cambiar esta comprobación para apuntarlas a producción.

## Cambiar el frontend

1. Trabajar en una rama y revisar los archivos modificados.
2. Generar los datos locales si no existen y preparar el paquete con `npm run catalog:prepare`.
3. Ejecutar `npm run release:check`; después ejecutar `npm run test:browser` con el servidor local activo en otra terminal.
4. Hacer merge a `main` cuando los resultados sean correctos. Cloudflare despliega el frontend; comprobar el commit publicado y las rutas después.

No crear un despliegue manual en el antiguo proyecto `partes-piloto`. No se ha configurado GitHub Actions para ejecutar toda la batería automáticamente. El comando de compilación de Cloudflare está descrito en [PUBLICACION_CLOUDFLARE.md](PUBLICACION_CLOUDFLARE.md).

## Modificar el esquema

Crear una migración nueva en `supabase/migrations/`. Nunca modificar una ya aplicada ni borrar el historial de migraciones para omitir una discrepancia. LF/CRLF se normalizan para la comparación; los cambios reales siguen rechazándose.

Revisar la migración en local, su compatibilidad con listas existentes, los permisos de lectura/escritura y el plan de recuperación antes de aplicarla remotamente. El merge a `main` no aplica SQL. Una actualización del frontend que dependa de columnas nuevas requiere coordinar primero la migración correspondiente.

## Agregar un manual DANA

1. Conservar PDF, SQLite y TXT originales. Los siete campos del TXT identifican el documento; los datos del ejemplo de un mensaje no reemplazan el contenido real del TXT.
2. Colocar un lote deliberado de manuales en una carpeta. No ejecutar scripts de extracción que se encuentren allí como parte de la importación.
3. Preparar un lote privado nuevo, con una carpeta de salida distinta por operación:

```powershell
python scripts/import_manuals.py --dana-folder "C:/ruta/carpeta_del_lote" --output data/importaciones/LOTE/generated --report data/importaciones/LOTE/AUDITORIA.md
```

4. Revisar la auditoría, conteos, identificación, duplicados/versiones, clasificaciones especiales y correspondencia de páginas. Si el esquema SQLite no es compatible, adaptar y probar el importador; no inventar relaciones de grupo/subgrupo.
5. Probar el seed del lote en una base desechable y repetirlo para comprobar idempotencia. Verificar que listas y perfiles preexistentes no cambien.
6. Guardar un respaldo del alcance afectado en Supabase y comprobar el proyecto de destino. Las operaciones remotas de este repositorio se han registrado en `data/dana-import/` y `data/import-32000-si/`; esas carpetas son privadas, no scripts genéricos que se deban ejecutar ciegamente.
7. Subir cada PDF al bucket privado `manuals` con el `pdf_path` exacto generado. Descargarlo y comprobar su SHA-256 antes de activar datos que dependan del archivo.
8. Aplicar exclusivamente el seed del lote revisado, dentro de su transacción. Comparar cada fila nueva y comprobar que los otros catálogos/listas/perfiles no cambiaron.
9. Registrar las fuentes aprobadas en `sources.local.json` y `sources.pilot.local.json`. Regenerar `data/generated` y el paquete de catálogos; ambos manifiestos son privados. Reiniciar Vite para recargar el catálogo local y comprobar el manual en la interfaz.

Una carga de datos no necesita un despliegue de Cloudflare. El seed utiliza claves estables y activa versiones por código: no cambiar el código de un manual existente sin evaluar si se trata de una sustitución o de otro documento.

## Retirar un manual

Consultar primero las referencias desde `quotation_list_items` a `part_occurrences`. Una lista guarda una copia de N/P/descripción, pero también una relación obligatoria con el repuesto de origen. No forzar una eliminación en cascada ni borrar listas para retirar un manual.

Si no hay referencias, respaldar las filas y PDF, eliminar en una transacción protegida las páginas, piezas, datos auxiliares, secciones y manual, y retirar después el PDF mediante la API de Storage. Si se usa en listas, conservar los datos históricos y definir su retirada de la biblioteca. El estado `is_current` representa la versión vigente y no es un sistema general de archivado.

Retirar también las fuentes activas y regenerar los paquetes para que el documento no se reincorpore en una carga posterior. Las instrucciones específicas y la evidencia del retiro anterior están en [RETIRO_CATALOGO_DANA.md](RETIRO_CATALOGO_DANA.md). No reutilizar sus UUID ni su SQL para otro manual.

## PDF parcial de BTI y actualización futura

**Aceptado para v1.0:** catálogo completo asociado al documento de 722 páginas; PDF remoto disponible solo en páginas 1–400. Las referencias posteriores muestran un aviso. No es un error de integridad del catálogo y no impide usar sus repuestos o exportar listas, pero no permite verificar visualmente esas páginas desde la nube.

Cuando se apruebe la ampliación del servicio:

1. Obtener el PDF completo y comprobar las 722 páginas, el orden y la legibilidad, incluyendo muestras de referencias existentes.
2. Conservar el PDF parcial y su ruta mientras haya listas que referencien esa versión.
3. En `sources.pilot.local.json`, quitar `demo_pdf` y configurar `pdf` con el documento completo. Mantener el código y los SQLite correspondientes.
4. Ejecutar `npm run catalog:prepare` y `npm run catalog:verify`; revisar hashes, cambios de versión/UUID y rutas. El hash del PDF participa en los identificadores: no sustituir silenciosamente un PDF bajo la ruta de una versión anterior.
5. Validar el límite de carga del servicio y del bucket vigente antes de subir. El empaquetador actual usa un umbral conservador fijo de 50.000.000 bytes: revisarlo explícitamente para el plan y bucket nuevos, sin omitir comprobaciones de integridad. Un cambio de plan no modifica por sí solo ese umbral del script.
6. Subir y verificar el archivo nuevo, aplicar el lote aprobado y comprobar la activación de la versión completa y las listas históricas. No borrar versiones/PDF antiguos que sigan referenciados.
7. Actualizar la documentación de la limitación después de verificar el resultado.

## Respaldo y recuperación: alcance actual

Por decisión del responsable, la v1.0 mantiene las fuentes y paquetes locales para reconstruir el **catálogo**; la política de backups automáticos y la prueba de restauración completa se difieren hasta la ampliación de Supabase. Conservar SQLite, TXT, PDF originales, manifiestos privados y paquetes fuera de `dist/`. Un archivo ignorado por Git sigue necesitando una copia independiente si se quiere proteger frente a pérdida del equipo.

**La base local no se sincroniza con Supabase y no respalda las listas ni las cuentas reales.** Tampoco hay una copia automática periódica de esos datos configurada por esta entrega. Riesgo pendiente: las listas creadas después de un respaldo remoto puntual podrían perderse si se pierde la base de producción. Exportar una lista a Excel conserva una copia de consulta, pero no es un mecanismo de restauración de UUID, permisos, cuentas o relaciones.

Las capturas antes/después de las importaciones son respaldos puntuales del alcance consultado, no una política de recuperación completa. No sobrescribir el servicio real con la base local ni ejecutar `db reset` para recuperar un catálogo.

Para reconstruir un catálogo en un entorno vacío: aplicar las migraciones en orden, cargar el seed privado de la versión seleccionada, subir sus PDF con las rutas exactas, verificar conteos/hashes y comprobar accesos. Este procedimiento se prueba en PGlite para datos y contratos simulados; no se ha certificado una restauración completa de Auth/Storage/producción.

Al ampliar el servicio, definir frecuencia/retención, responsable, ubicación de las copias y una restauración en un entorno separado. Los backups de base de datos de Supabase no incluyen los archivos de Storage: conservar además un procedimiento para recuperar los PDF. Referencia: [backups de Supabase](https://supabase.com/docs/guides/platform/backups).

## Cuentas e incidencias

Gestionar altas, nombre visible y bajas mediante [CUENTAS_PILOTO.md](CUENTAS_PILOTO.md). Deshabilitar perfiles para retirar acceso conservando historial. Todos los usuarios habilitados comparten privilegios sobre las listas en esta versión.

Si una lista está bloqueada, terminar la edición en la sesión original o esperar el vencimiento del permiso; no modificar los tokens ni borrar filas de bloqueo por rutina. Si falla el guardado, conservar el borrador en pantalla y revisar el error antes de salir. Si una página PDF no abre, distinguir la limitación aceptada de BTI de un objeto ausente o un error de acceso.

Registrar fecha, URL, pasos y mensaje del problema, evitando incluir contraseñas o tokens. Comprobar primero en local; cualquier diagnóstico con datos reales debe hacerse deliberadamente y con alcance limitado.
