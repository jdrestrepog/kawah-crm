-- ============================================================================
-- Migración 19: Centro de ayuda — espacio público de videos (H-08)
-- docs/spec-centro-ayuda.md
--
-- Videos cortos en bucle (MP4/WebM) de la interfaz, grabados con datos de
-- demostración. Son contenido de Kawah, no de una empresa: lectura pública,
-- sin escritura desde el CRM. Solo se suben con la llave de servicio o la CLI.
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ayuda-videos',
  'ayuda-videos',
  true,
  5242880, -- 5 MB por archivo
  ARRAY['video/mp4', 'video/webm', 'image/webp', 'image/png']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Sin políticas de INSERT/UPDATE/DELETE para "authenticated" ni "anon" en
-- storage.objects sobre este bucket: nadie sube ni borra desde la app.
