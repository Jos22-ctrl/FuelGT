# Configuración automática de Supabase para FuelGT

Sigue estos **3 pasos** para dejar la base de datos, autenticación, políticas de seguridad (RLS), estaciones verificadas y precios de referencia del MEM listos en minutos:

## Paso 1: Ejecutar todo el SQL de una sola vez
1. Crea un proyecto gratuito en [supabase.com](https://supabase.com).
2. Ve a **SQL Editor → New query**.
3. Abre el archivo [`supabase/setup_all.sql`](./supabase/setup_all.sql), **copia todo su contenido**, pégalo en el editor y presiona **Run**.

Esto crea automáticamente:
- Las 13 tablas relacionales, índices y validaciones (incluyendo anti auto-aprobación de reportes).
- El trigger automático que crea el perfil y rol `collaborator` al registrarse cada usuario.
- Todas las políticas **Row Level Security (RLS)** y el bucket privado **`report-evidence`**.
- Los **22 departamentos** (Jutiapa y Guatemala activos) y **17 municipios de Jutiapa**.
- Las **6 marcas**, **3 combustibles** y **4 fuentes de datos**.
- Las **9 estaciones verificadas de Jutiapa** y los **18 registros públicos del MEM**.

*(Es seguro ejecutarlo más de una vez: no duplica datos).*

## Paso 2: Configurar variables de entorno en `.env` y en Vercel
En Supabase ve a **Project Settings → API** y copia tus claves en tu `.env` local (o en **Vercel → Settings → Environment Variables**):

```env
APP_URL="https://tu-dominio.vercel.app"

# Cliente (navegador)
VITE_SUPABASE_URL="https://TU-PROYECTO.supabase.co"
VITE_SUPABASE_ANON_KEY="tu_anon_key_publica"

# Servidor (NUNCA usar prefijo VITE_)
SUPABASE_URL="https://TU-PROYECTO.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="tu_service_role_key_privada"
```

> **Registro sin confirmación por correo:** el servidor de FuelGT ya registra usuarios con `email_confirm: true` automáticamente. Opcionalmente puedes desactivar *Confirm email* en **Authentication → Providers → Email**.

## Paso 3: Verificar y darte rol de administrador
1. (Opcional en local) Ejecuta:
   ```bash
   npm run supabase:verify
   ```
   Confirmará que las 13 tablas, sus registros y el bucket `report-evidence` estén listos.
2. Regístrate normalmente desde la app (`/colaboradores`).
3. Para darte acceso completo de administrador, ejecuta en el **SQL Editor** de Supabase (reemplazando tu correo):
   ```sql
   INSERT INTO public.user_roles (user_id, role)
   SELECT id, 'admin'::public.app_role FROM public.profiles WHERE email = 'tu-correo@ejemplo.com'
   ON CONFLICT (user_id, role) DO NOTHING;

   UPDATE public.profiles
   SET is_authorized_collaborator = TRUE
   WHERE email = 'tu-correo@ejemplo.com';
   ```
