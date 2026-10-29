# Organización del código

La aplicación conserva una SPA React con rutas y un backend administrado en Supabase. El frontend se organiza por funcionalidades. No implementa MVC estricto ni agrega microservicios o un servidor de producción propio.

## Responsabilidades

- `src/main.tsx`: inicia React, TanStack Query y React Router.
- `src/app/`: compone funcionalidades, rutas, diseño común y navegación segura. `App.tsx` conecta consultas, acciones y contextos; no implementa el protocolo de guardado.
- `src/features/auth/`: acceso, sesión y pantalla de inicio de sesión.
- `src/features/manuals/`: biblioteca, catálogo, filtros, PDF, consultas y tipos del manual.
- `src/features/quotes/`: listas, categorías, exportación y ciclo de edición.
- `src/shared/`: componentes, hooks y utilidades independientes del negocio.
- `src/lib/`: cliente Supabase, comprobación de respuestas y transporte exclusivo del modo local.
- `src/styles/global.css`: estilos existentes, con formato legible y las mismas reglas visuales.

Las pantallas `app/pages/CatalogPage.tsx` y `app/pages/QuotePage.tsx` combinan catálogo y selección/revisión de una lista. Esta composición pertenece a la aplicación para que los componentes del manual no dependan del editor.

## Datos y edición

Los componentes presentan datos y envían acciones. Los hooks de consultas usan TanStack Query y las API de cada funcionalidad. Estas API llaman a Supabase o al transporte local, conservando los contratos SQL y los nombres de las claves de caché.

La edición se divide en responsabilidades concretas:

- `useQuoteDraft`: borrador, validación, revisión y exclusión de guardados simultáneos. Conserva cambios hechos mientras se guarda.
- `useQuoteAutosave`: espera de 1,5 segundos, pausas durante operaciones/diálogos y aviso al cerrar con cambios pendientes.
- `useQuoteLease`: adquisición ordenada y renovación cada 30 segundos; invalida la edición al perder el permiso y libera adquisiciones que ya no corresponden a la ruta.
- `useQuoteItems`: cantidades solicitadas, duplicados, suma y deshacer.
- `useQuoteExit`: guardar/descartar/continuar y liberar el permiso antes de salir.
- `useQuoteDeletion`: confirmación, adquisición del permiso y eliminación protegida.
- `useQuoteCommands`: creación, duplicación y exportación de la versión guardada.

Las validaciones de seguridad y las transacciones permanecen en PostgreSQL. Separar los hooks no traslada la autoridad del servidor al navegador.

## Contextos y dependencias

Se reemplazó el contexto general del espacio de trabajo por tres contratos: `CatalogContext`, `ListsContext` y `QuoteEditorContext`. Las páginas consumen el contrato que necesitan; la pantalla que combina selección y catálogo consume los dos correspondientes. Esto reduce el acoplamiento de contratos, aunque no implica por sí solo optimizar todos los renderizados de React.

`shared` y `lib` no importan módulos de `app` ni reglas particulares de una funcionalidad. `app` puede componer las funcionalidades. Las listas pueden utilizar tipos del catálogo porque sus ítems nacen de una aparición de repuesto.

Los nombres y colores ARGB usados al exportar categorías se definen en `features/quotes/categories.ts`; la interfaz reutiliza sus nombres. Las reglas CSS de presentación conservan los colores actuales.

La identidad de sesión por pestaña está en `features/quotes/editing-session.ts`, separada de la interpretación de URLs. Los tipos de manuales y listas pertenecen a su funcionalidad.

## Mantenimiento

- Agregar una función del negocio dentro de su funcionalidad antes de convertirla en una utilidad compartida.
- Mantener las consultas en los módulos API y las reglas de acceso en las políticas/funciones SQL.
- Usar `npm run format` para formatear `src` y `npm run format:check` para comprobar el formato.
- Usar `npm run check` para validar tipos e importaciones sin uso.
- Con el servidor local activo, usar `npm run test:browser` para comprobar los flujos de la interfaz. Las pruebas de navegador usan exclusivamente las identidades locales de prueba.

## Validación de la reorganización — 29 de octubre de 2026

Pasaron TypeScript, el formato y la compilación en modo piloto. Las 13 pruebas de navegador validaron catálogo, filtros, paginación, rutas/historial, creación, edición compartida, recuperación del permiso al recargar, guardado fallido, duplicados, deshacer, categorías, PDF de demostración y Excel. La referencia inicial también pasó 17 pruebas de base de datos y 4 del importador; esos componentes no se modificaron.

No se aplicaron migraciones ni se modificaron los datos o permisos de Supabase. La reorganización se verificó localmente y se publicó en el proyecto existente de Cloudflare Pages: https://partes-piloto.pages.dev. Se comprobaron los hashes de los siete archivos públicos y el formulario de acceso en las rutas de manuales, listas y edición; no se utilizaron contraseñas reales en esa comprobación.
