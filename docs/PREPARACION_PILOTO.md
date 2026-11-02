# Paquete privado de catálogos (nombre histórico: piloto)

Guía técnica del paquete. Para la operación actual de producción consultar [MANTENIMIENTO.md](MANTENIMIENTO.md) y [PUBLICACION_CLOUDFLARE.md](PUBLICACION_CLOUDFLARE.md). Las secciones sobre creación y carga inicial se conservan como referencia del arranque, no como tareas pendientes ni instrucciones para reiniciar el proyecto existente. Los comandos `catalog:prepare` y `catalog:verify` son los nombres vigentes; los alias `pilot:*` siguen funcionando.

Esta etapa prepara y comprueba archivos sin conectarse a Supabase, crear usuarios, publicar la web o modificar `data/local-postgres`. Los SQLite y PDF originales se abren solo para lectura. El paquete contiene únicamente catálogos; no traslada cuentas simuladas, listas locales ni tokens de edición.

## Generar y verificar

Desde la raíz del proyecto, con Node/Python y las dependencias ya instaladas:

```powershell
npm run pilot:prepare
npm run pilot:verify
```

La primera ejecución crea `sources.pilot.local.json` a partir de `sources.local.json`. Las siguientes respetan ese archivo para conservar la elección de PDF del piloto. Ambos manifiestos son privados y están ignorados por Git. La preparación genera sus propios datos en `data/pilot/generated`; no sobrescribe `data/generated` ni cambia los archivos usados por el servidor local.

En `data/pilot/` quedan:

- `migrations/`: copia de las migraciones originales en orden, con huellas registradas. Es una referencia para la carga; no editar migraciones ya aplicadas.
- `catalog-seed.sql`: importación transaccional de los catálogos, para aplicar como propietario después de las migraciones.
- `upload-manifest.json`: PDF de origen, tamaño, huella, páginas, bucket privado y ruta exacta de cada objeto.
- `manifest.json`: conteos esperados, huellas de archivos, advertencias y pendientes de tamaño.
- `AUDITORIA_DATOS.md` y `generated/audit.json`: resultados de la auditoría de las fuentes del piloto.
- `validation.json`: resultado de aplicar todas las migraciones en orden y repetir el seed en PostgreSQL embebido en memoria.
- `LEEME.md`: instrucciones breves del paquete.

El paquete contiene datos de la empresa y rutas de este equipo. No subirlo a Git, a un sitio público ni dentro de `dist/`. No incluye un respaldo de listas locales: estas permanecen en su base actual.

## Demostración aprobada con PDF parcial

Para la presentación se conserva el catálogo completo del BTI (722 páginas lógicas, 4.145 registros) y se utiliza el PDF parcial de las primeras 400 páginas. En `sources.pilot.local.json`, `pdf` sigue apuntando al documento original completo y `demo_pdf` apunta al archivo parcial. No sustituir `pdf` por el archivo de 400 páginas: esa configuración seguiría fallando la validación normal de referencias.

El importador comprueba el prefijo mediante texto extraíble y dimensiones por página. Esta comprobación no sustituye una revisión visual de despieces. El catálogo se valida contra las 722 páginas originales y se compara con el catálogo local para asegurar que ningún repuesto haya sido eliminado o alterado. La falta de páginas posteriores a la 400 se registra como advertencia intencional de demostración, sin impedir la carga del paquete.

La migración `202610280010_demo_pdf.sql` añade `pdf_available_page_count`: para BTI vale 400, mientras que `pdf_page_count` conserva 722. El hash y la ruta de Storage corresponden al PDF parcial real. La aplicación muestra el aviso de demostración en la biblioteca, el catálogo y el visor. Un enlace posterior a la página 400 muestra un mensaje y permite ir a la última página disponible; no intenta solicitar una página inexistente al lector PDF. Todas las piezas siguen disponibles para listas y exportación.

Esta configuración solo afecta al paquete del piloto. El servidor local normal sigue usando el catálogo y el PDF originales. Las pruebas de navegador simulan los metadatos del piloto y cargan el PDF parcial real para comprobar la página 400 y los enlaces posteriores. Para presentar la demo con Supabase es necesario aplicar las diez migraciones, importar el paquete nuevo y subir el PDF parcial a su `objectPath` exacto.

Cuando se disponga del PDF completo para la nube, quitar `demo_pdf`, configurar `pdf` con el documento completo y regenerar/verificar. Se crea o activa su versión correspondiente; las listas anteriores conservan sus relaciones con la versión demo. El aviso se oculta en manuales sin una limitación de páginas.

## PDF completo optimizado, si se usa en lugar de la demostración

1. Conservar el original y guardar el optimizado como un archivo separado. Para Free utilizamos un límite conservador de 50.000.000 bytes por archivo.
2. Mantener las 722 páginas físicas del BTI en el mismo orden, incluidas portadas y páginas vacías. No juntar, dividir, eliminar ni reordenar páginas: las piezas están vinculadas a números de página físicos.
3. Revisar que números de parte y despieces sigan siendo legibles. Igualar el número de páginas no demuestra por sí solo que el contenido o el orden sean correctos.
4. Cambiar únicamente la ruta `pdf` del BTI en `sources.pilot.local.json` por la copia optimizada. No cambiar `sources.local.json`, el código del manual ni los SQLite.
5. Ejecutar nuevamente `pilot:prepare` y `pilot:verify`. Comprobar `readyForFreeUpload: true` y revisar la auditoría. Antes de cargar, comparar muestras de páginas originales y optimizadas; la revisión visual queda pendiente hasta disponer del archivo.

El hash del PDF forma parte de la versión del catálogo. Al optimizarlo cambian el UUID de esa versión, los UUID derivados y la ruta de Storage. Es intencional: el catálogo local anterior y sus listas mantienen sus relaciones. Se debe cargar el seed nuevo y el PDF nuevo en la ruta nueva; no sustituir un PDF bajo una ruta de una versión anterior. Hasta recibir la copia optimizada el paquete se marca `pending_pdf`, aunque sus verificaciones SQL pasen.

## Configuración lista para el paso siguiente

La plantilla `.env.pilot.example` contiene solo `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`, sin valores. Cuando exista el proyecto se copiará a `.env.pilot` y se completará en el equipo. No usar una clave `secret` o `service_role` en ninguna variable `VITE_*`.

El modo piloto de Vite se ejecutará con `npm run dev -- --mode pilot`, después de completar ambas variables; el modo local normal puede seguir usando su configuración actual. **Una plantilla vacía no conecta con Supabase**: no debe interpretarse el acceso simulado como validación del piloto. Para compilar la interfaz del piloto se usará `npm run build -- --mode pilot`.

La aplicación ya incluye fallback de rutas para Cloudflare Pages en `public/_redirects`. La publicación del frontend, las cuentas y la configuración de Auth pertenecen a etapas posteriores.

## Orden de carga futuro

1. Crear un proyecto piloto vacío y configurar acceso autorizado.
2. Aplicar `supabase/migrations/` cronológicamente usando un único mecanismo con historial de migraciones, preferentemente la CLI de Supabase. Las copias del paquete sirven para comprobar que se cargó el mismo contenido; no mezclar cargas manuales y CLI sin reconciliar su historial.
3. Aplicar el `catalog-seed.sql` del paquete final como propietario. No ejecutar `db reset` sobre un proyecto con datos que deban conservarse.
4. Subir los PDF finales al bucket **privado** `manuals` según `objectPath` del manifiesto, sin prefijos adicionales.
5. Configurar cuentas reales, perfiles habilitados y variables del piloto. Comprobar consultas, búsqueda, PDF, bloqueo y exportación con dos usuarios reales.

## Qué demuestra la validación local

La comprobación verifica orden de las migraciones, reimportación sin duplicados, conteos del catálogo, RLS habilitada, denegación de lecturas anónimas y escrituras directas, permisos de las funciones RPC y bucket privado. También verifica que no se incluyan cuentas ni listas de prueba y que los archivos/PDF no hayan cambiado desde la generación.

PGlite utiliza contratos simulados de Auth y Storage; `realSupabaseTested` permanece en `false`. No demuestra aún inicio de sesión real, enlaces firmados, acceso desde internet, concurrencia multiconexión ni restauración de respaldos. Esas pruebas se harán después de crear el proyecto.

Referencias: [migraciones de Supabase](https://supabase.com/docs/guides/deployment/database-migrations) y [límites por archivo de Storage](https://supabase.com/docs/guides/storage/uploads/file-limits).

## Carga del catálogo por CLI

La API administrativa puede rechazar el seed completo con HTTP 413 por tamaño. Se utiliza la conexión PostgreSQL de `db push --include-seed`, configurada en `supabase/config.toml` para leer únicamente `../data/pilot/catalog-seed.sql`. El archivo agrupa hasta 250 filas por INSERT para reducir viajes de red; sigue siendo transaccional y no incluye usuarios ni listas locales. La validación local compara también todo el contenido de las apariciones después de cargarlo.

Después de verificar el proyecto vinculado y revisar las migraciones, la carga autorizada se realiza con:

```powershell
npx supabase db push --linked --skip-vault --yes
npx supabase db push --linked --include-seed --skip-vault --yes
```

El primer comando aplica solo las migraciones pendientes; el segundo aplica también el seed privado. No cambiar el proyecto vinculado ni ejecutar estos comandos sobre otro entorno sin revisar antes su destino. `config push` no es necesario para esta carga. El seed repetido conserva las mismas apariciones y no duplica el catálogo. Las migraciones y el seed no suben los archivos PDF a Storage ni crean las cuentas de la aplicación.
