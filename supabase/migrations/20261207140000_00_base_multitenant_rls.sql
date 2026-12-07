-- ============================================================================
-- Migración 00: Base multiempresa, usuarios, roles, equipos y RLS
-- Kawah CRM — Fase 0, Entrega 1
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS private;

-- Enums base
CREATE TYPE public.company_status AS ENUM ('active', 'suspended');
CREATE TYPE public.user_role AS ENUM ('admin', 'manager', 'sales', 'support');
CREATE TYPE public.source_system AS ENUM ('kawahpos', 'kawahtech');

-- Trigger genérico para updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 1. Empresas (tenant)
-- ============================================================================
CREATE TABLE public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  nit text,
  status public.company_status NOT NULL DEFAULT 'active',
  business_hours jsonb NOT NULL DEFAULT '{"timezone":"America/Bogota","days":[1,2,3,4,5],"start":"08:00","end":"18:00"}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_companies_updated_at
  BEFORE UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 2. Sedes (reservada para uso futuro; vacía en fase 0)
-- ============================================================================
CREATE TABLE public.branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, name)
);

CREATE INDEX idx_branches_company_id ON public.branches(company_id);

CREATE TRIGGER trg_branches_updated_at
  BEFORE UPDATE ON public.branches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 3. Perfiles de usuario y roles
-- ============================================================================
CREATE TABLE public.user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  role public.user_role NOT NULL,
  can_export boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_user_profiles_company_id ON public.user_profiles(company_id);

CREATE TRIGGER trg_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 4. Equipos de ventas / trabajo
-- ============================================================================
CREATE TABLE public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, name)
);

CREATE INDEX idx_teams_company_id ON public.teams(company_id);

CREATE TRIGGER trg_teams_updated_at
  BEFORE UPDATE ON public.teams
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.team_members (
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, user_id)
);

CREATE INDEX idx_team_members_company_id ON public.team_members(company_id);
CREATE INDEX idx_team_members_user_id ON public.team_members(user_id);

-- Garantiza que equipo y usuario pertenezcan a la misma empresa
CREATE OR REPLACE FUNCTION private.validate_team_member_company()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team_company uuid;
  v_user_company uuid;
BEGIN
  SELECT company_id INTO v_team_company FROM public.teams WHERE id = NEW.team_id;
  SELECT company_id INTO v_user_company FROM public.user_profiles WHERE id = NEW.user_id;

  IF v_team_company IS NULL OR v_user_company IS NULL THEN
    RAISE EXCEPTION 'Equipo o usuario no encontrado';
  END IF;

  IF v_team_company <> NEW.company_id OR v_user_company <> NEW.company_id THEN
    RAISE EXCEPTION 'El equipo y el usuario deben pertenecer a la misma empresa';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_team_members_same_company
  BEFORE INSERT OR UPDATE ON public.team_members
  FOR EACH ROW EXECUTE FUNCTION private.validate_team_member_company();

-- ============================================================================
-- 5. Auditoría de acceso de soporte de plataforma (Kawah -> cliente)
-- ============================================================================
CREATE TABLE public.platform_support_access_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  actor_user_id uuid NOT NULL,
  authorized_by_user_id uuid,
  reason text NOT NULL,
  scope text NOT NULL,
  is_emergency boolean NOT NULL DEFAULT false,
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > starts_at)
);

CREATE INDEX idx_platform_support_access_logs_company_id
  ON public.platform_support_access_logs(company_id, created_at DESC);

-- ============================================================================
-- 6. Funciones auxiliares de RLS (esquema private, SECURITY DEFINER)
-- ============================================================================
CREATE OR REPLACE FUNCTION private.current_company_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT company_id
  FROM public.user_profiles
  WHERE id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.user_profiles
  WHERE id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT private.current_user_role() = 'admin'::public.user_role;
$$;

CREATE OR REPLACE FUNCTION private.is_admin_or_manager()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT private.current_user_role() IN ('admin'::public.user_role, 'manager'::public.user_role);
$$;

CREATE OR REPLACE FUNCTION private.user_team_ids()
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(array_agg(team_id), '{}'::uuid[])
  FROM public.team_members
  WHERE user_id = auth.uid()
    AND company_id = private.current_company_id();
$$;

-- Permisos de ejecución para usuarios autenticados
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.current_company_id() TO authenticated;
GRANT EXECUTE ON FUNCTION private.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin_or_manager() TO authenticated;
GRANT EXECUTE ON FUNCTION private.user_team_ids() TO authenticated;

-- ============================================================================
-- 7. Row Level Security (RLS)
-- ============================================================================

-- companies
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies FORCE ROW LEVEL SECURITY;

CREATE POLICY companies_select_own
  ON public.companies FOR SELECT
  TO authenticated
  USING (id = private.current_company_id());

CREATE POLICY companies_update_admin
  ON public.companies FOR UPDATE
  TO authenticated
  USING (id = private.current_company_id() AND private.is_admin())
  WITH CHECK (id = private.current_company_id() AND private.is_admin());

-- branches
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches FORCE ROW LEVEL SECURITY;

CREATE POLICY branches_select_own
  ON public.branches FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id());

CREATE POLICY branches_manage_admin
  ON public.branches FOR ALL
  TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin())
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin());

-- user_profiles
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles FORCE ROW LEVEL SECURITY;

CREATE POLICY user_profiles_select_own_company
  ON public.user_profiles FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id());

CREATE POLICY user_profiles_insert_admin
  ON public.user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin());

CREATE POLICY user_profiles_update_admin
  ON public.user_profiles FOR UPDATE
  TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin())
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin());

CREATE POLICY user_profiles_delete_admin
  ON public.user_profiles FOR DELETE
  TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin());

-- teams
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams FORCE ROW LEVEL SECURITY;

CREATE POLICY teams_select_own_company
  ON public.teams FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id());

CREATE POLICY teams_manage_admin
  ON public.teams FOR ALL
  TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin())
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin());

-- team_members
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members FORCE ROW LEVEL SECURITY;

CREATE POLICY team_members_select_own_company
  ON public.team_members FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id());

CREATE POLICY team_members_manage_admin
  ON public.team_members FOR ALL
  TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin())
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin());

-- platform_support_access_logs (solo lectura para admin de la empresa cliente)
ALTER TABLE public.platform_support_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_support_access_logs FORCE ROW LEVEL SECURITY;

CREATE POLICY support_access_logs_select_admin
  ON public.platform_support_access_logs FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin());
