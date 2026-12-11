-- ============================================================================
-- Migración 20: Corrige el disparador de etiquetas (migración 15)
--
-- private.tags_before_write llama a private.normalize_tags. Como no era
-- SECURITY DEFINER, quien inserta necesita USAGE sobre el esquema private,
-- que solo tiene "authenticated". Las inserciones con la llave de servicio
-- (pruebas RLS, scripts de datos y la futura sincronización del POS) fallaban
-- con "permission denied for schema private" en leads, cuentas y contactos.
--
-- Se ejecuta con los permisos de su dueño y un search_path fijo. Solo
-- normaliza el arreglo de la fila; no lee ni escribe otras tablas.
-- ============================================================================
ALTER FUNCTION private.tags_before_write() SECURITY DEFINER;
ALTER FUNCTION private.tags_before_write() SET search_path = public;
