-- ============================================================================
-- Migración 04: Casos de soporte
-- Kawah CRM — Fase 0, Entrega 4
--
-- * Caso: solicitud de soporte, consulta o incidente [C], ligado a una cuenta y
--   opcionalmente a un contacto, con prioridad, estado, responsable, fechas y
--   sistema de origen (KawahPOS o Kawah Tech) [C] (RF-06, RF-12).
-- * Número consecutivo por empresa (#1, #2…) para referirse al caso.
-- * Permisos (matriz del spec): admin, gerente y soporte gestionan casos;
--   el vendedor solo ve los casos de las cuentas que ve [S].
-- * Actividades y tareas pueden ligarse a un caso.
-- ============================================================================

CREATE TYPE public.case_type     AS ENUM ('support_request', 'question', 'incident');
CREATE TYPE public.case_priority AS ENUM ('low', 'normal', 'high', 'urgent');
CREATE TYPE public.case_status   AS ENUM ('open', 'in_progress', 'waiting_customer', 'resolved', 'closed');

-- ----------------------------------------------------------------------------
-- 1. Consecutivo por empresa
-- ----------------------------------------------------------------------------
CREATE TABLE public.case_counters (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  last_number integer NOT NULL DEFAULT 0
);
ALTER TABLE public.case_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_counters FORCE ROW LEVEL SECURITY;
-- Sin políticas: solo lo usa el trigger (SECURITY DEFINER).

-- ----------------------------------------------------------------------------
-- 2. Casos
-- ----------------------------------------------------------------------------
CREATE TABLE public.cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  number integer NOT NULL,
  subject text NOT NULL CHECK (length(trim(subject)) > 0 AND length(subject) <= 200),
  description text CHECK (length(description) <= 5000),
  type public.case_type NOT NULL,
  priority public.case_priority NOT NULL DEFAULT 'normal',
  status public.case_status NOT NULL DEFAULT 'open',
  account_id uuid NOT NULL,
  contact_id uuid,
  assigned_to uuid,
  source_system public.source_system,           -- POS relacionado con el caso, si aplica
  resolution text CHECK (length(resolution) <= 5000),
  opened_at timestamptz NOT NULL DEFAULT now(),
  first_response_at timestamptz,
  resolved_at timestamptz,
  closed_at timestamptz,
  last_activity_at timestamptz,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, number),
  UNIQUE (company_id, id),
  FOREIGN KEY (company_id, account_id)  REFERENCES public.accounts(company_id, id) ON DELETE CASCADE,
  FOREIGN KEY (company_id, contact_id)  REFERENCES public.contacts(company_id, id) ON DELETE SET NULL (contact_id),
  FOREIGN KEY (company_id, assigned_to) REFERENCES public.user_profiles(company_id, id) ON DELETE SET NULL (assigned_to)
);
CREATE INDEX idx_cases_open     ON public.cases(company_id, status, priority) WHERE status NOT IN ('resolved', 'closed');
CREATE INDEX idx_cases_assigned ON public.cases(company_id, assigned_to) WHERE status NOT IN ('resolved', 'closed');
CREATE INDEX idx_cases_account  ON public.cases(account_id, opened_at DESC);
CREATE TRIGGER trg_cases_updated_at BEFORE UPDATE ON public.cases
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION private.cases_before_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.case_counters (company_id, last_number)
  VALUES (NEW.company_id, 1)
  ON CONFLICT (company_id) DO UPDATE SET last_number = public.case_counters.last_number + 1
  RETURNING last_number INTO NEW.number;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_cases_number BEFORE INSERT ON public.cases
  FOR EACH ROW EXECUTE FUNCTION private.cases_before_insert();

-- Fechas de resolución y cierre; al reabrir se limpian (F3.3)
CREATE OR REPLACE FUNCTION private.cases_before_write()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.number := OLD.number;  -- el consecutivo no se edita
  END IF;

  IF NEW.status IN ('resolved', 'closed') THEN
    NEW.resolved_at := coalesce(NEW.resolved_at, now());
  ELSE
    NEW.resolved_at := NULL;
  END IF;

  IF NEW.status = 'closed' THEN
    NEW.closed_at := coalesce(NEW.closed_at, now());
  ELSE
    NEW.closed_at := NULL;
  END IF;

  IF NEW.first_response_at IS NULL AND NEW.status <> 'open' THEN
    NEW.first_response_at := now();
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_cases_before_write BEFORE INSERT OR UPDATE ON public.cases
  FOR EACH ROW EXECUTE FUNCTION private.cases_before_write();

-- ----------------------------------------------------------------------------
-- 3. Actividades y tareas ligadas a casos
-- ----------------------------------------------------------------------------
ALTER TABLE public.activities ADD COLUMN case_id uuid;
ALTER TABLE public.activities
  ADD FOREIGN KEY (company_id, case_id) REFERENCES public.cases(company_id, id) ON DELETE CASCADE;
CREATE INDEX idx_activities_case ON public.activities(case_id, occurred_at DESC) WHERE case_id IS NOT NULL;
ALTER TABLE public.activities DROP CONSTRAINT activities_has_parent;
ALTER TABLE public.activities ADD CONSTRAINT activities_has_parent
  CHECK (num_nonnulls(lead_id, account_id, opportunity_id, case_id) > 0);

ALTER TABLE public.tasks ADD COLUMN case_id uuid;
ALTER TABLE public.tasks
  ADD FOREIGN KEY (company_id, case_id) REFERENCES public.cases(company_id, id) ON DELETE CASCADE;
CREATE INDEX idx_tasks_case ON public.tasks(case_id) WHERE case_id IS NOT NULL;

-- La cuenta se completa también desde el caso
CREATE OR REPLACE FUNCTION private.fill_parent_account()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.account_id IS NULL AND NEW.case_id IS NOT NULL THEN
    SELECT account_id INTO NEW.account_id FROM public.cases
    WHERE id = NEW.case_id AND company_id = NEW.company_id;
  END IF;
  IF NEW.account_id IS NULL AND NEW.opportunity_id IS NOT NULL THEN
    SELECT account_id INTO NEW.account_id FROM public.opportunities
    WHERE id = NEW.opportunity_id AND company_id = NEW.company_id;
  END IF;
  IF NEW.account_id IS NULL AND NEW.contact_id IS NOT NULL THEN
    SELECT account_id INTO NEW.account_id FROM public.contacts
    WHERE id = NEW.contact_id AND company_id = NEW.company_id;
  END IF;
  RETURN NEW;
END;
$$;

-- Última actividad del caso; la primera actividad de soporte cuenta como primera respuesta
CREATE OR REPLACE FUNCTION private.activities_after_insert_case()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.case_id IS NOT NULL THEN
    UPDATE public.cases
    SET last_activity_at = greatest(coalesce(last_activity_at, NEW.occurred_at), NEW.occurred_at),
        first_response_at = CASE
          WHEN first_response_at IS NULL AND NEW.type <> 'note' THEN NEW.occurred_at
          ELSE first_response_at END
    WHERE id = NEW.case_id AND company_id = NEW.company_id;
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_activities_after_insert_case AFTER INSERT ON public.activities
  FOR EACH ROW EXECUTE FUNCTION private.activities_after_insert_case();

-- ----------------------------------------------------------------------------
-- 4. RLS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.can_manage_cases()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT private.current_user_role() IN ('admin'::public.user_role, 'manager'::public.user_role, 'support'::public.user_role);
$$;
GRANT EXECUTE ON FUNCTION private.can_manage_cases() TO authenticated;

ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cases FORCE ROW LEVEL SECURITY;
-- Ver: quien gestiona casos ve todos; el vendedor, los de las cuentas que ve
CREATE POLICY cases_select ON public.cases FOR SELECT TO authenticated
  USING (company_id = private.current_company_id()
         AND (private.can_manage_cases()
              OR EXISTS (SELECT 1 FROM public.accounts a WHERE a.id = cases.account_id)));
CREATE POLICY cases_insert ON public.cases FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id() AND private.can_manage_cases());
CREATE POLICY cases_update ON public.cases FOR UPDATE TO authenticated
  USING (company_id = private.current_company_id() AND private.can_manage_cases())
  WITH CHECK (company_id = private.current_company_id() AND private.can_manage_cases());
CREATE POLICY cases_delete ON public.cases FOR DELETE TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager());

-- Visibilidad de actividades y tareas: se agrega el caso como registro padre
CREATE OR REPLACE FUNCTION private.can_see_parent(
  p_lead uuid, p_account uuid, p_opportunity uuid, p_case uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT private.can_see_parent(p_lead, p_account, p_opportunity)
      OR (p_case IS NOT NULL AND EXISTS (SELECT 1 FROM public.cases WHERE id = p_case));
$$;
GRANT EXECUTE ON FUNCTION private.can_see_parent(uuid, uuid, uuid, uuid) TO authenticated;

DROP POLICY activities_select ON public.activities;
DROP POLICY activities_insert ON public.activities;
DROP POLICY activities_update ON public.activities;
CREATE POLICY activities_select ON public.activities FOR SELECT TO authenticated
  USING (company_id = private.current_company_id()
         AND private.can_see_parent(lead_id, account_id, opportunity_id, case_id));
CREATE POLICY activities_insert ON public.activities FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id()
              AND owner_id = auth.uid()
              AND private.can_see_parent(lead_id, account_id, opportunity_id, case_id)
              -- en un caso solo registra quien gestiona casos (el vendedor solo ve)
              AND (case_id IS NULL OR private.can_manage_cases()));
CREATE POLICY activities_update ON public.activities FOR UPDATE TO authenticated
  USING (company_id = private.current_company_id()
         AND (owner_id = auth.uid() OR private.is_admin_or_manager()))
  WITH CHECK (company_id = private.current_company_id()
              AND private.can_see_parent(lead_id, account_id, opportunity_id, case_id));

DROP POLICY tasks_insert ON public.tasks;
CREATE POLICY tasks_insert ON public.tasks FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id()
              AND private.can_access_record(assigned_to, team_id)
              AND (num_nonnulls(lead_id, account_id, opportunity_id, case_id) = 0
                   OR private.can_see_parent(lead_id, account_id, opportunity_id, case_id)));
