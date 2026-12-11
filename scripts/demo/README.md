# Empresa demo y videos de ayuda

Herramientas para la empresa **Café Demo (Kawah)** (solo DEV o local) y los videos de "¿Cómo lo hago?" (spec: `docs/spec-centro-ayuda.md`, H5).

## Requisitos

- `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` de **DEV** en el entorno (nunca en archivos del repositorio). Con la CLI de Supabase: `supabase projects api-keys --project-ref <ref-dev>`.
- `ffmpeg` y el navegador de Playwright (`npx playwright install chromium`).
- `.env.local` apuntando a DEV (lo usa el servidor de Vite que abre Playwright).

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run demo:sembrar` | Borra y recrea Café Demo con fechas relativas a hoy. Guarda la contraseña de los usuarios demo en `.env.demo.local` (ignorado por git) |
| `npm run videos:grabar` | Graba los 12 clips con Playwright (abre Vite en el puerto 5179) |
| `npm run videos:procesar` | Recorta y comprime a WebM, MP4 y portada PNG en `scripts/demo/out/final` |
| `npm run videos:subir` | Sube los archivos al bucket público `ayuda-videos` |

Orden para regrabar todo: `demo:sembrar` → `videos:grabar` → `videos:procesar` → `videos:subir`. Siempre siembra antes de grabar: los recorridos cambian los datos (envían mensajes, convierten leads, activan la campaña).

## Usuarios demo

| Rol | Correo |
| --- | --- |
| Administrador | demo.admin@example.com |
| Vendedor | demo.vendedor@example.com |
| Asistente | demo.asistente@example.com |

## Agregar un clip

1. Agrégalo al catálogo en `src/features/help/video-clips.ts`.
2. Escribe su recorrido en `record-videos.spec.ts` (la prueba "catálogo completo" falla si falta).
3. Úsalo en una guía con un bloque ` ```kawah-video ` (la prueba del centro de ayuda falla si un clip no se usa).

Los scripts se niegan a correr contra un proyecto que no sea DEV o local.
