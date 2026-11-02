# HPI PartList 1.0.0

Fecha de preparación: **2 de noviembre de 2026**. Estado: versión preparada y validada localmente; publicación pendiente del merge del responsable a `main` y del despliegue automático de Cloudflare. No se creó un nuevo proyecto ni se modificaron los planes contratados.

## Alcance de la entrega

- Biblioteca con 20 manuales, 8.075 apariciones de repuestos y 564 secciones, identificación de documentos, búsqueda y filtros.
- Consulta de grupos/subgrupos según la estructura de cada fuente, cantidades originales y referencias PDF.
- Listas compartidas identificadas con códigos `LISREP`, nombre, OT, referencia/equipo y observaciones; consulta, edición, duplicación, eliminación con aviso y búsqueda.
- Adición individual o por subgrupo completo, con resumen, cantidades pendientes, omisión de duplicados, categoría común y deshacer lote; selección de categoría junto a la cantidad solicitada; manejo de duplicados, ajuste de cantidades/categorías/observaciones, autoguardado y un editor por lista.
- Excel con Ítem, N/P, Descripción, Cantidad en formato General, Unidad, Observaciones y Categoría con su color. OT, manual y página PDF no forman parte del Excel.
- Autenticación de Supabase, perfiles habilitados, RLS, PDF privados y despliegue del frontend mediante la integración nativa GitHub/Cloudflare Pages.

## Condiciones aceptadas

1. **BTI:** todos sus repuestos permanecen en el catálogo; el PDF remoto contiene páginas 1–400 de 722. Los avisos de páginas no disponibles continúan visibles. Se actualizará cuando se apruebe el servicio necesario; no bloquea esta entrega.
2. **Acceso:** todos los perfiles habilitados comparten las listas y los mismos privilegios. No se añaden roles en esta versión.
3. **Entornos:** pruebas automáticas locales; producción en el proyecto Supabase existente. Los previews que utilicen sus variables comparten sus datos y no equivalen a staging aislado.
4. **Recuperación:** fuentes/paquetes locales para reconstruir catálogos. No hay sincronización ni respaldo automático de listas/cuentas reales; la política y prueba de restauración completa quedan diferidas. Los PDF de Storage necesitan una copia separada incluso al habilitar backups de base de datos.
5. **Publicación:** el responsable conserva el merge a `main`. Esta preparación no publica por terminal ni modifica producción. Las importaciones y migraciones remotas requieren una operación específica, fuera del build.

## Preparación incluida

Versión `1.0.0` registrada en `package.json` y el lockfile; comandos `catalog:prepare`, `catalog:verify` y `release:check`; comprobación previa al navegador que exige el adaptador local; guías actualizadas de mantenimiento, cuentas y publicación. Los alias `pilot:*`, el modo `pilot` y las rutas históricas se conservan para compatibilidad.

## Comprobaciones de esta versión

Resultados del 2 de noviembre de 2026:

- `npm run release:check`: aprobado. Formato, 8 pruebas del importador, 17 de base de datos, paquete de 20 manuales, TypeScript, compilación conectada y revisión de `dist/`.
- 16 pruebas de navegador aprobadas en Edge, con el adaptador local y el nuevo control previo de entorno.
- Control de entorno comprobado además contra una URL remota y contra un localhost sin adaptador: ambos rechazados antes de iniciar pruebas.
- Compilación final servida localmente: `/`, `/manuales` y `/listas` muestran el ingreso real, sin identidades ni API locales y sin errores de JavaScript. No se utilizaron cuentas reales ni escrituras remotas en esa comprobación.
- El build informa de algunos chunks superiores a 500 kB (PDF/Excel/interfaz). No impide compilar ni desplegar; no se certificaron tiempos de carga o rendimiento bajo concurrencia.

Evidencia técnica privada: `data/release-1.0/`, `data/pilot/validation.json`, `data/pilot/cloudflare-build-check.json` y los resultados de Playwright en `test-results/`. Las comprobaciones automáticas no constituyen una prueba de carga de 5–10 usuarios ni una restauración completa de producción. La validación con cuentas reales ya fue realizada por el responsable durante el uso del sistema; después del merge corresponde una comprobación breve del commit publicado.

## Publicar y mantener

Consultar [PUBLICACION_CLOUDFLARE.md](PUBLICACION_CLOUDFLARE.md) para el merge y la comprobación posterior, [MANTENIMIENTO.md](MANTENIMIENTO.md) para catálogo/SQL/recuperación y [CUENTAS_PILOTO.md](CUENTAS_PILOTO.md) para altas y bajas. Mantener los resultados privados y las fuentes fuera de Git y del frontend.
