# Gestión de cuentas de HPI PartList

Guía vigente para producción interna. El nombre `CUENTAS_PILOTO.md` se conserva para no romper enlaces existentes. Sitio: https://hpi-partlist.pages.dev. Proyecto Supabase: `ohfeqvptgxgxqpwrlose`.

## Alta de una persona

1. En el panel del proyecto Supabase, abrir Authentication y crear el usuario con correo y contraseña. Si se crea una cuenta interna con correo confirmado administrativamente, comprobar primero que el correo pertenece a la persona correcta. No compartir contraseñas en el chat ni guardarlas en Git.
2. Copiar su User UID. La cuenta de la aplicación es distinta de la cuenta administradora del panel; no se necesita invitar a cada trabajador al equipo de Supabase.
3. Habilitar únicamente ese UID desde SQL Editor:

```sql
insert into public.profiles (id, display_name, enabled)
values ('UUID_DEL_USUARIO', 'Nombre de la persona', true)
on conflict (id) do update
set display_name = excluded.display_name,
    enabled = excluded.enabled;
```

4. Comprobar el ingreso desde la web con la persona. Mantener desactivado el registro público. Una cuenta Auth sin perfil habilitado no tiene acceso al catálogo ni a las listas.

## Cambio de nombre y baja

```sql
update public.profiles
set display_name = 'Nuevo nombre'
where id = 'UUID_DEL_USUARIO';

update public.profiles
set enabled = false
where id = 'UUID_DEL_USUARIO';
```

Deshabilitar el perfil para retirar acceso, conservando las relaciones históricas de las listas. No borrar directamente usuarios de Auth que figuren como creadores o editores de listas. Cambiar una contraseña o gestionar una recuperación se realiza desde los mecanismos administrativos de Auth; la aplicación v1.0 no incorpora un flujo propio de recuperación por correo. No editar contraseñas mediante SQL.

## Permisos y edición compartida

Todos los perfiles habilitados mantienen los mismos permisos sobre las listas compartidas, decisión aceptada para v1.0. Las cuentas identifican a la persona que crea o modifica listas y permiten controlar los bloqueos. Solo una sesión de edición puede modificar cada lista a la vez. No se incorporaron roles de administrador/lector dentro de la web.

Para verificar dos usuarios, utilizar perfiles o ventanas privadas diferentes: dos pestañas normales comparten la misma sesión de Auth. Terminar la edición libera el permiso; el bloqueo también vence si no se renueva.

## Pruebas habituales

Ejecutar `npm run dev` sin `VITE_SUPABASE_URL` y utilizar Ana/Luis. Son identidades simuladas exclusivamente locales, no cuentas de Supabase. `npm run dev -- --mode pilot` utiliza las variables privadas de `.env.pilot` y conecta a datos reales: reservarlo para diagnósticos remotos deliberados; no ejecutar pruebas automáticas de escritura en ese modo.

Referencia: [usuarios y perfiles en Supabase](https://supabase.com/docs/guides/auth/managing-user-data).
