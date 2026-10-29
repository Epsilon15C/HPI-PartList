# Cuentas reales para probar el piloto

La aplicación publicada está en https://partes-piloto.pages.dev. Las cuentas habilitadas pueden ingresar desde otras computadoras sin ejecutar el servidor local.

La cuenta del panel de Supabase administra el proyecto; las cuentas de la aplicación se crean aparte en Supabase Auth. Cada persona debe tener su propia cuenta para comprobar el bloqueo de edición compartida.

## Crear dos cuentas de prueba

1. Abrir el proyecto `ohfeqvptgxgxqpwrlose` en el panel de Supabase.
2. Entrar en **Authentication → Users → Add user → Create new user** (el botón puede llamarse Create user).
3. Escribir el correo real del participante y una contraseña segura. No compartir contraseñas en el chat.
4. Para estas cuentas internas del piloto, marcar **Auto Confirm User**, si aparece. Así se puede probar correo/contraseña sin depender de correos de confirmación ni de un flujo de invitación.
5. Crear la cuenta y copiar su **User UID**. Repetir para una segunda cuenta.

Mantener desactivados el registro público y el acceso anónimo. No se necesitan invitaciones al equipo administrador de Supabase ni permisos de propietario para usar la aplicación.

## Habilitar las cuentas seleccionadas en la aplicación

Crear un usuario en Auth no lo habilita automáticamente para leer manuales o editar listas. Esta aplicación requiere una fila `profiles` con `enabled=true`.

En **SQL Editor**, reemplazar ambos UUID y nombres en el siguiente ejemplo y ejecutarlo una vez:

```sql
insert into public.profiles (id, display_name, enabled)
values
  ('UUID_CUENTA_1', 'Usuario 1', true),
  ('UUID_CUENTA_2', 'Usuario 2', true)
on conflict (id) do update
set display_name = excluded.display_name,
    enabled = excluded.enabled;
```

Los UUID deben ser los UID de **Authentication → Users**, no correos ni identificadores de cuentas del panel. La clave foránea impide habilitar un UID que no existe en Auth. La sentencia modifica exclusivamente las dos cuentas indicadas; no habilita automáticamente otros usuarios.

Comprobar el resultado:

```sql
select id, display_name, enabled
from public.profiles
order by display_name;
```

## Iniciar el piloto en este equipo

Cerrar con Ctrl+C el servidor local anterior en la terminal que lo ejecuta. Desde la raíz del proyecto:

```powershell
npm run dev -- --mode pilot
```

Abrir `http://127.0.0.1:5173/`. Debe aparecer el formulario **Correo / Contraseña**, sin el selector de identidades simuladas Ana/Luis. `.env.pilot` ya apunta al proyecto remoto. `npm run dev` sin el modo piloto continúa utilizando el entorno local de pruebas.

Ingresar con la primera cuenta en una ventana normal y con la segunda en una ventana privada o en otro perfil de navegador. Dos pestañas normales del mismo perfil comparten la sesión de Supabase y no equivalen a dos usuarios.

Comprobar biblioteca, búsqueda, PDF y creación de una lista. Al editar la misma lista con ambas cuentas, solo una debe adquirir el permiso. Después de terminar la edición con la primera, la segunda debe poder editarla. El PDF BTI de demostración muestra sus primeras 400 páginas; una referencia posterior muestra el aviso correspondiente.

La dirección 127.0.0.1 permite probar únicamente desde este equipo. Para que otras computadoras accedan por internet queda pendiente publicar el frontend del piloto.

Referencias: [gestión de usuarios y perfiles](https://supabase.com/docs/guides/auth/managing-user-data) y [creación administrativa con correo confirmado](https://supabase.com/docs/reference/javascript/auth-admin-createuser).
