-- ============================================================================
-- Migración 03: Actividades y tareas (Mi día)
-- Kawah CRM — Fase 0, Entrega 3
--
-- * Actividad: algo que ya ocurrió (llamada, WhatsApp registrado a mano, visita,
--   correo, reunión o nota), ligada a un lead, cuenta, contacto u oportunidad.
-- * Tarea: acción pendiente con fecha y responsable (RF-07).
-- * La primera actividad de contacto sobre un lead marca su primer contacto (RF-08).
-- * Al convertir un lead, sus actividades y tareas pasan a la cuenta creada.
-- ============================================================================

CREATE TYPE public.activity_type AS ENUM ('call', 'whatsapp', 'visit', 'email', 'meeting', 'note');
CREATE TYPE public.task_status AS ENUM ('open', 'done');

-- Última actividad: alimenta "oportunidades sin actividad reciente" en Mi día
ALTER TABLE public.leads         ADD COLUMN last_activity_at timestamptz;
ALTER TABLE public.opportunities ADD COLUMN last_activity_at timestamptz;
ALTER TABLE public.accounts      ADD COLUMN last_activity_at timestamptz;

-- ----------------------------------------------------------------------------
-- 1. Actividades
-- ----------------------------------------------------------------------------
CREATE TABLE public.activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  type public.activity_type NOT NULL,
  body text NOT NULL CHECK (length(trim(body)) > 0 AND length(body) <= 5000),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  lead_id uuid,
  account_id uuid,
  contact_id uuid,
  opportunity_id uuid,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  team_id uuid,
  source_system public.source_system,
  source_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, lead_id)        REFERENCES public.leads(company_id, id)         ON DELETE CASCADE,
  FOREIGN KEY (company_id, account_id)     REFERENCES public.accounts(company_id, id)      ON DELETE CASCADE,
  FOREIGN KEY (company_id, contact_id)     REFERENCES public.contacts(company_id, id)      ON DELETE SET NULL (contact_id),
  FOREIGN KEY (company_id, opportunity_id) REFERENCES public.opportunities(company_id, id) ON DELETE SET NULL (opportunity_id),
  FOREIGN KEY (company_id, owner_id)       REFERENCES public.user_profiles(company_id, id),
  FOREIGN KEY (company_id, team_id)        REFERENCES public.teams(company_id, id)         ON DELETE SET NULL (team_id),
  CONSTRAINT activities_has_parent CHECK (num_nonnulls(lead_id, account_id, opportunity_id) > 0),
  CHECK ((source_system IS NULL) = (source_id IS NULL))
);
CREATE INDEX idx_activities_lead    ON public.activities(lead_id, occurred_at DESC)        WHERE lead_id IS NOT NULL;
CREATE INDEX idx_activities_account ON public.activities(account_id, occurred_at DESC)     WHERE account_id IS NOT NULL;
CREATE INDEX idx_activities_opp     ON public.activities(opportunity_id, occurred_at DESC) WHERE opportunity_id IS NOT NULL;
CREATE INDEX idx_activities_owner   ON public.activities(company_id, owner_id, occurred_at DESC);
CREATE TRIGGER trg_activities_updated_at BEFORE UPDATE ON public.activities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Completa la cuenta desde la oportunidad o el contacto, para que la ficha la muestre
CREATE OR REPLACE FUNCTION private.fill_parent_account()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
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
CREATE TRIGGER trg_activities_fill_account BEFORE INSERT OR UPDATE ON public.activities
  FOR EACH ROW EXECUTE FUNCTION private.fill_parent_account();

-- Última actividad y primer contacto del lead (RF-08)
CREATE OR REPLACE FUNCTION private.activities_after_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.lead_id IS NOT NULL THEN
    UPDATE public.leads
    SET last_activity_at = greatest(coalesce(last_activity_at, NEW.occurred_at), NEW.occurred_at),
        first_contact_at = CASE
          WHEN NEW.type <> 'note' AND first_contact_at IS NULL THEN NEW.occurred_at
          ELSE first_contact_at END,
        status = CASE
          WHEN NEW.type <> 'note' AND status = 'new' THEN 'attempting_contact'::public.lead_status
          ELSE status END
    WHERE id = NEW.lead_id AND company_id = NEW.company_id;
  END IF;
  IF NEW.opportunity_id IS NOT NULL THEN
    UPDATE public.opportunities
    SET last_activity_at = greatest(coalesce(last_activity_at, NEW.occurred_at), NEW.occurred_at)
    WHERE id = NEW.opportunity_id AND company_id = NEW.company_id;
  END IF;
  IF NEW.account_id IS NOT NULL THEN
    UPDATE public.accounts
    SET last_activity_at = greatest(coalesce(last_activity_at, NEW.occurred_at), NEW.occurred_at)
    WHERE id = NEW.account_id AND company_id = NEW.company_id;
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_activities_after_insert AFTER INSERT ON public.activities
  FOR EACH ROW EXECUTE FUNCTION private.activities_after_insert();

-- ----------------------------------------------------------------------------
-- 2. Tareas
-- ----------------------------------------------------------------------------
CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(trim(title)) > 0 AND length(title) <= 200),
  notes text CHECK (length(notes) <= 2000),
  due_date date NOT NULL,                 -- día en hora de Bogotá
  due_time time,                          -- opcional
  status public.task_status NOT NULL DEFAULT 'open',
  completed_at timestamptz,
  assigned_to uuid NOT NULL,
  team_id uuid,
  lead_id uuid,
  account_id uuid,
  contact_id uuid,
  opportunity_id uuid,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, assigned_to)    REFERENCES public.user_profiles(company_id, id),
  FOREIGN KEY (company_id, team_id)        REFERENCES public.teams(company_id, id)         ON DELETE SET NULL (team_id),
  FOREIGN KEY (company_id, lead_id)        REFERENCES public.leads(company_id, id)         ON DELETE CASCADE,
  FOREIGN KEY (company_id, account_id)     REFERENCES public.accounts(company_id, id)      ON DELETE CASCADE,
  FOREIGN KEY (company_id, contact_id)     REFERENCES public.contacts(company_id, id)      ON DELETE SET NULL (contact_id),
  FOREIGN KEY (company_id, opportunity_id) REFERENCES public.opportunities(company_id, id) ON DELETE SET NULL (opportunity_id),
  CHECK ((status = 'done') = (completed_at IS NOT NULL))
);
CREATE INDEX idx_tasks_my_day   ON public.tasks(company_id, assigned_to, due_date) WHERE status = 'open';
CREATE INDEX idx_tasks_lead     ON public.tasks(lead_id)    WHERE lead_id IS NOT NULL;
CREATE INDEX idx_tasks_account  ON public.tasks(account_id) WHERE account_id IS NOT NULL;
CREATE TRIGGER trg_tasks_updated_at BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_tasks_fill_account BEFORE INSERT OR UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION private.fill_parent_account();

CREATE OR REPLACE FUNCTION private.tasks_before_write()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'done' AND NEW.completed_at IS NULL THEN
    NEW.completed_at := now();
  ELSIF NEW.status = 'open' THEN
    NEW.completed_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_tasks_before_write BEFORE INSERT OR UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION private.tasks_before_write();

-- ----------------------------------------------------------------------------
-- 3. Al convertir un lead, su historial pasa a la cuenta
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.leads_after_convert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'converted' AND OLD.status <> 'converted' AND NEW.converted_account_id IS NOT NULL THEN
    UPDATE public.activities
    SET account_id = NEW.converted_account_id,
        contact_id = coalesce(contact_id, NEW.converted_contact_id)
    WHERE lead_id = NEW.id AND company_id = NEW.company_id AND account_id IS NULL;

    UPDATE public.tasks
    SET account_id = NEW.converted_account_id,
        contact_id = coalesce(contact_id, NEW.converted_contact_id),
        opportunity_id = coalesce(opportunity_id, NEW.converted_opportunity_id)
    WHERE lead_id = NEW.id AND company_id = NEW.company_id AND account_id IS NULL;

    UPDATE public.accounts a
    SET last_activity_at = greatest(a.last_activity_at, NEW.last_activity_at)
    WHERE a.id = NEW.converted_account_id AND NEW.last_activity_at IS NOT NULL;
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_leads_after_convert AFTER UPDATE OF status ON public.leads
  FOR EACH ROW EXECUTE FUNCTION private.leads_after_convert();

-- ============================================================================
-- 4. RLS
--    Actividades: se ven si se ve alguno de sus registros padre (lead, cuenta u
--    oportunidad); las subconsultas aplican la RLS de esas tablas.
--    Tareas: las propias, las de mi equipo, o toda la empresa para admin/gerente.
-- ============================================================================
CREATE OR REPLACE FUNCTION private.can_see_parent(p_lead uuid, p_account uuid, p_opportunity uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT (p_lead IS NOT NULL AND EXISTS (SELECT 1 FROM public.leads WHERE id = p_lead))
      OR (p_account IS NOT NULL AND EXISTS (SELECT 1 FROM public.accounts WHERE id = p_account))
      OR (p_opportunity IS NOT NULL AND EXISTS (SELECT 1 FROM public.opportunities WHERE id = p_opportunity));
$$;
GRANT EXECUTE ON FUNCTION private.can_see_parent(uuid, uuid, uuid) TO authenticated;

ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities FORCE ROW LEVEL SECURITY;
CREATE POLICY activities_select ON public.activities FOR SELECT TO authenticated
  USING (company_id = private.current_company_id()
         AND private.can_see_parent(lead_id, account_id, opportunity_id));
CREATE POLICY activities_insert ON public.activities FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id()
              AND owner_id = auth.uid()
              AND private.can_see_parent(lead_id, account_id, opportunity_id));
CREATE POLICY activities_update ON public.activities FOR UPDATE TO authenticated
  USING (company_id = private.current_company_id()
         AND (owner_id = auth.uid() OR private.is_admin_or_manager()))
  WITH CHECK (company_id = private.current_company_id()
              AND private.can_see_parent(lead_id, account_id, opportunity_id));
CREATE POLICY activities_delete ON public.activities FOR DELETE TO authenticated
  USING (company_id = private.current_company_id()
         AND (owner_id = auth.uid() OR private.is_admin_or_manager()));

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks FORCE ROW LEVEL SECURITY;
CREATE POLICY tasks_select ON public.tasks FOR SELECT TO authenticated
  USING (company_id = private.current_company_id()
         AND private.can_access_record(assigned_to, team_id));
CREATE POLICY tasks_insert ON public.tasks FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id()
              AND private.can_access_record(assigned_to, team_id)
              AND (num_nonnulls(lead_id, account_id, opportunity_id) = 0
                   OR private.can_see_parent(lead_id, account_id, opportunity_id)));
CREATE POLICY tasks_update ON public.tasks FOR UPDATE TO authenticated
  USING (company_id = private.current_company_id()
         AND private.can_access_record(assigned_to, team_id))
  WITH CHECK (company_id = private.current_company_id()
              AND private.can_access_record(assigned_to, team_id));
CREATE POLICY tasks_delete ON public.tasks FOR DELETE TO authenticated
  USING (company_id = private.current_company_id()
         AND (created_by = auth.uid() OR private.is_admin_or_manager()));
