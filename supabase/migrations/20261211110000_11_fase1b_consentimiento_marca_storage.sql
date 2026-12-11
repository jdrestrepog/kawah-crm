-- ============================================================================
-- Migración 11: Entrega 1B — Cumpleaños, consentimiento con historial,
-- botón "No contactar", tope publicitario semanal y política de datos (spec v0.4)
-- Kawah CRM — Fase 1, Entrega 1B (RF-32, RF-33, RF-43, RF-51 texto, RF-56)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Cumpleaños en leads y contactos (RF-32: día y mes juntos; año opcional)
-- ----------------------------------------------------------------------------
ALTER TABLE public.leads
  ADD COLUMN birth_day smallint CHECK (birth_day BETWEEN 1 AND 31),
  ADD COLUMN birth_month smallint CHECK (birth_month BETWEEN 1 AND 12),
  ADD COLUMN birth_year smallint CHECK (birth_year BETWEEN 1900 AND 2100),
  ADD CONSTRAINT leads_birth_day_month_pair CHECK ((birth_day IS NULL) = (birth_month IS NULL));

ALTER TABLE public.contacts
  ADD COLUMN birth_day smallint CHECK (birth_day BETWEEN 1 AND 31),
  ADD COLUMN birth_month smallint CHECK (birth_month BETWEEN 1 AND 12),
  ADD COLUMN birth_year smallint CHECK (birth_year BETWEEN 1900 AND 2100),
  ADD CONSTRAINT contacts_birth_day_month_pair CHECK ((birth_day IS NULL) = (birth_month IS NULL));

CREATE INDEX idx_leads_birthday ON public.leads(company_id, birth_month, birth_day)
  WHERE birth_month IS NOT NULL;
CREATE INDEX idx_contacts_birthday ON public.contacts(company_id, birth_month, birth_day)
  WHERE birth_month IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. Consentimiento por canal + historial inmutable (RF-33, RF-43)
-- ----------------------------------------------------------------------------
CREATE TYPE public.consent_subject_type AS ENUM ('lead', 'contact');
CREATE TYPE public.consent_status AS ENUM ('granted', 'denied', 'unknown');

CREATE TABLE public.communication_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  subject_type public.consent_subject_type NOT NULL,
  subject_id uuid NOT NULL,
  channel public.message_channel NOT NULL,
  status public.consent_status NOT NULL DEFAULT 'unknown',
  source text NOT NULL DEFAULT 'manual',
  granted_at timestamptz,
  recorded_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, subject_type, subject_id, channel)
);

CREATE INDEX idx_comm_consents_subject
  ON public.communication_consents(company_id, subject_type, subject_id);

CREATE TRIGGER trg_comm_consents_updated_at
  BEFORE UPDATE ON public.communication_consents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.communication_consent_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  consent_id uuid NOT NULL REFERENCES public.communication_consents(id) ON DELETE CASCADE,
  subject_type public.consent_subject_type NOT NULL,
  subject_id uuid NOT NULL,
  channel public.message_channel NOT NULL,
  status public.consent_status NOT NULL,
  source text NOT NULL,
  recorded_by uuid,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_comm_consent_history_company
  ON public.communication_consent_history(company_id, subject_type, subject_id, recorded_at DESC);

CREATE OR REPLACE FUNCTION private.log_consent_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status OR NEW.source IS DISTINCT FROM OLD.source THEN
    INSERT INTO public.communication_consent_history (
      company_id, consent_id, subject_type, subject_id, channel, status, source, recorded_by
    )
    VALUES (
      NEW.company_id, NEW.id, NEW.subject_type, NEW.subject_id, NEW.channel, NEW.status, NEW.source, NEW.recorded_by
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_comm_consents_history
  AFTER INSERT OR UPDATE ON public.communication_consents
  FOR EACH ROW EXECUTE FUNCTION private.log_consent_history();

ALTER TABLE public.communication_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_consents FORCE ROW LEVEL SECURITY;

CREATE POLICY comm_consents_select
  ON public.communication_consents FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id());

CREATE POLICY comm_consents_insert
  ON public.communication_consents FOR INSERT
  TO authenticated
  WITH CHECK (company_id = private.current_company_id());

CREATE POLICY comm_consents_update
  ON public.communication_consents FOR UPDATE
  TO authenticated
  USING (company_id = private.current_company_id())
  WITH CHECK (company_id = private.current_company_id());

ALTER TABLE public.communication_consent_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_consent_history FORCE ROW LEVEL SECURITY;

-- Historial: solo lectura desde cliente; nunca UPDATE ni DELETE
CREATE POLICY comm_consent_history_select
  ON public.communication_consent_history FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id());

-- ----------------------------------------------------------------------------
-- 3. Botón "No contactar" en un clic (RF-43)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mark_do_not_contact(
  p_subject_type public.consent_subject_type,
  p_subject_id uuid,
  p_channel public.message_channel DEFAULT 'whatsapp'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company_id uuid := private.current_company_id();
BEGIN
  IF v_company_id IS NULL THEN
    RAISE EXCEPTION 'Usuario sin empresa activa' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.communication_consents (
    company_id, subject_type, subject_id, channel, status, source, granted_at, recorded_by
  )
  VALUES (
    v_company_id, p_subject_type, p_subject_id, p_channel, 'denied', 'do_not_contact_button', NULL, auth.uid()
  )
  ON CONFLICT (company_id, subject_type, subject_id, channel)
  DO UPDATE SET
    status = 'denied',
    source = 'do_not_contact_button',
    recorded_by = auth.uid(),
    updated_at = now();
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_do_not_contact(public.consent_subject_type, uuid, public.message_channel) TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Marca mínima para publicidad (RF-56): solo política de datos (sin logos ni colores)
-- ----------------------------------------------------------------------------
ALTER TABLE public.company_branding
  ADD COLUMN privacy_policy_url text CHECK (privacy_policy_url IS NULL OR length(privacy_policy_url) <= 300);

-- ----------------------------------------------------------------------------
-- 5. Bandera de mensaje publicitario en actividades (tope 1/semana por persona)
-- ----------------------------------------------------------------------------
ALTER TABLE public.activities
  ADD COLUMN is_marketing boolean NOT NULL DEFAULT false;

CREATE INDEX idx_activities_marketing_lead
  ON public.activities(company_id, lead_id, occurred_at DESC)
  WHERE is_marketing = true AND lead_id IS NOT NULL;
CREATE INDEX idx_activities_marketing_account
  ON public.activities(company_id, account_id, occurred_at DESC)
  WHERE is_marketing = true AND account_id IS NOT NULL;
