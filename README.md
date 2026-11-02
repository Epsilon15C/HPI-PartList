# HPI PartList

Versión **1.0.0**, preparada para producción interna. Aplicación en [hpi-partlist.pages.dev](https://hpi-partlist.pages.dev), con frontend en Cloudflare Pages y autenticación, PostgreSQL y PDF privados en Supabase. La publicación de esta versión se completa cuando el responsable haga merge a `main` y Cloudflare termine el despliegue.

El catálogo actual contiene **20 manuales, 8.075 apariciones de repuestos y 564 secciones**. Permite buscar manuales y piezas, consultar PDF, preparar listas compartidas con un editor a la vez y exportar a Excel con categorías de suministro.

**Limitación aceptada para la v1.0:** BTI conserva todos sus repuestos y referencias de las 722 páginas, pero el PDF remoto contiene únicamente las páginas 1–400. La interfaz avisa al consultar páginas no disponibles. Se incorporará el PDF completo cuando se apruebe la ampliación del servicio. No se recorta el catálogo para ajustar el PDF.

## Documentación vigente

- [Versión 1.0 y condiciones de entrega](docs/VERSION_1_0.md).
- [Mantenimiento: entornos, catálogos, recuperación e incidencias](docs/MANTENIMIENTO.md).
- [Publicación automática con GitHub y Cloudflare Pages](docs/PUBLICACION_CLOUDFLARE.md).
- [Gestión de cuentas reales](docs/CUENTAS_PILOTO.md) (nombre de archivo histórico).
- [Arquitectura y organización de código](docs/ESTRUCTURA_CODIGO.md).
- [Importación de manuales DANA](docs/IMPORTACION_DANA.md).
- [Historial de implementación](docs/ESTADO.md).

## Desarrollo local

Requisitos: Node.js 22.12 o superior, Python 3.10 o superior y las fuentes SQLite/PDF/TXT de los manuales que se importarán. Se recomienda Node 22 LTS.

```powershell
npm ci
python -m pip install -r requirements.txt
```

Configurar las rutas en `sources.local.json` usando `sources.example.json` como ejemplo. En este equipo el manifiesto ya contiene los 20 manuales. No sustituirlo por la plantilla.

```powershell
python scripts/import_manuals.py --sources sources.local.json --output data/generated --report data/AUDITORIA_ACTUAL.md
npm run dev
```

Abrir http://127.0.0.1:5173. Este modo usa PGlite en `data/local-postgres/` y las identidades simuladas Ana/Luis. Requiere que `VITE_SUPABASE_URL` esté ausente o vacía en el entorno de desarrollo. No configurar credenciales de producción en `.env` o `.env.local` para las pruebas habituales.

Cerrar el servidor antes de abrir otra instancia o modificar la base local desde otro proceso. Si cambia el seed, reiniciar Vite para recargarlo. No exponer este servidor mediante túneles ni en una red pública. Los archivos originales se abren exclusivamente para lectura.

## Paquete privado de catálogos

```powershell
npm run catalog:prepare
npm run catalog:verify
```

Estos comandos generan y comprueban datos de importación, manifiestos de PDF y auditorías; **no publican ni escriben en Supabase**. Conservan por compatibilidad los nombres `sources.pilot.local.json`, `data/pilot/` y los alias `pilot:prepare` / `pilot:verify`. La palabra piloto en esas rutas ya no determina el estado de la aplicación. El paquete no contiene las listas, cuentas ni contraseñas de producción y no constituye un respaldo completo del servicio.

## Comprobaciones antes del merge

Después de preparar el paquete, con `.env.pilot` configurado para comprobar la compilación conectada:

```powershell
npm run release:check
```

Incluye formato de `src`, importadores, base de datos en memoria, paquete de catálogos, TypeScript, compilación y comprobación de que `dist/` contiene únicamente el frontend. No ejecuta escrituras remotas. Las pruebas de interfaz se ejecutan por separado con `npm run dev` activo en otra terminal:

```powershell
npm run test:browser
```

La configuración comprueba el adaptador local antes de iniciar esas pruebas. Crean/modifican listas locales; no usar una base local destinada a conservar datos reales. Se utiliza Edge instalado en Windows; en otro entorno hay que adaptar el navegador de Playwright. No hay GitHub Actions configurado: el despliegue automático de Cloudflare ejecuta el comando de build configurado allí, no toda esta batería de pruebas.

## Producción y datos privados

El merge a `main` activa el despliegue nativo de Cloudflare. Las migraciones SQL, importaciones de catálogos, PDF y cuentas se administran aparte; no se aplican automáticamente con ese merge. No hace falta desplegar el frontend para consultar un catálogo recién importado en Supabase.

Los archivos `.env*` privados, `sources.local.json`, `sources.pilot.local.json`, `data/`, SQLite y PDF están excluidos de Git y de `dist/`. Solo las claves publicables pueden formar parte del frontend; nunca usar claves administrativas en variables `VITE_*`. Las migraciones aplicadas son inmutables: cualquier cambio de esquema necesita una migración nueva.
