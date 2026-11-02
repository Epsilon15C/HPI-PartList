# Incorporación de manuales DANA SPICER

## Importación realizada el 30 de octubre de 2026

Se incorporan 18 manuales nuevos: 3 convertidores, 11 ejes y 4 transmisiones. El lote contiene 3.528 apariciones de repuestos, 174 subgrupos y 18 PDF completos (29.058.707 bytes). Junto con los dos manuales originales, el catálogo contiene 20 manuales y 8.075 apariciones.

Los archivos originales no se modifican. Los TXT aportan marca, clase, tipo, modelo, N/P, documento y edición. Los códigos conservan ceros y separadores; los valores ausentes como `-` o `.-` se guardan como nulos. Las dos ediciones de un mismo convertidor son manuales distintos.

## Adaptadores

- `dana_converter`: tablas `partes`/`subgrupos` con `id_subgrupo`, `numero_parte` y `pagina_pdf`. Las tablas adicionales son opcionales y se conservan.
- `dana_component`: ejes y transmisiones con `codigo_subgrupo`, `part_number`, `qty` y `pagina_tabla`. Admite índices con códigos explícitos o con rangos de páginas.
- Los adaptadores anteriores `bti` y `dana` mantienen sus identificadores y contenido.

Se conserva cada fila original en `source_data`, incluidas traducciones, stock, ensamblajes y referencias a ilustraciones. El campo visible Descripción conserva la descripción principal del origen; no se reemplaza automáticamente por una traducción. Los registros marcados como no usados se clasifican como no aplicables. La cantidad solicitada sigue siendo independiente de la cantidad del manual.

Las páginas de las piezas enlazan a la tabla indicada por SQLite. El índice conserva también las páginas declaradas sin filas, con una advertencia de auditoría. En este lote se revisó visualmente una continuación vacía; no se infirieron ni eliminaron repuestos.

## Preparación reproducible

Desde la raíz del proyecto, con Python y PyMuPDF disponibles:

```powershell
python scripts/import_manuals.py --dana-folder "RUTA_DE_LA_CARPETA_DANA" --output data/dana-import/generated --report data/dana-import/AUDITORIA.md
```

Cada PDF requiere un TXT con el mismo nombre base y un SQLite asociado. Se acepta la diferencia de prefijo Converter/convertidor. Si una asociación es ambigua o falta un archivo, la preparación se detiene. Los archivos `Thumbs.db` de Windows se excluyen.

La preparación genera fuentes privadas, catálogo normalizado, auditoría y un seed transaccional. No escribe en Supabase. Revisar la auditoría antes de usar el seed. El resultado completo permanece en `data/`, excluido de Git y de la publicación web.

Las fuentes nuevas se registraron también en `sources.local.json` y `sources.pilot.local.json`, conservando las fuentes anteriores y el PDF de demostración de BTI. Se regeneraron el catálogo local y el paquete del piloto de 20 manuales.

## Carga a Supabase

Para esta incorporación se preparó un directorio CLI privado en `data/dana-import/runner/`, vinculado al mismo proyecto y con las diez migraciones existentes. Su configuración de seed apunta exclusivamente al lote nuevo. No contiene cambios de esquema ni configuración de Auth.

1. Obtener un respaldo privado y los conteos del catálogo/listas antes de cargar.
2. Validar el seed repetido en PostgreSQL local y conservar exactamente los catálogos y listas existentes.
3. Subir primero los PDF al bucket privado `manuals`, con los objectPath generados.
4. Descargar los archivos y comprobar SHA-256.
5. Revisar `db push --dry-run`: en este lote no hay migraciones ni roles pendientes.
6. Aplicar exclusivamente el seed de adiciones.
7. Comparar el contenido remoto, los catálogos anteriores, perfiles/listas y los objetos privados.

El directorio temporal de la CLI contiene información local de conexión y permanece fuera de Git. No publicar sus archivos. Las incorporaciones futuras requieren generar y revisar su propio lote; no reutilizar ciegamente un seed anterior. Nunca reiniciar la base remota para agregar manuales.

Los PDF y registros se consultan desde Supabase: esta carga no requiere recompilar ni publicar el frontend en Cloudflare. Recargar la aplicación para renovar la biblioteca.

## Datos a revisar

El TXT de la transmisión 13.7LMHR32421-631 indica edición 20/06/2009, mientras la portada del PDF menciona noviembre de 2011 y un código documental no informado en el TXT. Se conserva el TXT como fuente de identificación indicada por el usuario. No se corrigieron fechas o códigos por inferencia. Los detalles y las fuentes se registran en la revisión privada del lote.

## Verificación

Pasaron 8 pruebas del importador, 17 de base de datos y la validación del paquete de 20 manuales. Las 13 pruebas de navegador se comprobaron sobre la biblioteca ampliada; se ajustaron selectores que asumían que todos los manuales estaban en la primera página. Una prueba adicional incorporó piezas de las tres familias nuevas a una lista, abrió sus PDF y exportó a Excel. Estas pruebas de interfaz son locales, con identidades de prueba.

## Resultado remoto

La carga en Supabase se completó y se verificó registro por registro: 18 manuales nuevos, 3.528 apariciones y 174 subgrupos. El catálogo total contiene 20 manuales y 8.075 apariciones. Los catálogos originales, perfiles y listas permanecieron iguales. Los 18 PDF nuevos se descargaron y coincidieron por SHA-256; el bucket continúa privado. Evidencia privada: `data/dana-import/remote-verification.json` y `storage-verification.json`.

## Incorporación R32362-633 desde 32000_SI — 2 de noviembre de 2026

Se incorporó una nueva digitalización desde la carpeta `32000_SI`, utilizando `Power_Transmision_R32362_633.db`, su PDF y el TXT de identificación. El TXT real indica modelo R32362-633, N/P 4266660, documento TPL-2640 y edición 20/10/2015. La portada coincide en modelo, número de parte, documento y mes/año. No se utilizó la identificación de ejemplo del mensaje del usuario.

Se empleó el adaptador existente `dana_component`, sin cambios de esquema: 402 apariciones, 16 subgrupos, 27 referencias a páginas de tablas y PDF completo de 46 páginas (948.242 bytes). Las clasificaciones de origen se conservan, incluidas las filas no aplicables y sin número de parte. El código nuevo es `dana-power-transmision-r32362-633`; el catálogo retirado `dana-r32362-633` permanece ausente.

Se validó el seed repetido en PGlite antes de cargarlo, comprobando contenido exacto, preservación de listas/perfiles y permisos. Se respaldó Supabase antes de la operación. Se subió el PDF al bucket privado y se descargó para verificar SHA-256; luego se aplicó exclusivamente el seed de un manual, dentro de su transacción, mediante `npx supabase db query --remote --yes --file data/import-32000-si/generated/seed.sql --output json`. No se modificaron las diez migraciones existentes.

La comparación remota antes/después verificó el manual y cada registro nuevo, la igualdad de todos los datos de los otros 19 catálogos, listas/perfiles y objetos de Storage anteriores, y la integridad de los tres archivos originales. Total actual: 20 manuales y 8.075 apariciones. Evidencia privada: `data/import-32000-si/verification.json`; respaldos y comandos de preparación en la misma carpeta.

Se registró la nueva fuente en los dos manifiestos locales, se actualizó la base local y se regeneró/verificó el paquete del piloto. No se necesita desplegar nuevamente Cloudflare para consultar el manual cargado en Supabase.

La prueba local de interfaz pasó: búsqueda por modelo, selección del nuevo manual, adición de un repuesto, apertura del PDF, revisión de la lista y exportación a Excel. Se reinició Vite para que cargara el seed actualizado; la primera ejecución de la prueba no encontraba el manual porque el servidor mantenía la biblioteca anterior en memoria. Las listas temporales de la comprobación se retiraron.
