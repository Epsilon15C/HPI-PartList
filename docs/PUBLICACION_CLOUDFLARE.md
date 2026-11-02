# Publicación de HPI PartList en Cloudflare Pages

## Configuración vigente

- Sitio: https://hpi-partlist.pages.dev.
- Repositorio: `Epsilon15C/HPI-PartList`.
- Integración nativa de GitHub con Cloudflare Pages; rama de producción `main`.
- Salida de compilación: `dist`; raíz del proyecto: raíz del repositorio.
- Supabase de producción: `ohfeqvptgxgxqpwrlose`.

El proyecto anterior `partes-piloto`, basado en Direct Upload, pertenece al historial. No utilizar su URL ni los comandos de Wrangler de esa instalación para las publicaciones habituales actuales. No es necesario borrar ni recrear proyectos para la versión 1.0.

## Antes del merge

En el equipo de desarrollo, después de generar el catálogo y el paquete privados, ejecutar `npm run release:check` y `npm run test:browser` con el servidor local activo. Las pruebas de navegador requieren la base local y nunca deben apuntar a producción.

Revisar el diff y hacer el merge a `main` con el flujo habitual de GitHub. La preparación de una versión no hace commit, push ni merge automáticamente. Opcionalmente, después de verificar el despliegue, registrar la etiqueta Git `v1.0.0` sobre el commit publicado.

## Compilación de Cloudflare

Mantener el comando ya configurado:

```text
npm run format:check && npm run build && node scripts/check-pages-build.mjs
```

Variables en el entorno de producción de Cloudflare:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
```

Se recomienda conservar la versión Node 22 LTS configurada en el proyecto. Las variables Vite se incorporan al compilar; cualquier cambio requiere una compilación nueva. `.env.pilot` es un archivo local ignorado por Git: Cloudflare recibe las variables desde su panel. El nombre de modo `pilot` se conserva para comprobar la compilación conectada desde el equipo y no crea otro proyecto Supabase.

Cloudflare no ejecuta automáticamente `test:browser`, importadores o pruebas de base de datos solo por conectar GitHub. Tampoco ejecuta migraciones, imports ni subidas a Storage. No agregar `supabase db push` al comando de build.

Una URL de preview de Cloudflare puede utilizar los mismos datos reales si recibe las variables de producción. No considerarla una base aislada de pruebas. La v1.0 usa la base local para las pruebas automáticas; no se configuró un segundo proyecto remoto de staging.

## Después del merge

1. Revisar el despliegue de `main` y el commit asociado en Cloudflare.
2. Abrir el sitio sin sesión: debe mostrar el ingreso.
3. Abrir y recargar `/manuales`, `/listas` y una URL de lista; el fallback SPA debe conservar la navegación.
4. Con una cuenta habilitada, comprobar búsqueda, lectura de una lista, PDF y Excel. Si se crea una lista para comprobar escritura, identificarla y retirarla después.
5. Confirmar que BTI muestra la limitación del PDF parcial y no intenta abrir páginas posteriores a la 400.

El usuario ya probó cuentas reales y el funcionamiento general; estas comprobaciones finales confirman la publicación del commit de la versión. Las pruebas locales de la entrega no sustituyen la comprobación del despliegue nuevo.

## Reversión

Si falla una compilación, revisar el log antes de volver a publicar. Para revertir el frontend, volver a desplegar un commit conocido o revertir el cambio en GitHub y hacer merge a `main`; después verificar la URL de producción. Revertir el frontend no revierte datos ni migraciones SQL. Antes de cambios de esquema, evaluar la compatibilidad con la versión anterior y preparar una recuperación específica.

`supabase/config.toml` conserva `site_url = "https://hpi-partlist.pages.dev"`. Las demás opciones de Auth continúan administrándose en Supabase; no aplicar cambios remotos indiscriminados de configuración.

Referencia: [integración Git de Cloudflare Pages](https://developers.cloudflare.com/pages/configuration/git-integration/).
