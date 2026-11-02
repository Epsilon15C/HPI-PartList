# Retiro del catálogo Dana Spicer — Transmission R32362-633

Realizado el 2 de noviembre de 2026 en el proyecto Supabase `ohfeqvptgxgxqpwrlose`.

Se retiró exclusivamente el manual `dana-r32362-633`, UUID `807f7492-fcdc-5b4e-a7cd-fe2b7346734c`: 402 apariciones de repuestos, 16 secciones, 27 referencias de página y 19 registros complementarios. El catálogo activo queda con 19 manuales y 7.673 apariciones de repuestos.

## 1. Consultar y respaldar

La consulta `inspect.sql` guarda el manual y todas sus filas relacionadas, las listas y los usuarios, las huellas de los otros catálogos y el inventario de Storage. Se comprobó que ninguna lista remota referenciaba los repuestos del manual. La evidencia privada está en `data/removal-dana-r32362-633/`, excluida de Git y del frontend.

Comando ejecutado desde la raíz del proyecto:

```powershell
npx supabase db query --remote --read-only --file data/removal-dana-r32362-633/inspect.sql --output json | Set-Content -LiteralPath data/removal-dana-r32362-633/before.json -Encoding utf8
```

Se generaron además `catalog-backup.json` y `restore.sql` con los datos exactos del catálogo consultado. No ejecutar la restauración salvo que se decida recuperarlo; también habría que restaurar el PDF y registrar nuevamente las fuentes locales.

## 2. Descargar y verificar el PDF

```powershell
npx supabase storage cp --remote --experimental ss:///manuals/dana-r32362-633/829a40c56fe14ba773cfc17f119103d8f579396422e52322074b4a9738e5bf49/R32362-633.pdf data/removal-dana-r32362-633/R32362-633.pdf
Get-FileHash -LiteralPath data/removal-dana-r32362-633/R32362-633.pdf -Algorithm SHA256
```

El SHA-256 coincidió con `be98d4ae1a66bfbe56143c28372c907ec6177081ca576ee4dae21805c1224281`.

## 3. Eliminar los datos dentro de una transacción

```powershell
npx supabase db query --remote --yes --file data/removal-dana-r32362-633/delete.sql --output json
```

`--yes` confirma la escritura remota solicitada. El SQL identifica exactamente el manual, bloquea sus filas de repuestos y cancela la operación si aparecen referencias en listas o cambia el número esperado de repuestos. Las claves foráneas siguen activas. No se utiliza eliminación en cascada ni se modifican migraciones ya aplicadas.

Contenido de `delete.sql`, conservado como registro de la operación (no es un comando reutilizable para otros catálogos):

```sql
begin;
set local lock_timeout = '10s';
set local statement_timeout = '60s';
do $remove_catalog$
declare
  target_id constant uuid := '807f7492-fcdc-5b4e-a7cd-fe2b7346734c';
begin
  perform 1 from public.manuals where id=target_id and code='dana-r32362-633'
    and title='Dana Spicer — Transmission R32362-633' for update;
  if not found then raise exception 'El catálogo no coincide con el respaldo'; end if;
  perform 1 from public.part_occurrences where manual_id=target_id for update;
  if exists (select 1 from public.quotation_list_items i join public.part_occurrences p
             on p.id=i.occurrence_id where p.manual_id=target_id) then
    raise exception 'El catálogo tiene repuestos utilizados en listas; operación cancelada';
  end if;
  if (select count(*) from public.part_occurrences where manual_id=target_id) <> 402 then
    raise exception 'Cambió el catálogo desde el respaldo; operación cancelada';
  end if;
  delete from public.section_pages where section_id in
    (select id from public.sections where manual_id=target_id);
  delete from public.part_occurrences where manual_id=target_id;
  delete from public.manual_supplementary_data where manual_id=target_id;
  delete from public.sections where manual_id=target_id;
  delete from public.manuals where id=target_id;
end $remove_catalog$;
commit;

```

## 4. Retirar el PDF de Storage

Después de confirmar la eliminación de los datos:

```powershell
npx supabase storage rm --remote --experimental --yes ss:///manuals/dana-r32362-633/829a40c56fe14ba773cfc17f119103d8f579396422e52322074b4a9738e5bf49/R32362-633.pdf
```

Se usó la API de Storage mediante la CLI, sin borrar directamente filas de `storage.objects`. Esta operación es independiente de la transacción SQL; en caso de fallo habría que reintentar únicamente la retirada del archivo.

## 5. Comprobar el resultado

```powershell
npx supabase db query --remote --read-only --file data/removal-dana-r32362-633/inspect.sql --output json | Set-Content -LiteralPath data/removal-dana-r32362-633/after.json -Encoding utf8
python data/removal-dana-r32362-633/verify.py
```

La comparación antes/después confirmó: ausencia del manual y sus registros relacionados, ausencia del PDF, igualdad de los otros 19 manuales y sus repuestos/secciones/páginas/datos complementarios, e igualdad de listas, ítems y perfiles. Resultado: `data/removal-dana-r32362-633/verification.json`.

## 6. Actualizar las fuentes y paquetes locales

Se retiró la entrada `dana-r32362-633` de `sources.local.json` y `sources.pilot.local.json`, guardando copias privadas de ambos archivos. Se regeneraron los datos activos:

```powershell
python scripts/import_manuals.py --sources sources.local.json --output data/generated --report data/AUDITORIA_ACTUAL.md
npm run pilot:prepare
npm run pilot:verify
npm run test:db
```

Los archivos originales del usuario no se modificaron. Los respaldos y paquetes históricos se conservan como evidencia, pero no deben usarse para volver a importar el catálogo retirado. Las pruebas de navegador que utilizaban ese manual se actualizaron para usar el convertidor CL8552-23.

**Base local de desarrollo:** se encontró una lista de pruebas que sí lo referencia. La transacción de borrado se canceló correctamente. Se guardó `local-backup.json` y se cambió únicamente `is_current=false` en esa copia local para ocultar el manual preservando la lista. En Supabase no existían referencias y la eliminación fue definitiva. La exclusión de las fuentes evita que un arranque posterior vuelva a activar el manual.

No se cambió el esquema de Supabase ni se requiere un despliegue en Cloudflare para reflejar esta retirada: basta recargar la biblioteca.

## Validación local posterior

Pasaron `npm run pilot:verify`, las 17 pruebas de base de datos (`npm run test:db`) y las 7 pruebas de navegador de biblioteca, navegación y filtros. Para estas últimas se usó Edge con su ruta local explícita:

```powershell
npx playwright test --config data/removal-dana-r32362-633/qa.config.ts manual-library.spec.ts routing.spec.ts section-filters.spec.ts
```

Estas pruebas de interfaz utilizan la base de desarrollo local; la integridad remota se verificó por separado con la comparación antes/después de Supabase.

## Eliminación definitiva de la copia local

El 2 de noviembre de 2026, después de que el usuario eliminara las listas locales, se comprobó que no quedaban referencias y se eliminó también la copia local del catálogo y todos sus registros dependientes. Se ejecutó:

```powershell
node data/removal-dana-r32362-633/finalize-local.mjs
```

El script guarda `local-before-final-deletion.json`, ejecuta la misma transacción protegida y compara los datos ajenos al catálogo antes/después. Resultado: 402 repuestos retirados; 19 manuales, 7.673 repuestos y cero listas locales restantes. Los demás datos permanecieron iguales. Evidencia: `data/removal-dana-r32362-633/local-status.json`. La nota anterior sobre ocultación local describe el estado previo; el catálogo ya no existe en la base local.
