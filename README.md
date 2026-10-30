# HPI PartList — Manuales y listas para cotizar

Aplicación web con los manuales BTI VPS SCALER y Dana R32362-633. Piloto publicado en [Cloudflare Pages](https://hpi-partlist.pages.dev), con datos y PDF privados en Supabase. Requiere una cuenta habilitada. El BTI conserva el catálogo completo y utiliza un PDF de demostración de páginas 1–400. Los archivos originales se abren exclusivamente para lectura.

## Inicio local

Requisitos: Node.js 22.12 o superior, Python 3.10 o superior y acceso a los cuatro archivos fuente. Se recomienda Node 22 LTS. Cerrar cualquier servidor anterior de este proyecto antes de iniciar otro, para evitar abrir dos procesos sobre la misma base de desarrollo.

1. Instalar dependencias: `npm ci` y `python -m pip install -r requirements.txt`.
2. Copiar `sources.example.json` a `sources.local.json` y completar las rutas. En este espacio ya está preparado con las rutas proporcionadas por el usuario.
3. Ejecutar `python scripts/import_manuals.py --sources sources.local.json`.
4. Ejecutar `npm run dev`.
5. Abrir [la aplicación local](http://127.0.0.1:5173/).

El modo local se activa solo en el servidor de desarrollo cuando no hay `VITE_SUPABASE_URL`. Permite cambiar entre Ana y Luis para probar listas compartidas. **Esas identidades son de prueba y no representan autenticación de producción.** El servidor escucha únicamente en 127.0.0.1; no se debe exponer mediante túneles o en una red pública.

Los datos locales persisten en `data/local-postgres/`, separado de los SQLite y PDF originales. No son almacenamiento sin conexión del navegador: se necesita el servidor local activo. Las migraciones SQL, las restricciones y las operaciones RPC son las mismas que se aplicarán en Supabase. El adaptador local de Auth/Storage solo simula contratos para desarrollo y no sustituye esos servicios.

El arranque comprueba que las migraciones aplicadas no hayan cambiado. Los saltos de línea LF y CRLF se consideran equivalentes para permitir trabajar entre editores de Windows. Si aparece un cambio real, debe restaurarse la migración original y agregar otra para el ajuste; no borrar la base local ni alterar el historial para omitir la comprobación.

## Qué puedes probar

- Catálogo de ambos manuales con 4.547 registros de origen.
- Biblioteca compacta con búsqueda por identificación, filtros de marca/clase/tipo/modelo y bloques de 10, 20 o 40 manuales. Cada consulta abre un solo catálogo; el selector permite cambiar de manual conservando la lista activa.
- Selectores con búsqueda de grupo principal y subgrupo, adaptados a la jerarquía de cada manual y con referencias de página PDF. La selección y la búsqueda parcial por N/P, descripción o subgrupo se combinan antes de contar y paginar resultados.
- Consulta de notas y filas informativas; estas no se agregan como piezas cotizables.
- PDF original abierto en la página física indicada.
- Creación, consulta, edición, eliminación y duplicación de listas compartidas.
- Cantidades solicitadas independientes del catálogo.
- Dos actividades por lista: Agregar repuestos y Revisar lista, ambas a todo el ancho.
- Confirmación y deshacer de la última adición, marcas de piezas seleccionadas y decisiones explícitas para duplicados.
- Guardado tras 1,5 segundos sin cambios y guardado manual; errores visibles y borrador conservado en pantalla.
- Guardar y exportar confirma primero todos los cambios. Las categorías pendientes se pueden revisar o exportar con aviso.
- Terminar edición libera la lista; si hay cambios ofrece guardar, seguir editando o descartar.
- Un editor por lista, diferenciando usuario y pestaña; renovación y vencimiento del bloqueo.
- Exportación de una instantánea guardada a Excel con números de parte como texto.

Para probar el bloqueo, abrir dos ventanas de navegador: dejar Ana en una y seleccionar Luis en la otra. Abrir la misma lista para editar desde ambas. La segunda será rechazada hasta que la primera cierre la edición o venza el bloqueo.

## Verificaciones

```powershell
python -m unittest discover -s tests -p 'test_*.py' -v
npm run test:db
npm run build
```

`test:db` necesita ejecutar antes el importador para generar `data/generated/seed.sql`. Usa PostgreSQL embebido PGlite en memoria; no se conecta a Supabase ni modifica la base del servidor local.

Prueba de navegador con el servidor local activo:

```powershell
npx playwright test
```

La configuración de navegador usa Edge instalado en Windows. En otros equipos puede cambiarse `channel` o instalar el navegador de Playwright. La prueba crea una lista identificada como prueba de navegador en la base local y comprueba dos usuarios, guardado, bloqueo, PDF, Excel y ancho móvil.

## Archivos importantes

- `PLAN_IMPLEMENTACION.md`: alcance, fases y estimaciones.
- `docs/AUDITORIA_DATOS.md`: reporte reproducible del estado de las fuentes.
- `docs/DISENO_TECNICO.md`: decisiones del modelo, flujo y contratos RPC.
- `docs/NAVEGACION.md`: URLs, filtros, historial y recuperación de permisos al recargar.
- `docs/ESTADO.md`: avances y comprobaciones pendientes.
- `scripts/import_manuals.py`: adaptadores BTI/Dana, auditoría y generación de seed.
- `supabase/migrations/`: catálogo, políticas, listas y funciones transaccionales.
- `src/`: interfaz y cliente de datos local/Supabase.
- `src/app/`: rutas, diseño y composición de pantallas.
- `src/features/`: autenticación, manuales y listas de repuestos.
- `src/shared/`, `src/lib/` y `src/styles/`: elementos comunes, conexiones y estilos.
- `docs/ESTRUCTURA_CODIGO.md`: responsabilidades, dependencias y comandos de mantenimiento.
- `docs/IMPORTACION_DANA.md`: incorporación de SQLite/PDF/TXT DANA, verificaciones y carga de adiciones.
- `scripts/local-server.mjs`: adaptador exclusivo del servidor de desarrollo; no forma parte del paquete web publicado.

`sources.local.json`, `.env`, `data/`, los PDF y los SQLite no se incluyen en el control de versiones. El reporte resumido no incluye las rutas absolutas del usuario; el JSON privado contiene excepciones detalladas y datos originales.

## Preparación futura de Supabase

La preparación local del piloto está disponible con `npm run pilot:prepare` y `npm run pilot:verify`. Genera un paquete privado independiente en `data/pilot/`, sin cambiar los datos locales ni escribir en la nube. Ver `docs/PREPARACION_PILOTO.md` para incorporar el PDF optimizado y regenerar sus identificadores y rutas antes de cargarlo.

1. Crear un proyecto, desactivar el registro público y habilitar únicamente cuentas autorizadas.
2. Aplicar las migraciones en orden con permisos de propietario.
3. Aplicar `data/generated/seed.sql` como propietario. La importación es transaccional y repetir la misma versión no duplica filas.
4. Cargar cada PDF en el bucket **privado** `manuals`, usando la ruta exacta `manual.pdf_path` de `data/generated/catalog.json`.
5. Crear las cuentas de Auth y sus filas en `profiles` con `enabled=true`. El cliente nunca puede habilitarse a sí mismo.
6. Copiar `.env.example` a `.env` y completar URL y clave pública/publicable. **No usar una clave secreta ni `service_role` en variables `VITE_*`.**
7. Probar Auth, RLS, URL firmada y bloqueos con dos cuentas reales antes de publicar.
8. Compilar con `npm run build` y desplegar solo `dist/` en Cloudflare Pages. No publicar `data/`, fuentes ni el servidor de desarrollo.

Una compilación sin conexión configurada no habilita el acceso de prueba: muestra el estado de conexión no disponible. No existe un modo de cuentas simuladas en el paquete de producción.

Pendientes antes de producción: pruebas en el servicio real, validación visual de muestras del catálogo/PDF, prueba real de 5–10 usuarios concurrentes, respaldo/restauración y revisión del consumo/presupuesto. No se considera finalizada la entrega de producción.

## Fuentes técnicas

La configuración de funciones y RLS sigue las recomendaciones de [Supabase: funciones de base de datos](https://supabase.com/docs/guides/database/functions) y [seguridad por fila](https://supabase.com/docs/guides/database/postgres/row-level-security). La compilación utiliza [Vite](https://vite.dev/guide/).
