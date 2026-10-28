# Publicar el piloto en Cloudflare Pages

Piloto publicado: https://partes-piloto.pages.dev. Proyecto `partes-piloto`, rama de producción `main`. Site URL de Supabase Auth configurada con ese dominio.

La URL del frontend será accesible por internet. El catálogo, las listas y los PDF conservan los permisos existentes de Supabase: se requiere iniciar sesión con una cuenta habilitada. Publicar no habilita el registro público ni cambia los privilegios compartidos de las listas.

## Preparación comprobada

```powershell
npm run pages:prepare
```

Compila con `.env.pilot`, comprueba la conexión al proyecto correcto, el fallback SPA y los archivos del frontend. Genera `data/pilot/cloudflare-build-check.json` y `data/pilot/cloudflare-pages.zip`. El ZIP contiene `index.html` en la raíz, `_redirects` y assets. No contiene PDF, SQLite, seed SQL, archivos de entorno ni el adaptador del servidor local. Las claves publicables de Supabase están diseñadas para formar parte del frontend; las claves administrativas no deben incorporarse a variables `VITE_*`.

Para este piloto se utiliza **Direct Upload**, que permite publicar la compilación ya generada desde el equipo. Si en el futuro se desea integración Git automática, Cloudflare requiere crear otro proyecto de Pages para cambiar desde Direct Upload. Dentro del proyecto Direct Upload se puede seguir actualizando con Wrangler o mediante carga del ZIP.

## Autorizar la cuenta de Cloudflare

Crear o utilizar una cuenta propia de Cloudflare. Desde la terminal del proyecto:

```powershell
npx wrangler login
```

Completar la autorización en el navegador. No compartir tokens en el chat. Verificar la sesión con `npx wrangler whoami`. Si hay varias cuentas, seleccionar la que deba alojar el piloto antes de crear el proyecto.

## Crear el proyecto y publicar

Revisar los proyectos existentes para no sustituir una aplicación ajena. Si no existe uno correspondiente al piloto, crear el proyecto con una rama de producción explícita:

```powershell
npx wrangler pages project list
npx wrangler pages project create partes-piloto --production-branch main
npx wrangler pages deploy dist --project-name partes-piloto --branch main --commit-dirty=true
```

Se publica únicamente `dist`. El nombre definitivo y la URL dependen de la cuenta y de la disponibilidad; usar la URL que devuelva Cloudflare, sin darla por creada antes de terminar. No es necesario hacer público el repositorio ni subir fuentes o documentos privados para Direct Upload. No se utiliza `wrangler deploy` de Workers: esta aplicación se publica con los comandos **pages**.

Alternativamente, en **Workers & Pages → Create application → Pages → Direct Upload / Upload assets**, cargar el ZIP verificado. Los nombres de las opciones pueden variar en el panel. Una cuenta ya autenticada y Wrangler permiten continuar desde el agente y verificar el resultado.

## Comprobaciones después de publicar

1. Abrir la URL HTTPS desde una ventana sin sesión: debe mostrar el formulario de ingreso.
2. Abrir y recargar `/manuales`, `/listas` y una URL de edición; el fallback debe mantener la navegación de la SPA.
3. Ingresar con las cuentas habilitadas y comprobar búsqueda, listas, Excel y ambos PDF privados.
4. Comprobar el aviso del PDF BTI de demostración y una referencia posterior a la página 400.
5. En **Supabase → Authentication → URL Configuration**, establecer la URL HTTPS definitiva como Site URL y añadir las redirecciones que se utilizarán, conservando localhost solo para las pruebas locales que sean necesarias. No usar comodines generales para todos los dominios.

El acceso por correo/contraseña ya utiliza Supabase directamente. La configuración de URL es necesaria para que los futuros enlaces de Auth apunten al dominio publicado. Cada actualización del frontend requiere recompilar con las variables del piloto y volver a desplegar; cambiar variables después de una compilación estática no reescribe sus archivos.

Referencias: [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/), [comandos Pages de Wrangler](https://developers.cloudflare.com/workers/wrangler/commands/pages/) y [URL de redirección de Supabase](https://supabase.com/docs/guides/auth/redirect-urls).

Wrangler 4.155.0 intentó delegar la creación inicial a Workers. Se utilizó `pages project create partes-piloto --production-branch main --force` para crear directamente el proyecto de Pages. El proyecto ya existe y sus actualizaciones utilizan `pages deploy dist` normalmente, sin esa opción de creación.
