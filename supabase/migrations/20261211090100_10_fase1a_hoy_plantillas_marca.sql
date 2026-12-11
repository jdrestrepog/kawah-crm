-- ============================================================================
-- Migración 10: Entrega 1A — Rol asistente, tipo de tarea, plantillas y marca
-- Kawah CRM — Fase 1, Entrega 1A (RF-29, RF-30, RF-31, RF-34, RF-35, RF-51)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Separar visibilidad de toda la empresa vs. configuración
--    - private.sees_whole_company(): admin, manager, assistant
--    - private.is_admin_or_manager(): admin, manager (configuración y borrado)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.sees_whole_company()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT private.current_user_role() IN (
    'admin'::public.user_role,
    'manager'::public.user_role,
    'assistant'::public.user_role
  );
$$;

GRANT EXECUTE ON FUNCTION private.sees_whole_company() TO authenticated;

-- Actualizar private.can_access_record para usar sees_whole_company()
-- Esto habilita al asistente a ver toda la empresa y crear/reprogramar/reasignar tareas.
CREATE OR REPLACE FUNCTION private.can_access_record(p_owner_id uuid, p_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT private.sees_whole_company()
      OR p_owner_id = auth.uid()
      OR (p_team_id IS NOT NULL AND p_team_id = ANY (private.user_team_ids()));
$$;

-- ----------------------------------------------------------------------------
-- 2. Tipo de tarea y referencia futura a campaña (RF-31)
-- ----------------------------------------------------------------------------
CREATE TYPE public.task_type AS ENUM ('call', 'whatsapp', 'meeting', 'demo', 'other');

ALTER TABLE public.tasks
  ADD COLUMN task_type public.task_type NOT NULL DEFAULT 'other',
  ADD COLUMN campaign_id uuid;

CREATE INDEX idx_tasks_company_due_type ON public.tasks(company_id, due_date, task_type);

-- ----------------------------------------------------------------------------
-- 3. Plantillas de mensaje (RF-34)
--    Solo admin y manager crean/editan; todos los roles de la empresa leen.
-- ----------------------------------------------------------------------------
CREATE TYPE public.message_channel AS ENUM ('whatsapp', 'email');
CREATE TYPE public.message_purpose AS ENUM ('transactional', 'marketing');

CREATE TABLE public.message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  channel public.message_channel NOT NULL,
  purpose public.message_purpose NOT NULL DEFAULT 'transactional',
  name text NOT NULL CHECK (length(trim(name)) > 0 AND length(name) <= 120),
  subject text CHECK (subject IS NULL OR length(subject) <= 200),
  body text NOT NULL CHECK (length(trim(body)) > 0 AND length(body) <= 5000),
  active boolean NOT NULL DEFAULT true,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (channel = 'email' OR subject IS NULL),
  UNIQUE (company_id, id)
);

CREATE INDEX idx_message_templates_company_channel
  ON public.message_templates(company_id, channel, active);

CREATE TRIGGER trg_message_templates_updated_at
  BEFORE UPDATE ON public.message_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.message_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_templates FORCE ROW LEVEL SECURITY;

CREATE POLICY message_templates_select
  ON public.message_templates FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id());

CREATE POLICY message_templates_insert_admin_manager
  ON public.message_templates FOR INSERT
  TO authenticated
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin_or_manager());

CREATE POLICY message_templates_update_admin_manager
  ON public.message_templates FOR UPDATE
  TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager())
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin_or_manager());

CREATE POLICY message_templates_delete_admin_manager
  ON public.message_templates FOR DELETE
  TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager());

-- ----------------------------------------------------------------------------
-- 4. Datos básicos de marca de la empresa (RF-51, 1:1 con companies)
--    Solo el admin edita; todos los roles de la empresa leen para variables.
-- ----------------------------------------------------------------------------
CREATE TABLE public.company_branding (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  trade_name text CHECK (trade_name IS NULL OR length(trade_name) <= 120),
  legal_name text CHECK (legal_name IS NULL OR length(legal_name) <= 160),
  tax_id text CHECK (tax_id IS NULL OR length(tax_id) <= 40),
  phone text CHECK (phone IS NULL OR length(phone) <= 40),
  whatsapp text CHECK (whatsapp IS NULL OR length(whatsapp) <= 40),
  contact_email text CHECK (contact_email IS NULL OR length(contact_email) <= 160),
  address text CHECK (address IS NULL OR length(address) <= 200),
  city text CHECK (city IS NULL OR length(city) <= 100),
  website text CHECK (website IS NULL OR length(website) <= 200),
  business_hours text CHECK (business_hours IS NULL OR length(business_hours) <= 200),
  signature text CHECK (signature IS NULL OR length(signature) <= 500),
  updated_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_company_branding_updated_at
  BEFORE UPDATE ON public.company_branding
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.company_branding ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_branding FORCE ROW LEVEL SECURITY;

CREATE POLICY company_branding_select
  ON public.company_branding FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id());

CREATE POLICY company_branding_insert_admin
  ON public.company_branding FOR INSERT
  TO authenticated
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin());

CREATE POLICY company_branding_update_admin
  ON public.company_branding FOR UPDATE
  TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin())
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin());
