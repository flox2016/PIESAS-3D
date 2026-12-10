# PIESAS 3D
Tienda web de piezas impresas en 3D, desarrollada por APLI COP.

## Archivos
- `index.html`: tienda pública.
- `admin.html`: panel administrativo.
- `404.html`: página para enlaces de piezas no encontrados.
- `app.js`: catálogo, búsqueda y visor STL.
- `admin.js`: panel administrativo.

## Configuración pendiente
1. Configurar los secretos de la Edge Function de administración en Supabase.
2. Desplegar la función `supabase/functions/admin/index.ts`.
3. Configurar GitHub Pages para publicar desde la rama `main`.

La clave anon/publicable se usa en el navegador; nunca subir la clave service_role.
