-- ============================================================================
-- Arranque de plataforma: primer superadministrador + empresa interna Kawah
--
-- Cuándo: una sola vez por ambiente (DEV y PROD), DESPUÉS de aplicar la
-- migración 02_plataforma_superadmin.
-- Dónde: Supabase → SQL Editor (corre como postgres).
-- Requisito: el usuario ya existe en Authentication → Users.
-- Es idempotente: se puede volver a ejecutar sin duplicar nada.
-- ============================================================================
DO $$
DECLARE
  v_user_id   uuid := 'de853241-86ec-4368-b6e0-74736b73d597';  -- ← User ID de Authentication
  v_full_name text := 'Juan David Restrepo';                   -- ← nombre visible
  v_company   text := 'Kawah';                                  -- ← empresa interna
  v_email     text;
  v_company_id uuid;
BEGIN
  SELECT email INTO v_email FROM auth.users WHERE id = v_user_id;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'No existe el usuario % en Authentication → Users', v_user_id;
  END IF;

  -- 1. Superadministrador de plataforma
  INSERT INTO public.platform_admins (user_id, full_name, email)
  VALUES (v_user_id, v_full_name, v_email)
  ON CONFLICT (user_id) DO UPDATE SET is_active = true;

  -- 2. Empresa interna (crea también el pipeline de Ventas y los motivos de pérdida)
  SELECT id INTO v_company_id FROM public.companies WHERE is_internal;
  IF v_company_id IS NULL THEN
    INSERT INTO public.companies (name, is_internal, created_by)
    VALUES (v_company, true, v_user_id)
    RETURNING id INTO v_company_id;
  END IF;

  -- 3. Perfil de administrador en la empresa interna
  INSERT INTO public.user_profiles (id, company_id, full_name, email, role, can_export)
  VALUES (v_user_id, v_company_id, v_full_name, v_email, 'admin', true)
  ON CONFLICT (id) DO NOTHING;

  RAISE NOTICE 'Listo: % es superadministrador y administrador de % (%)', v_email, v_company, v_company_id;
END $$;

-- Verificación
SELECT pa.email, pa.is_active AS superadmin, c.name AS empresa, c.is_internal, up.role
FROM public.platform_admins pa
LEFT JOIN public.user_profiles up ON up.id = pa.user_id
LEFT JOIN public.companies c ON c.id = up.company_id;
