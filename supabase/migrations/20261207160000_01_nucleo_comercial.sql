-- ============================================================================
-- Migración 01: Núcleo comercial (leads, cuentas, contactos, oportunidades)
-- Kawah CRM — Fase 0, Entrega 2
--
-- Modelo de pipeline (decisión 7-dic-2026, estándar de mercado):
--   * Lead: estados fijos Nuevo → Intento de contacto → Contactado,
--     Seguimiento futuro, Descartado (con motivo) o Convertido.
--   * Al calificar, el lead se convierte (convert_lead) en cuenta + contacto
--     y, si aplica, una oportunidad.
--   * Oportunidad: etapas configurables por empresa. Por defecto:
--     Calificado → Demostración agendada → Demostración realizada →
--     Propuesta → Negociación → Ganado | Perdido (Perdido exige motivo).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Claves compuestas para garantizar misma empresa en las FK
-- ----------------------------------------------------------------------------
ALTER TABLE public.user_profiles ADD CONSTRAINT user_profiles_company_id_id_key UNIQUE (company_id, id);
ALTER TABLE public.teams         ADD CONSTRAINT teams_company_id_id_key         UNIQUE (company_id, id);

-- ----------------------------------------------------------------------------
-- 1. Enums
-- ----------------------------------------------------------------------------
CREATE TYPE public.lead_status AS ENUM (
  'new',                -- Nuevo
  'attempting_contact', -- Intento de contacto
  'contacted',          -- Contactado
  'future_followup',    -- Seguimiento futuro
  'converted',          -- Convertido (calificado)
  'discarded'           -- Descartado
);
CREATE TYPE public.account_kind   AS ENUM ('business', 'person');
CREATE TYPE public.account_status AS ENUM ('prospect', 'customer', 'former_customer');
CREATE TYPE public.stage_kind     AS ENUM ('open', 'won', 'lost');
CREATE TYPE public.opportunity_status AS ENUM ('open', 'won', 'lost');

-- ----------------------------------------------------------------------------
-- 2. Funciones de normalización (duplicados RF-03)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.normalize_document(p text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT NULLIF(upper(regexp_replace(coalesce(p, ''), '[^0-9A-Za-z]', '', 'g')), '');
$$;

CREATE OR REPLACE FUNCTION public.normalize_phone(p text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  -- Solo dígitos; quita el indicativo 57 si quedan 12 dígitos
  SELECT NULLIF(
    CASE
      WHEN length(regexp_replace(coalesce(p, ''), '\D', '', 'g')) = 12
       AND regexp_replace(p, '\D', '', 'g') LIKE '57%'
      THEN substr(regexp_replace(p, '\D', '', 'g'), 3)
      ELSE regexp_replace(coalesce(p, ''), '\D', '', 'g')
    END, '');
$$;

CREATE OR REPLACE FUNCTION public.normalize_email(p text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT NULLIF(lower(trim(coalesce(p, ''))), '');
$$;

-- ----------------------------------------------------------------------------
-- 3. Visibilidad de registros (RF-13)
--    Admin y gerente: toda la empresa. Vendedor: propios o de sus equipos.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.can_access_record(p_owner_id uuid, p_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT private.is_admin_or_manager()
      OR p_owner_id = auth.uid()
      OR (p_team_id IS NOT NULL AND p_team_id = ANY (private.user_team_ids()));
$$;

CREATE OR REPLACE FUNCTION private.is_support()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT private.current_user_role() = 'support'::public.user_role;
$$;

GRANT EXECUTE ON FUNCTION private.can_access_record(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_support() TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Pipelines y etapas (RF-04)
-- ----------------------------------------------------------------------------
CREATE TABLE public.pipelines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, name),
  UNIQUE (company_id, id)
);
CREATE UNIQUE INDEX uq_pipelines_default ON public.pipelines(company_id) WHERE is_default;
CREATE TRIGGER trg_pipelines_updated_at BEFORE UPDATE ON public.pipelines
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.pipeline_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  pipeline_id uuid NOT NULL,
  name text NOT NULL,
  position integer NOT NULL,
  kind public.stage_kind NOT NULL DEFAULT 'open',
  probability smallint NOT NULL DEFAULT 0 CHECK (probability BETWEEN 0 AND 100),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, pipeline_id) REFERENCES public.pipelines(company_id, id) ON DELETE CASCADE,
  UNIQUE (pipeline_id, name),
  UNIQUE (company_id, id)
);
CREATE INDEX idx_pipeline_stages_pipeline ON public.pipeline_stages(pipeline_id, position);
CREATE TRIGGER trg_pipeline_stages_updated_at BEFORE UPDATE ON public.pipeline_stages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Motivos (pérdida de oportunidad y descarte de lead) (RF-05)
-- ----------------------------------------------------------------------------
CREATE TABLE public.loss_reasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  applies_to_leads boolean NOT NULL DEFAULT true,
  applies_to_opportunities boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, name),
  UNIQUE (company_id, id)
);
CREATE TRIGGER trg_loss_reasons_updated_at BEFORE UPDATE ON public.loss_reasons
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. Cuentas
-- ----------------------------------------------------------------------------
CREATE TABLE public.accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) > 0),
  kind public.account_kind NOT NULL DEFAULT 'business',
  status public.account_status NOT NULL DEFAULT 'prospect',
  document_type text,
  document text,
  document_normalized text GENERATED ALWAYS AS (public.normalize_document(document)) STORED,
  phone text,
  phone_normalized text GENERATED ALWAYS AS (public.normalize_phone(phone)) STORED,
  email text,
  email_normalized text GENERATED ALWAYS AS (public.normalize_email(email)) STORED,
  city text,
  address text,
  industry text,
  notes text,
  owner_id uuid NOT NULL,
  team_id uuid,
  source_system public.source_system,
  source_id text,
  archived_at timestamptz,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, owner_id) REFERENCES public.user_profiles(company_id, id),
  FOREIGN KEY (company_id, team_id)  REFERENCES public.teams(company_id, id) ON DELETE SET NULL (team_id),
  CHECK ((source_system IS NULL) = (source_id IS NULL)),
  UNIQUE (company_id, id)
);
CREATE INDEX idx_accounts_company_owner ON public.accounts(company_id, owner_id);
CREATE INDEX idx_accounts_company_team  ON public.accounts(company_id, team_id);
CREATE INDEX idx_accounts_document ON public.accounts(company_id, document_normalized) WHERE document_normalized IS NOT NULL;
CREATE INDEX idx_accounts_phone    ON public.accounts(company_id, phone_normalized)    WHERE phone_normalized IS NOT NULL;
CREATE INDEX idx_accounts_email    ON public.accounts(company_id, email_normalized)    WHERE email_normalized IS NOT NULL;
CREATE TRIGGER trg_accounts_updated_at BEFORE UPDATE ON public.accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. Contactos (N:1 cuenta; la visibilidad se hereda de la cuenta)
-- ----------------------------------------------------------------------------
CREATE TABLE public.contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  account_id uuid NOT NULL,
  first_name text NOT NULL CHECK (length(trim(first_name)) > 0),
  last_name text,
  job_title text,
  document_type text,
  document text,
  document_normalized text GENERATED ALWAYS AS (public.normalize_document(document)) STORED,
  phone text,
  phone_normalized text GENERATED ALWAYS AS (public.normalize_phone(phone)) STORED,
  email text,
  email_normalized text GENERATED ALWAYS AS (public.normalize_email(email)) STORED,
  is_primary boolean NOT NULL DEFAULT false,
  notes text,
  source_system public.source_system,
  source_id text,
  archived_at timestamptz,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, account_id) REFERENCES public.accounts(company_id, id) ON DELETE CASCADE,
  CHECK ((source_system IS NULL) = (source_id IS NULL)),
  UNIQUE (company_id, id)
);
CREATE INDEX idx_contacts_account ON public.contacts(account_id);
CREATE INDEX idx_contacts_phone ON public.contacts(company_id, phone_normalized) WHERE phone_normalized IS NOT NULL;
CREATE INDEX idx_contacts_email ON public.contacts(company_id, email_normalized) WHERE email_normalized IS NOT NULL;
CREATE TRIGGER trg_contacts_updated_at BEFORE UPDATE ON public.contacts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. Leads
-- ----------------------------------------------------------------------------
CREATE TABLE public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  first_name text NOT NULL CHECK (length(trim(first_name)) > 0),
  last_name text,
  business_name text,
  document_type text,
  document text,
  document_normalized text GENERATED ALWAYS AS (public.normalize_document(document)) STORED,
  phone text,
  phone_normalized text GENERATED ALWAYS AS (public.normalize_phone(phone)) STORED,
  email text,
  email_normalized text GENERATED ALWAYS AS (public.normalize_email(email)) STORED,
  city text,
  source text NOT NULL DEFAULT 'manual',      -- manual, importación, formulario, referido, etc.
  is_inbound boolean NOT NULL DEFAULT false,  -- entrante: cuenta para la meta de primer contacto
  interest text,                              -- p. ej. KawahPOS, Kawah Tech
  status public.lead_status NOT NULL DEFAULT 'new',
  discard_reason_id uuid,
  discard_notes text,
  first_contact_at timestamptz,
  follow_up_on date,
  owner_id uuid NOT NULL,
  team_id uuid,
  converted_at timestamptz,
  converted_account_id uuid,
  converted_contact_id uuid,
  converted_opportunity_id uuid,
  notes text,
  archived_at timestamptz,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, owner_id) REFERENCES public.user_profiles(company_id, id),
  FOREIGN KEY (company_id, team_id)  REFERENCES public.teams(company_id, id) ON DELETE SET NULL (team_id),
  FOREIGN KEY (company_id, discard_reason_id) REFERENCES public.loss_reasons(company_id, id),
  FOREIGN KEY (company_id, converted_account_id) REFERENCES public.accounts(company_id, id) ON DELETE SET NULL (converted_account_id),
  FOREIGN KEY (company_id, converted_contact_id) REFERENCES public.contacts(company_id, id) ON DELETE SET NULL (converted_contact_id),
  CHECK (status <> 'discarded' OR discard_reason_id IS NOT NULL),
  CHECK (status <> 'converted' OR converted_account_id IS NOT NULL OR converted_at IS NOT NULL),
  UNIQUE (company_id, id)
);
CREATE INDEX idx_leads_company_status ON public.leads(company_id, status);
CREATE INDEX idx_leads_company_owner  ON public.leads(company_id, owner_id);
CREATE INDEX idx_leads_company_team   ON public.leads(company_id, team_id);
CREATE INDEX idx_leads_created        ON public.leads(company_id, created_at DESC);
CREATE INDEX idx_leads_document ON public.leads(company_id, document_normalized) WHERE document_normalized IS NOT NULL;
CREATE INDEX idx_leads_phone    ON public.leads(company_id, phone_normalized)    WHERE phone_normalized IS NOT NULL;
CREATE INDEX idx_leads_email    ON public.leads(company_id, email_normalized)    WHERE email_normalized IS NOT NULL;
CREATE TRIGGER trg_leads_updated_at BEFORE UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Primer contacto humano (RF-08): se marca la primera vez que el lead sale de "Nuevo".
-- Las actividades (entrega 3) también lo marcarán.
CREATE OR REPLACE FUNCTION private.leads_before_write()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.first_contact_at IS NULL
     AND NEW.status IN ('attempting_contact', 'contacted', 'future_followup', 'converted')
     AND (TG_OP = 'INSERT' OR OLD.status = 'new') THEN
    NEW.first_contact_at := now();
  END IF;
  IF NEW.status = 'converted' AND NEW.converted_at IS NULL THEN
    NEW.converted_at := now();
  END IF;
  IF NEW.status <> 'discarded' THEN
    NEW.discard_reason_id := NULL;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_leads_before_write BEFORE INSERT OR UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION private.leads_before_write();

-- ----------------------------------------------------------------------------
-- 9. Oportunidades
-- ----------------------------------------------------------------------------
CREATE TABLE public.opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  account_id uuid NOT NULL,
  contact_id uuid,
  lead_id uuid,
  name text NOT NULL CHECK (length(trim(name)) > 0),
  pipeline_id uuid NOT NULL,
  stage_id uuid NOT NULL,
  status public.opportunity_status NOT NULL DEFAULT 'open',  -- derivado de la etapa
  amount bigint NOT NULL DEFAULT 0 CHECK (amount >= 0),      -- COP, pesos enteros
  expected_close_date date,
  loss_reason_id uuid,
  loss_notes text,
  closed_at timestamptz,
  stage_changed_at timestamptz NOT NULL DEFAULT now(),
  owner_id uuid NOT NULL,
  team_id uuid,
  notes text,
  archived_at timestamptz,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, account_id)  REFERENCES public.accounts(company_id, id) ON DELETE CASCADE,
  FOREIGN KEY (company_id, contact_id)  REFERENCES public.contacts(company_id, id) ON DELETE SET NULL (contact_id),
  FOREIGN KEY (company_id, lead_id)     REFERENCES public.leads(company_id, id)    ON DELETE SET NULL (lead_id),
  FOREIGN KEY (company_id, pipeline_id) REFERENCES public.pipelines(company_id, id),
  FOREIGN KEY (company_id, stage_id)    REFERENCES public.pipeline_stages(company_id, id),
  FOREIGN KEY (company_id, loss_reason_id) REFERENCES public.loss_reasons(company_id, id),
  FOREIGN KEY (company_id, owner_id)    REFERENCES public.user_profiles(company_id, id),
  FOREIGN KEY (company_id, team_id)     REFERENCES public.teams(company_id, id) ON DELETE SET NULL (team_id),
  CONSTRAINT opportunities_lost_requires_reason CHECK (status <> 'lost' OR loss_reason_id IS NOT NULL),
  UNIQUE (company_id, id)
);
CREATE INDEX idx_opps_board   ON public.opportunities(company_id, pipeline_id, stage_id) WHERE archived_at IS NULL;
CREATE INDEX idx_opps_account ON public.opportunities(account_id);
CREATE INDEX idx_opps_owner   ON public.opportunities(company_id, owner_id);
CREATE INDEX idx_opps_team    ON public.opportunities(company_id, team_id);
CREATE TRIGGER trg_opportunities_updated_at BEFORE UPDATE ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.leads ADD FOREIGN KEY (company_id, converted_opportunity_id)
  REFERENCES public.opportunities(company_id, id) ON DELETE SET NULL (converted_opportunity_id);

-- Estado derivado de la etapa, etapa dentro del pipeline y fechas de cierre
CREATE OR REPLACE FUNCTION private.opportunities_before_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_kind public.stage_kind;
  v_pipeline uuid;
BEGIN
  SELECT kind, pipeline_id INTO v_kind, v_pipeline
  FROM public.pipeline_stages WHERE id = NEW.stage_id AND company_id = NEW.company_id;

  IF v_pipeline IS NULL OR v_pipeline <> NEW.pipeline_id THEN
    RAISE EXCEPTION 'La etapa no pertenece al pipeline de la oportunidad';
  END IF;

  NEW.status := v_kind::text::public.opportunity_status;

  IF TG_OP = 'UPDATE' AND NEW.stage_id IS DISTINCT FROM OLD.stage_id THEN
    NEW.stage_changed_at := now();
  END IF;

  IF NEW.status = 'open' THEN
    NEW.closed_at := NULL;
    NEW.loss_reason_id := NULL;
  ELSIF NEW.closed_at IS NULL OR (TG_OP = 'UPDATE' AND OLD.status = 'open') THEN
    NEW.closed_at := now();
  END IF;

  IF NEW.status = 'won' THEN
    NEW.loss_reason_id := NULL;
  END IF;

  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_opportunities_before_write BEFORE INSERT OR UPDATE ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION private.opportunities_before_write();

-- ----------------------------------------------------------------------------
-- 10. Historial de etapas (F2.2)
-- ----------------------------------------------------------------------------
CREATE TABLE public.opportunity_stage_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  opportunity_id uuid NOT NULL,
  from_stage_id uuid,
  to_stage_id uuid NOT NULL,
  changed_by uuid,
  changed_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, opportunity_id) REFERENCES public.opportunities(company_id, id) ON DELETE CASCADE
);
CREATE INDEX idx_stage_history_opp ON public.opportunity_stage_history(opportunity_id, changed_at);

CREATE OR REPLACE FUNCTION private.opportunities_after_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.stage_id IS DISTINCT FROM OLD.stage_id THEN
    INSERT INTO public.opportunity_stage_history (company_id, opportunity_id, from_stage_id, to_stage_id, changed_by)
    VALUES (NEW.company_id, NEW.id, CASE WHEN TG_OP = 'UPDATE' THEN OLD.stage_id END, NEW.stage_id, auth.uid());
  END IF;

  -- Ganado actualiza la cuenta a cliente (F2.3)
  IF NEW.status = 'won' AND (TG_OP = 'INSERT' OR OLD.status <> 'won') THEN
    UPDATE public.accounts SET status = 'customer'
    WHERE id = NEW.account_id AND company_id = NEW.company_id AND status <> 'customer';
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_opportunities_after_write AFTER INSERT OR UPDATE ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION private.opportunities_after_write();

-- ----------------------------------------------------------------------------
-- 11. Datos por defecto de cada empresa (pipeline de Kawah y motivos)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.seed_company_defaults(p_company_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pipeline uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM public.pipelines WHERE company_id = p_company_id) THEN
    RETURN;
  END IF;

  INSERT INTO public.pipelines (company_id, name, is_default)
  VALUES (p_company_id, 'Ventas', true)
  RETURNING id INTO v_pipeline;

  INSERT INTO public.pipeline_stages (company_id, pipeline_id, name, position, kind, probability) VALUES
    (p_company_id, v_pipeline, 'Calificado',             1, 'open', 10),
    (p_company_id, v_pipeline, 'Demostración agendada',  2, 'open', 25),
    (p_company_id, v_pipeline, 'Demostración realizada', 3, 'open', 40),
    (p_company_id, v_pipeline, 'Propuesta',              4, 'open', 60),
    (p_company_id, v_pipeline, 'Negociación',            5, 'open', 80),
    (p_company_id, v_pipeline, 'Ganado',                 6, 'won', 100),
    (p_company_id, v_pipeline, 'Perdido',                7, 'lost',  0);

  INSERT INTO public.loss_reasons (company_id, name, position) VALUES
    (p_company_id, 'Precio',                       1),
    (p_company_id, 'Eligió a la competencia',      2),
    (p_company_id, 'No responde',                  3),
    (p_company_id, 'No es el momento',             4),
    (p_company_id, 'No necesita el producto',      5),
    (p_company_id, 'Datos de contacto inválidos',  6),
    (p_company_id, 'Otro',                         7);
END;
$$;

CREATE OR REPLACE FUNCTION private.companies_after_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM private.seed_company_defaults(NEW.id);
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_companies_seed_defaults AFTER INSERT ON public.companies
  FOR EACH ROW EXECUTE FUNCTION private.companies_after_insert();

-- Empresas existentes
SELECT private.seed_company_defaults(id) FROM public.companies;

-- ----------------------------------------------------------------------------
-- 12. Horas hábiles (RF-08) según companies.business_hours
--     Formato: {"timezone":"America/Bogota","days":[1..7 ISO],"start":"08:00","end":"18:00"}
--     No contempla festivos (supuesto; pendiente para reportes).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.business_minutes_between(p_company_id uuid, p_from timestamptz, p_to timestamptz)
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_cfg jsonb;
  v_tz text;
  v_start time;
  v_end time;
  v_days int[];
  v_day date;
  v_ws timestamptz;
  v_we timestamptz;
  v_total numeric := 0;
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to <= p_from THEN
    RETURN 0;
  END IF;

  SELECT business_hours INTO v_cfg FROM public.companies WHERE id = p_company_id;
  IF v_cfg IS NULL THEN
    RETURN NULL;
  END IF;

  v_tz    := coalesce(v_cfg->>'timezone', 'America/Bogota');
  v_start := coalesce(v_cfg->>'start', '08:00')::time;
  v_end   := coalesce(v_cfg->>'end', '18:00')::time;
  SELECT coalesce(array_agg(x::int), ARRAY[1,2,3,4,5])
    INTO v_days FROM jsonb_array_elements_text(v_cfg->'days') x;

  v_day := (p_from AT TIME ZONE v_tz)::date;
  WHILE v_day <= (p_to AT TIME ZONE v_tz)::date LOOP
    IF extract(isodow FROM v_day)::int = ANY (v_days) THEN
      v_ws := (v_day + v_start) AT TIME ZONE v_tz;
      v_we := (v_day + v_end)   AT TIME ZONE v_tz;
      v_total := v_total + greatest(0, extract(epoch FROM (least(p_to, v_we) - greatest(p_from, v_ws))));
    END IF;
    v_day := v_day + 1;
  END LOOP;

  RETURN floor(v_total / 60)::int;
END;
$$;
GRANT EXECUTE ON FUNCTION public.business_minutes_between(uuid, timestamptz, timestamptz) TO authenticated;

-- ----------------------------------------------------------------------------
-- 13. Conversión de lead (RF-02) — SECURITY INVOKER: respeta RLS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.convert_lead(
  p_lead_id uuid,
  p_account_id uuid DEFAULT NULL,          -- vincular a una cuenta existente (evita duplicar)
  p_create_opportunity boolean DEFAULT true,
  p_opportunity_name text DEFAULT NULL,
  p_amount bigint DEFAULT 0,
  p_expected_close_date date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_lead public.leads;
  v_account uuid := p_account_id;
  v_contact uuid;
  v_opp uuid;
  v_pipeline uuid;
  v_stage uuid;
BEGIN
  SELECT * INTO v_lead FROM public.leads WHERE id = p_lead_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lead no encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF v_lead.status IN ('converted', 'discarded') THEN
    RAISE EXCEPTION 'El lead ya fue convertido o descartado';
  END IF;

  IF v_account IS NULL THEN
    INSERT INTO public.accounts (company_id, name, kind, document_type, document, phone, email, city, owner_id, team_id)
    VALUES (
      v_lead.company_id,
      coalesce(nullif(trim(v_lead.business_name), ''), trim(v_lead.first_name || ' ' || coalesce(v_lead.last_name, ''))),
      CASE WHEN nullif(trim(v_lead.business_name), '') IS NULL THEN 'person' ELSE 'business' END::public.account_kind,
      v_lead.document_type, v_lead.document, v_lead.phone, v_lead.email, v_lead.city,
      v_lead.owner_id, v_lead.team_id)
    RETURNING id INTO v_account;
  ELSIF NOT EXISTS (SELECT 1 FROM public.accounts WHERE id = v_account AND company_id = v_lead.company_id) THEN
    RAISE EXCEPTION 'Cuenta no encontrada' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.contacts (company_id, account_id, first_name, last_name, phone, email, is_primary)
  VALUES (v_lead.company_id, v_account, v_lead.first_name, v_lead.last_name, v_lead.phone, v_lead.email,
          NOT EXISTS (SELECT 1 FROM public.contacts WHERE account_id = v_account))
  RETURNING id INTO v_contact;

  IF p_create_opportunity THEN
    SELECT p.id INTO v_pipeline FROM public.pipelines p
    WHERE p.company_id = v_lead.company_id AND p.is_default;

    SELECT s.id INTO v_stage FROM public.pipeline_stages s
    WHERE s.pipeline_id = v_pipeline AND s.kind = 'open' AND s.is_active
    ORDER BY s.position LIMIT 1;

    IF v_stage IS NULL THEN
      RAISE EXCEPTION 'La empresa no tiene un pipeline configurado';
    END IF;

    INSERT INTO public.opportunities (company_id, account_id, contact_id, lead_id, name, pipeline_id, stage_id,
                                      amount, expected_close_date, owner_id, team_id)
    VALUES (v_lead.company_id, v_account, v_contact, v_lead.id,
            coalesce(nullif(trim(p_opportunity_name), ''),
                     coalesce(nullif(trim(v_lead.business_name), ''), v_lead.first_name)),
            v_pipeline, v_stage, coalesce(p_amount, 0), p_expected_close_date, v_lead.owner_id, v_lead.team_id)
    RETURNING id INTO v_opp;
  END IF;

  UPDATE public.leads
  SET status = 'converted',
      converted_account_id = v_account,
      converted_contact_id = v_contact,
      converted_opportunity_id = v_opp
  WHERE id = v_lead.id;

  RETURN jsonb_build_object('account_id', v_account, 'contact_id', v_contact, 'opportunity_id', v_opp);
END;
$$;
GRANT EXECUTE ON FUNCTION public.convert_lead(uuid, uuid, boolean, text, bigint, date) TO authenticated;

-- ============================================================================
-- 14. Row Level Security
-- ============================================================================

-- Catálogos: toda la empresa lee; solo admin configura
ALTER TABLE public.pipelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipelines FORCE ROW LEVEL SECURITY;
CREATE POLICY pipelines_select ON public.pipelines FOR SELECT TO authenticated
  USING (company_id = private.current_company_id());
CREATE POLICY pipelines_manage_admin ON public.pipelines FOR ALL TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin())
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin());

ALTER TABLE public.pipeline_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipeline_stages FORCE ROW LEVEL SECURITY;
CREATE POLICY pipeline_stages_select ON public.pipeline_stages FOR SELECT TO authenticated
  USING (company_id = private.current_company_id());
CREATE POLICY pipeline_stages_manage_admin ON public.pipeline_stages FOR ALL TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin())
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin());

ALTER TABLE public.loss_reasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loss_reasons FORCE ROW LEVEL SECURITY;
CREATE POLICY loss_reasons_select ON public.loss_reasons FOR SELECT TO authenticated
  USING (company_id = private.current_company_id());
CREATE POLICY loss_reasons_manage_admin ON public.loss_reasons FOR ALL TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin())
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin());

-- Leads: admin/gerente/vendedor según visibilidad; soporte no accede
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads FORCE ROW LEVEL SECURITY;
CREATE POLICY leads_select ON public.leads FOR SELECT TO authenticated
  USING (company_id = private.current_company_id() AND NOT private.is_support()
         AND private.can_access_record(owner_id, team_id));
CREATE POLICY leads_insert ON public.leads FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id() AND NOT private.is_support()
              AND private.can_access_record(owner_id, team_id));
CREATE POLICY leads_update ON public.leads FOR UPDATE TO authenticated
  USING (company_id = private.current_company_id() AND NOT private.is_support()
         AND private.can_access_record(owner_id, team_id))
  WITH CHECK (company_id = private.current_company_id() AND NOT private.is_support()
              AND private.can_access_record(owner_id, team_id));
CREATE POLICY leads_delete ON public.leads FOR DELETE TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager());

-- Cuentas: soporte lee y edita toda la empresa (necesario para casos) [S]
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts FORCE ROW LEVEL SECURITY;
CREATE POLICY accounts_select ON public.accounts FOR SELECT TO authenticated
  USING (company_id = private.current_company_id()
         AND (private.is_support() OR private.can_access_record(owner_id, team_id)));
CREATE POLICY accounts_insert ON public.accounts FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id()
              AND (private.is_support() OR private.can_access_record(owner_id, team_id)));
CREATE POLICY accounts_update ON public.accounts FOR UPDATE TO authenticated
  USING (company_id = private.current_company_id()
         AND (private.is_support() OR private.can_access_record(owner_id, team_id)))
  WITH CHECK (company_id = private.current_company_id()
              AND (private.is_support() OR private.can_access_record(owner_id, team_id)));
CREATE POLICY accounts_delete ON public.accounts FOR DELETE TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager());

-- Contactos: heredan la visibilidad de su cuenta
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts FORCE ROW LEVEL SECURITY;
CREATE POLICY contacts_select ON public.contacts FOR SELECT TO authenticated
  USING (company_id = private.current_company_id()
         AND EXISTS (SELECT 1 FROM public.accounts a WHERE a.id = contacts.account_id));
CREATE POLICY contacts_insert ON public.contacts FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id()
              AND EXISTS (SELECT 1 FROM public.accounts a WHERE a.id = contacts.account_id));
CREATE POLICY contacts_update ON public.contacts FOR UPDATE TO authenticated
  USING (company_id = private.current_company_id()
         AND EXISTS (SELECT 1 FROM public.accounts a WHERE a.id = contacts.account_id))
  WITH CHECK (company_id = private.current_company_id()
              AND EXISTS (SELECT 1 FROM public.accounts a WHERE a.id = contacts.account_id));
CREATE POLICY contacts_delete ON public.contacts FOR DELETE TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager());

-- Oportunidades: soporte no accede
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunities FORCE ROW LEVEL SECURITY;
CREATE POLICY opportunities_select ON public.opportunities FOR SELECT TO authenticated
  USING (company_id = private.current_company_id() AND NOT private.is_support()
         AND private.can_access_record(owner_id, team_id));
CREATE POLICY opportunities_insert ON public.opportunities FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id() AND NOT private.is_support()
              AND private.can_access_record(owner_id, team_id));
CREATE POLICY opportunities_update ON public.opportunities FOR UPDATE TO authenticated
  USING (company_id = private.current_company_id() AND NOT private.is_support()
         AND private.can_access_record(owner_id, team_id))
  WITH CHECK (company_id = private.current_company_id() AND NOT private.is_support()
              AND private.can_access_record(owner_id, team_id));
CREATE POLICY opportunities_delete ON public.opportunities FOR DELETE TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager());

-- Historial: solo lectura, heredada de la oportunidad; lo escribe el trigger
ALTER TABLE public.opportunity_stage_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunity_stage_history FORCE ROW LEVEL SECURITY;
CREATE POLICY stage_history_select ON public.opportunity_stage_history FOR SELECT TO authenticated
  USING (company_id = private.current_company_id()
         AND EXISTS (SELECT 1 FROM public.opportunities o WHERE o.id = opportunity_stage_history.opportunity_id));
