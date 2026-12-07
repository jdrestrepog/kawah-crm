-- ============================================================================
-- Migración 02: Plataforma — superadministradores, alta de empresas e invitaciones
-- Kawah CRM — Fase 0, Entrega 2b
--
-- * El superadministrador de plataforma (equipo Kawah) crea y suspende empresas
--   y ve el directorio de empresas (nombre, NIT, estado). NO ve sus registros.
-- * Cada empresa nueva nace con una invitación para su administrador inicial.
-- * Al registrarse un usuario con un correo invitado, se crea su perfil.
-- * Entrar a una empresa cliente (modo soporte, autorizado y auditado) va en
--   una entrega posterior; ver spec "Plataforma y superadministrador".
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Empresa interna (Kawah) y autoría
-- ----------------------------------------------------------------------------
ALTER TABLE public.companies
  ADD COLUMN is_internal boolean NOT NULL DEFAULT false,
  ADD COLUMN created_by uuid;

-- Solo puede existir una empresa interna
CREATE UNIQUE INDEX uq_companies_single_internal ON public.companies(is_internal) WHERE is_internal;

-- ----------------------------------------------------------------------------
-- 2. Superadministradores de plataforma
--    Sin políticas de escritura: se gestionan solo desde SQL (service role).
-- ----------------------------------------------------------------------------
CREATE TABLE public.platform_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION private.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_admins
    WHERE user_id = auth.uid() AND is_active
  );
$$;
GRANT EXECUTE ON FUNCTION private.is_platform_admin() TO authenticated;

-- Expuesta para que la interfaz sepa si muestra el panel de plataforma
CREATE OR REPLACE FUNCTION public.am_i_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT private.is_platform_admin();
$$;
GRANT EXECUTE ON FUNCTION public.am_i_platform_admin() TO authenticated;

ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_admins FORCE ROW LEVEL SECURITY;
CREATE POLICY platform_admins_select ON public.platform_admins FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR private.is_platform_admin());

-- Directorio de empresas: el superadmin lee los datos de la empresa, no sus registros
CREATE POLICY companies_select_platform ON public.companies FOR SELECT TO authenticated
  USING (private.is_platform_admin());

-- ----------------------------------------------------------------------------
-- 3. Invitaciones (alta del admin inicial y, después, de cualquier usuario — RF-19)
-- ----------------------------------------------------------------------------
CREATE TABLE public.company_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  email text NOT NULL,
  email_normalized text GENERATED ALWAYS AS (lower(trim(email))) STORED,
  full_name text NOT NULL,
  role public.user_role NOT NULL,
  can_export boolean NOT NULL DEFAULT false,
  invited_by uuid,
  accepted_at timestamptz,
  accepted_user_id uuid,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '14 days',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_invitations_pending
  ON public.company_invitations(company_id, email_normalized) WHERE accepted_at IS NULL;
CREATE INDEX idx_invitations_email ON public.company_invitations(email_normalized) WHERE accepted_at IS NULL;

ALTER TABLE public.company_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_invitations FORCE ROW LEVEL SECURITY;
CREATE POLICY invitations_select ON public.company_invitations FOR SELECT TO authenticated
  USING ((company_id = private.current_company_id() AND private.is_admin())
         OR private.is_platform_admin());
CREATE POLICY invitations_insert_admin ON public.company_invitations FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin()
              AND accepted_at IS NULL);
CREATE POLICY invitations_delete_admin ON public.company_invitations FOR DELETE TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin() AND accepted_at IS NULL);

-- Acepta la invitación vigente más reciente de un usuario (un usuario = una empresa en el MVP)
CREATE OR REPLACE FUNCTION private.accept_pending_invitation(p_user_id uuid, p_email text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv public.company_invitations;
BEGIN
  IF p_email IS NULL OR EXISTS (SELECT 1 FROM public.user_profiles WHERE id = p_user_id) THEN
    RETURN false;
  END IF;

  SELECT * INTO v_inv FROM public.company_invitations
  WHERE email_normalized = lower(trim(p_email))
    AND accepted_at IS NULL
    AND expires_at > now()
  ORDER BY created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  INSERT INTO public.user_profiles (id, company_id, full_name, email, role, can_export)
  VALUES (p_user_id, v_inv.company_id, v_inv.full_name, p_email, v_inv.role, v_inv.can_export);

  UPDATE public.company_invitations
  SET accepted_at = now(), accepted_user_id = p_user_id
  WHERE id = v_inv.id;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION private.on_auth_user_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM private.accept_pending_invitation(NEW.id, NEW.email);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auth_user_accept_invitation
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.on_auth_user_created();

-- ----------------------------------------------------------------------------
-- 4. RPC de plataforma (RF-20)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.platform_create_company(
  p_name text,
  p_nit text,
  p_admin_email text,
  p_admin_full_name text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company uuid;
  v_invitation uuid;
  v_existing_user uuid;
  v_profile_created boolean := false;
BEGIN
  IF NOT private.is_platform_admin() THEN
    RAISE EXCEPTION 'Solo un superadministrador de plataforma puede crear empresas'
      USING ERRCODE = '42501';
  END IF;
  IF coalesce(trim(p_name), '') = '' OR coalesce(trim(p_admin_email), '') = ''
     OR coalesce(trim(p_admin_full_name), '') = '' THEN
    RAISE EXCEPTION 'Nombre de empresa, correo y nombre del administrador son obligatorios';
  END IF;

  INSERT INTO public.companies (name, nit, created_by)
  VALUES (trim(p_name), nullif(trim(p_nit), ''), auth.uid())
  RETURNING id INTO v_company;

  INSERT INTO public.company_invitations (company_id, email, full_name, role, can_export, invited_by)
  VALUES (v_company, trim(p_admin_email), trim(p_admin_full_name), 'admin', true, auth.uid())
  RETURNING id INTO v_invitation;

  -- Si el usuario ya existe en Auth y no tiene empresa, se vincula de inmediato
  SELECT id INTO v_existing_user FROM auth.users WHERE lower(email) = lower(trim(p_admin_email));
  IF v_existing_user IS NOT NULL THEN
    v_profile_created := private.accept_pending_invitation(v_existing_user, trim(p_admin_email));
  END IF;

  RETURN jsonb_build_object(
    'company_id', v_company,
    'invitation_id', v_invitation,
    'admin_linked', v_profile_created
  );
END;
$$;
GRANT EXECUTE ON FUNCTION public.platform_create_company(text, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.platform_set_company_status(p_company_id uuid, p_status public.company_status)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT private.is_platform_admin() THEN
    RAISE EXCEPTION 'Solo un superadministrador de plataforma puede cambiar el estado de una empresa'
      USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.companies WHERE id = p_company_id AND is_internal) AND p_status = 'suspended' THEN
    RAISE EXCEPTION 'La empresa interna de Kawah no se puede suspender';
  END IF;
  UPDATE public.companies SET status = p_status WHERE id = p_company_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Empresa no encontrada' USING ERRCODE = 'P0002';
  END IF;
END;
$$;
GRANT EXECUTE ON FUNCTION public.platform_set_company_status(uuid, public.company_status) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. Empresa suspendida: sus usuarios pierden acceso
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.current_company_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.company_id
  FROM public.user_profiles p
  JOIN public.companies c ON c.id = p.company_id
  WHERE p.id = auth.uid()
    AND p.is_active = true
    AND c.status = 'active'
  LIMIT 1;
$$;
