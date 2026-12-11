-- ============================================================================
-- Migración 12: Entrega 1C — Segmentos y campañas por WhatsApp uno a uno
-- Kawah CRM — Fase 1 (RF-36, RF-37, RF-38, RF-45, RF-46, RF-47)
-- docs/spec-fase1-ventas-y-marketing.md v0.4
--
-- Incluye dos correcciones de las entregas 1A y 1B:
--   a) Opción A del rol asistente (decisión del 10 dic. 2026): ve toda la
--      empresa y edita leads, cuentas y contactos, pero no crea ni mueve
--      oportunidades.
--   b) Las reglas de envío publicitario (marca mínima RF-56, consentimiento
--      RF-33, "No contactar" RF-43 y tope semanal RF-47) se validan en el
--      servidor. Antes solo se validaban en el navegador y el tope nunca
--      se aplicaba porque la actividad no se marcaba como publicitaria.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Rol asistente: sin crear ni editar oportunidades (opción A)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.is_assistant()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT private.current_user_role() = 'assistant'::public.user_role;
$$;

GRANT EXECUTE ON FUNCTION private.is_assistant() TO authenticated;

DROP POLICY opportunities_insert ON public.opportunities;
DROP POLICY opportunities_update ON public.opportunities;

CREATE POLICY opportunities_insert ON public.opportunities FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id()
              AND NOT private.is_support()
              AND NOT private.is_assistant()
              AND private.can_access_record(owner_id, team_id));

CREATE POLICY opportunities_update ON public.opportunities FOR UPDATE TO authenticated
  USING (company_id = private.current_company_id()
         AND NOT private.is_support()
         AND NOT private.is_assistant()
         AND private.can_access_record(owner_id, team_id))
  WITH CHECK (company_id = private.current_company_id()
              AND NOT private.is_support()
              AND NOT private.is_assistant()
              AND private.can_access_record(owner_id, team_id));

-- ----------------------------------------------------------------------------
-- 2. Reglas de envío publicitario en el servidor
-- ----------------------------------------------------------------------------

-- Teléfono apto para wa.me. Misma regla que normalizeWhatsAppPhone en el
-- frontend, aplicada sobre phone_normalized (sin el indicativo 57).
CREATE OR REPLACE FUNCTION private.is_whatsapp_phone(p_phone text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT coalesce(
    (length(p_phone) = 10 AND left(p_phone, 1) = '3')
    OR length(p_phone) BETWEEN 11 AND 15,
    false);
$$;

GRANT EXECUTE ON FUNCTION private.is_whatsapp_phone(text) TO authenticated;

-- RF-56: nombre comercial, WhatsApp o teléfono y política de datos.
CREATE OR REPLACE FUNCTION private.marketing_branding_ok()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.company_branding b
    WHERE b.company_id = private.current_company_id()
      AND nullif(trim(b.trade_name), '') IS NOT NULL
      AND coalesce(nullif(trim(b.whatsapp), ''), nullif(trim(b.phone), '')) IS NOT NULL
      AND nullif(trim(b.privacy_policy_url), '') IS NOT NULL
  );
$$;

GRANT EXECUTE ON FUNCTION private.marketing_branding_ok() TO authenticated;

-- Devuelve NULL si se puede enviar publicidad a la persona, o un código:
-- branding_incomplete, no_subject, no_consent, do_not_contact, weekly_cap.
-- La persona es el lead o, si no hay lead, el contacto.
CREATE OR REPLACE FUNCTION private.marketing_block_reason(p_lead_id uuid, p_contact_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company uuid := private.current_company_id();
  v_status public.consent_status;
BEGIN
  IF NOT private.marketing_branding_ok() THEN
    RETURN 'branding_incomplete';
  END IF;

  IF p_lead_id IS NULL AND p_contact_id IS NULL THEN
    RETURN 'no_subject';
  END IF;

  SELECT c.status INTO v_status
  FROM public.communication_consents c
  WHERE c.company_id = v_company
    AND c.channel = 'whatsapp'
    AND ((p_lead_id IS NOT NULL AND c.subject_type = 'lead' AND c.subject_id = p_lead_id)
      OR (p_lead_id IS NULL AND c.subject_type = 'contact' AND c.subject_id = p_contact_id));

  IF v_status = 'denied' THEN
    RETURN 'do_not_contact';
  ELSIF v_status IS DISTINCT FROM 'granted' THEN
    RETURN 'no_consent';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.activities a
    WHERE a.company_id = v_company
      AND a.is_marketing
      AND a.occurred_at > now() - interval '7 days'
      AND ((p_lead_id IS NOT NULL AND a.lead_id = p_lead_id)
        OR (p_lead_id IS NULL AND a.contact_id = p_contact_id))
  ) THEN
    RETURN 'weekly_cap';
  END IF;

  RETURN NULL;
END;
$$;

GRANT EXECUTE ON FUNCTION private.marketing_block_reason(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.marketing_block_message(p_reason text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_reason
    WHEN 'branding_incomplete' THEN 'Completa la marca (nombre comercial, WhatsApp o teléfono y política de datos) antes de enviar publicidad.'
    WHEN 'no_subject'          THEN 'Para enviar publicidad elige un lead o un contacto con autorización.'
    WHEN 'no_consent'          THEN 'Esta persona no ha autorizado mensajes publicitarios por WhatsApp.'
    WHEN 'do_not_contact'      THEN 'Esta persona pidió no ser contactada.'
    WHEN 'weekly_cap'          THEN 'Esta persona ya recibió un mensaje publicitario en los últimos 7 días.'
    ELSE 'No se puede enviar este mensaje.'
  END;
$$;

GRANT EXECUTE ON FUNCTION private.marketing_block_message(text) TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. Segmentos (RF-36)
-- ----------------------------------------------------------------------------
CREATE TYPE public.segment_entity AS ENUM ('lead', 'contact');

CREATE TABLE public.segments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) > 0 AND length(name) <= 120),
  entity public.segment_entity NOT NULL,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(filters) = 'object'),
  archived_at timestamptz,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, id)
);

CREATE INDEX idx_segments_company ON public.segments(company_id, created_at DESC);

CREATE TRIGGER trg_segments_updated_at
  BEFORE UPDATE ON public.segments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.segments FORCE ROW LEVEL SECURITY;

CREATE POLICY segments_select ON public.segments FOR SELECT TO authenticated
  USING (company_id = private.current_company_id() AND private.sees_whole_company());
CREATE POLICY segments_insert ON public.segments FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin_or_manager());
CREATE POLICY segments_update ON public.segments FOR UPDATE TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager())
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin_or_manager());
CREATE POLICY segments_delete ON public.segments FOR DELETE TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager());

-- Personas que cumplen los filtros. Lista cerrada de filtros (sin SQL del
-- usuario); las claves desconocidas se ignoran. SECURITY INVOKER: respeta la
-- visibilidad de quien consulta.
--   Leads:     lead_statuses, sources
--   Contactos: account_statuses
--   Ambos:     owner_ids, team_ids, cities, inactive_days, birthday_month
-- En contactos, responsable, equipo y ciudad son los de su cuenta.
CREATE OR REPLACE FUNCTION private.segment_candidates(p_entity public.segment_entity, p_filters jsonb)
RETURNS TABLE (
  lead_id uuid,
  contact_id uuid,
  account_id uuid,
  first_name text,
  last_name text,
  phone text,
  owner_id uuid,
  consent public.consent_status
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH f AS (
    SELECT
      ARRAY(SELECT x FROM jsonb_array_elements_text(coalesce(p_filters->'lead_statuses', '[]'::jsonb)) x) AS lead_statuses,
      ARRAY(SELECT x FROM jsonb_array_elements_text(coalesce(p_filters->'sources', '[]'::jsonb)) x) AS sources,
      ARRAY(SELECT x FROM jsonb_array_elements_text(coalesce(p_filters->'account_statuses', '[]'::jsonb)) x) AS account_statuses,
      ARRAY(SELECT x::uuid FROM jsonb_array_elements_text(coalesce(p_filters->'owner_ids', '[]'::jsonb)) x) AS owner_ids,
      ARRAY(SELECT x::uuid FROM jsonb_array_elements_text(coalesce(p_filters->'team_ids', '[]'::jsonb)) x) AS team_ids,
      ARRAY(SELECT lower(trim(x)) FROM jsonb_array_elements_text(coalesce(p_filters->'cities', '[]'::jsonb)) x) AS cities,
      (p_filters->>'inactive_days')::int AS inactive_days,
      (p_filters->>'birthday_month')::int AS birthday_month
  )
  SELECT l.id, NULL::uuid, NULL::uuid,
         l.first_name, l.last_name,
         l.phone_normalized, l.owner_id,
         coalesce(cc.status, 'unknown'::public.consent_status)
  FROM public.leads l
  CROSS JOIN f
  LEFT JOIN public.communication_consents cc
    ON cc.company_id = l.company_id AND cc.subject_type = 'lead'
   AND cc.subject_id = l.id AND cc.channel = 'whatsapp'
  WHERE p_entity = 'lead'
    AND l.company_id = private.current_company_id()
    AND l.archived_at IS NULL
    AND (cardinality(f.lead_statuses) = 0 OR l.status::text = ANY (f.lead_statuses))
    AND (cardinality(f.sources) = 0 OR l.source = ANY (f.sources))
    AND (cardinality(f.owner_ids) = 0 OR l.owner_id = ANY (f.owner_ids))
    AND (cardinality(f.team_ids) = 0 OR l.team_id = ANY (f.team_ids))
    AND (cardinality(f.cities) = 0 OR lower(trim(l.city)) = ANY (f.cities))
    AND (f.birthday_month IS NULL OR l.birth_month = f.birthday_month)
    AND (f.inactive_days IS NULL OR NOT EXISTS (
          SELECT 1 FROM public.activities a
          WHERE a.lead_id = l.id
            AND a.occurred_at > now() - make_interval(days => f.inactive_days)))
  UNION ALL
  SELECT NULL::uuid, ct.id, ac.id,
         ct.first_name, ct.last_name,
         ct.phone_normalized, ac.owner_id,
         coalesce(cc.status, 'unknown'::public.consent_status)
  FROM public.contacts ct
  JOIN public.accounts ac ON ac.id = ct.account_id
  CROSS JOIN f
  LEFT JOIN public.communication_consents cc
    ON cc.company_id = ct.company_id AND cc.subject_type = 'contact'
   AND cc.subject_id = ct.id AND cc.channel = 'whatsapp'
  WHERE p_entity = 'contact'
    AND ct.company_id = private.current_company_id()
    AND ct.archived_at IS NULL
    AND ac.archived_at IS NULL
    AND (cardinality(f.account_statuses) = 0 OR ac.status::text = ANY (f.account_statuses))
    AND (cardinality(f.owner_ids) = 0 OR ac.owner_id = ANY (f.owner_ids))
    AND (cardinality(f.team_ids) = 0 OR ac.team_id = ANY (f.team_ids))
    AND (cardinality(f.cities) = 0 OR lower(trim(ac.city)) = ANY (f.cities))
    AND (f.birthday_month IS NULL OR ct.birth_month = f.birthday_month)
    AND (f.inactive_days IS NULL OR NOT EXISTS (
          SELECT 1 FROM public.activities a
          WHERE a.account_id = ac.id
            AND a.occurred_at > now() - make_interval(days => f.inactive_days)));
$$;

GRANT EXECUTE ON FUNCTION private.segment_candidates(public.segment_entity, jsonb) TO authenticated;

-- Vista previa en vivo: cuántas personas cumplen y cuántas quedarían fuera.
CREATE OR REPLACE FUNCTION public.segment_preview(p_entity public.segment_entity, p_filters jsonb)
RETURNS TABLE (total int, eligible int, no_phone int, no_consent int, do_not_contact int)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    count(*)::int,
    count(*) FILTER (WHERE private.is_whatsapp_phone(c.phone) AND c.consent = 'granted')::int,
    count(*) FILTER (WHERE NOT private.is_whatsapp_phone(c.phone))::int,
    count(*) FILTER (WHERE private.is_whatsapp_phone(c.phone) AND c.consent = 'unknown')::int,
    count(*) FILTER (WHERE private.is_whatsapp_phone(c.phone) AND c.consent = 'denied')::int
  FROM private.segment_candidates(p_entity, p_filters) c;
$$;

GRANT EXECUTE ON FUNCTION public.segment_preview(public.segment_entity, jsonb) TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Campañas (RF-37). Solo WhatsApp en el PMV; el correo llega después.
-- ----------------------------------------------------------------------------
CREATE TYPE public.campaign_status AS ENUM ('draft', 'active', 'paused', 'finished');

CREATE TABLE public.campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) > 0 AND length(name) <= 120),
  goal text CHECK (goal IS NULL OR length(goal) <= 500),
  channel public.message_channel NOT NULL DEFAULT 'whatsapp' CHECK (channel = 'whatsapp'),
  template_id uuid NOT NULL,
  segment_id uuid NOT NULL,
  assigned_to uuid NOT NULL,
  status public.campaign_status NOT NULL DEFAULT 'draft',
  starts_on date,
  ends_on date,
  target_count integer CHECK (target_count IS NULL OR target_count > 0),
  recipients_total integer NOT NULL DEFAULT 0,
  excluded_no_phone integer NOT NULL DEFAULT 0,
  excluded_no_consent integer NOT NULL DEFAULT 0,
  excluded_do_not_contact integer NOT NULL DEFAULT 0,
  activated_at timestamptz,
  finished_at timestamptz,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, template_id) REFERENCES public.message_templates(company_id, id),
  FOREIGN KEY (company_id, segment_id)  REFERENCES public.segments(company_id, id),
  FOREIGN KEY (company_id, assigned_to) REFERENCES public.user_profiles(company_id, id),
  -- Solo activate_campaign saca una campaña de borrador (fija activated_at).
  CONSTRAINT campaigns_draft_until_activated CHECK ((status = 'draft') = (activated_at IS NULL)),
  CONSTRAINT campaigns_dates CHECK (ends_on IS NULL OR starts_on IS NULL OR ends_on >= starts_on),
  UNIQUE (company_id, id)
);

CREATE INDEX idx_campaigns_company_status ON public.campaigns(company_id, status, created_at DESC);
CREATE INDEX idx_campaigns_assigned ON public.campaigns(company_id, assigned_to) WHERE status = 'active';

CREATE TRIGGER trg_campaigns_updated_at
  BEFORE UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Fecha de cierre al terminar; plantilla y segmento fijos tras activar.
CREATE OR REPLACE FUNCTION private.campaigns_before_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status <> 'draft'
     AND (NEW.segment_id IS DISTINCT FROM OLD.segment_id
       OR NEW.template_id IS DISTINCT FROM OLD.template_id) THEN
    RAISE EXCEPTION 'No se puede cambiar el segmento ni la plantilla de una campaña activada';
  END IF;
  IF OLD.status = 'finished' AND NEW.status <> 'finished' THEN
    RAISE EXCEPTION 'Una campaña terminada no se puede reabrir';
  END IF;
  IF NEW.status = 'finished' AND OLD.status <> 'finished' THEN
    NEW.finished_at := now();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_campaigns_before_update
  BEFORE UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION private.campaigns_before_update();

ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns FORCE ROW LEVEL SECURITY;

CREATE POLICY campaigns_select ON public.campaigns FOR SELECT TO authenticated
  USING (company_id = private.current_company_id()
         AND NOT private.is_support()
         AND (private.sees_whole_company() OR assigned_to = auth.uid()));
CREATE POLICY campaigns_insert ON public.campaigns FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin_or_manager());
CREATE POLICY campaigns_update ON public.campaigns FOR UPDATE TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager())
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin_or_manager());
CREATE POLICY campaigns_delete ON public.campaigns FOR DELETE TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager()
         AND status = 'draft');

-- Vínculo de tareas y actividades con su campaña
ALTER TABLE public.tasks
  ADD CONSTRAINT tasks_campaign_fk FOREIGN KEY (company_id, campaign_id)
  REFERENCES public.campaigns(company_id, id) ON DELETE SET NULL (campaign_id);

ALTER TABLE public.activities
  ADD COLUMN campaign_id uuid,
  ADD CONSTRAINT activities_campaign_fk FOREIGN KEY (company_id, campaign_id)
  REFERENCES public.campaigns(company_id, id) ON DELETE SET NULL (campaign_id);

CREATE INDEX idx_activities_campaign ON public.activities(company_id, campaign_id)
  WHERE campaign_id IS NOT NULL;
CREATE INDEX idx_activities_marketing_contact
  ON public.activities(company_id, contact_id, occurred_at DESC)
  WHERE is_marketing = true AND contact_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 5. Destinatarios: la cola uno a uno (RF-38)
--    Se crean solo con activate_campaign y cambian solo con
--    record_campaign_outcome; el cliente no escribe directo.
-- ----------------------------------------------------------------------------
CREATE TYPE public.campaign_recipient_status AS ENUM (
  'pending', 'sent', 'responded', 'skipped', 'do_not_contact'
);

CREATE TABLE public.campaign_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  campaign_id uuid NOT NULL,
  lead_id uuid,
  contact_id uuid,
  account_id uuid,
  first_name text NOT NULL,
  last_name text,
  phone text NOT NULL,
  assigned_to uuid NOT NULL,
  status public.campaign_recipient_status NOT NULL DEFAULT 'pending',
  sent_at timestamptz,
  responded_at timestamptz,
  handled_at timestamptz,
  handled_by uuid,
  activity_id uuid REFERENCES public.activities(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, campaign_id) REFERENCES public.campaigns(company_id, id) ON DELETE CASCADE,
  FOREIGN KEY (company_id, lead_id)     REFERENCES public.leads(company_id, id)     ON DELETE CASCADE,
  FOREIGN KEY (company_id, contact_id)  REFERENCES public.contacts(company_id, id)  ON DELETE CASCADE,
  FOREIGN KEY (company_id, account_id)  REFERENCES public.accounts(company_id, id)  ON DELETE CASCADE,
  FOREIGN KEY (company_id, assigned_to) REFERENCES public.user_profiles(company_id, id),
  CONSTRAINT campaign_recipients_one_subject CHECK (num_nonnulls(lead_id, contact_id) = 1),
  CONSTRAINT campaign_recipients_sent CHECK (status IN ('pending', 'skipped', 'do_not_contact') OR sent_at IS NOT NULL),
  UNIQUE (campaign_id, lead_id),
  UNIQUE (campaign_id, contact_id)
);

CREATE INDEX idx_campaign_recipients_queue
  ON public.campaign_recipients(company_id, assigned_to, status, campaign_id);
CREATE INDEX idx_campaign_recipients_campaign
  ON public.campaign_recipients(campaign_id, status);

CREATE TRIGGER trg_campaign_recipients_updated_at
  BEFORE UPDATE ON public.campaign_recipients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.campaign_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_recipients FORCE ROW LEVEL SECURITY;

CREATE POLICY campaign_recipients_select ON public.campaign_recipients FOR SELECT TO authenticated
  USING (company_id = private.current_company_id()
         AND NOT private.is_support()
         AND (private.sees_whole_company() OR assigned_to = auth.uid()));

-- ----------------------------------------------------------------------------
-- 6. Funciones de negocio
-- ----------------------------------------------------------------------------

-- Registra un WhatsApp enviado (botón asistido). Si es publicitario, aplica
-- marca mínima, consentimiento, "No contactar" y tope semanal.
-- SECURITY INVOKER: la actividad se inserta con los permisos de quien envía.
CREATE OR REPLACE FUNCTION public.register_whatsapp_send(
  p_body text,
  p_is_marketing boolean DEFAULT false,
  p_lead_id uuid DEFAULT NULL,
  p_account_id uuid DEFAULT NULL,
  p_contact_id uuid DEFAULT NULL,
  p_opportunity_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_reason text;
  v_id uuid;
BEGIN
  IF p_is_marketing THEN
    v_reason := private.marketing_block_reason(p_lead_id, p_contact_id);
    IF v_reason IS NOT NULL THEN
      RAISE EXCEPTION '%', private.marketing_block_message(v_reason)
        USING ERRCODE = 'P0001', DETAIL = v_reason;
    END IF;
  END IF;

  INSERT INTO public.activities (
    company_id, type, body, lead_id, account_id, contact_id, opportunity_id, owner_id, is_marketing
  )
  VALUES (
    private.current_company_id(), 'whatsapp',
    coalesce(nullif(trim(p_body), ''), 'Mensaje enviado por WhatsApp'),
    p_lead_id, p_account_id, p_contact_id, p_opportunity_id, auth.uid(), p_is_marketing
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.register_whatsapp_send(text, boolean, uuid, uuid, uuid, uuid) TO authenticated;

-- Activa una campaña: congela el segmento en destinatarios con teléfono
-- válido y autorización de WhatsApp, todos a cargo del responsable.
CREATE OR REPLACE FUNCTION public.activate_campaign(p_campaign_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company uuid := private.current_company_id();
  v_campaign public.campaigns;
  v_segment public.segments;
  v_inserted int;
  v_no_phone int;
  v_no_consent int;
  v_dnc int;
BEGIN
  IF v_company IS NULL OR NOT private.is_admin_or_manager() THEN
    RAISE EXCEPTION 'Solo el administrador o el gerente activan campañas' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_campaign FROM public.campaigns
  WHERE id = p_campaign_id AND company_id = v_company
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaña no encontrada' USING ERRCODE = 'P0002';
  END IF;
  IF v_campaign.status <> 'draft' THEN
    RAISE EXCEPTION 'La campaña ya fue activada';
  END IF;
  IF NOT private.marketing_branding_ok() THEN
    RAISE EXCEPTION '%', private.marketing_block_message('branding_incomplete')
      USING DETAIL = 'branding_incomplete';
  END IF;

  SELECT * INTO v_segment FROM public.segments
  WHERE id = v_campaign.segment_id AND company_id = v_company;

  SELECT
    count(*) FILTER (WHERE NOT private.is_whatsapp_phone(c.phone)),
    count(*) FILTER (WHERE private.is_whatsapp_phone(c.phone) AND c.consent = 'unknown'),
    count(*) FILTER (WHERE private.is_whatsapp_phone(c.phone) AND c.consent = 'denied')
  INTO v_no_phone, v_no_consent, v_dnc
  FROM private.segment_candidates(v_segment.entity, v_segment.filters) c;

  INSERT INTO public.campaign_recipients (
    company_id, campaign_id, lead_id, contact_id, account_id, first_name, last_name, phone, assigned_to
  )
  SELECT v_company, v_campaign.id, c.lead_id, c.contact_id, c.account_id,
         c.first_name, c.last_name, c.phone, v_campaign.assigned_to
  FROM private.segment_candidates(v_segment.entity, v_segment.filters) c
  WHERE private.is_whatsapp_phone(c.phone) AND c.consent = 'granted'
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  IF v_inserted = 0 THEN
    RAISE EXCEPTION 'El segmento no tiene personas con teléfono válido y autorización de WhatsApp';
  END IF;

  UPDATE public.campaigns
  SET status = 'active',
      activated_at = now(),
      recipients_total = v_inserted,
      excluded_no_phone = v_no_phone,
      excluded_no_consent = v_no_consent,
      excluded_do_not_contact = v_dnc
  WHERE id = v_campaign.id;

  RETURN jsonb_build_object(
    'recipients', v_inserted,
    'no_phone', v_no_phone,
    'no_consent', v_no_consent,
    'do_not_contact', v_dnc
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.activate_campaign(uuid) TO authenticated;

-- Resultado de un destinatario de la cola:
--   sent / responded: crea la actividad publicitaria (aplica reglas y tope)
--   responded sobre uno ya enviado: solo marca la respuesta
--   skipped: lo salta
--   do_not_contact: registra la baja y lo saca de la cola
CREATE OR REPLACE FUNCTION public.record_campaign_outcome(
  p_recipient_id uuid,
  p_outcome text,
  p_body text DEFAULT NULL
)
RETURNS public.campaign_recipient_status
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company uuid := private.current_company_id();
  v_r public.campaign_recipients;
  v_campaign_status public.campaign_status;
  v_reason text;
  v_activity uuid;
BEGIN
  SELECT * INTO v_r FROM public.campaign_recipients
  WHERE id = p_recipient_id AND company_id = v_company
  FOR UPDATE;
  IF NOT FOUND
     OR private.is_support()
     OR NOT (v_r.assigned_to = auth.uid() OR private.sees_whole_company()) THEN
    RAISE EXCEPTION 'Destinatario no encontrado' USING ERRCODE = 'P0002';
  END IF;

  SELECT status INTO v_campaign_status FROM public.campaigns WHERE id = v_r.campaign_id;
  IF v_campaign_status <> 'active' THEN
    RAISE EXCEPTION 'La campaña no está activa';
  END IF;

  IF p_outcome IN ('sent', 'responded') AND v_r.status = 'pending' THEN
    v_reason := private.marketing_block_reason(v_r.lead_id, v_r.contact_id);
    IF v_reason IS NOT NULL THEN
      RAISE EXCEPTION '%', private.marketing_block_message(v_reason)
        USING ERRCODE = 'P0001', DETAIL = v_reason;
    END IF;

    INSERT INTO public.activities (
      company_id, type, body, lead_id, account_id, contact_id, owner_id, is_marketing, campaign_id
    )
    VALUES (
      v_company, 'whatsapp',
      coalesce(nullif(trim(p_body), ''), 'Mensaje de campaña enviado por WhatsApp')
        || CASE WHEN p_outcome = 'responded' THEN E'\n\n[El cliente respondió]' ELSE '' END,
      v_r.lead_id, v_r.account_id, v_r.contact_id, auth.uid(), true, v_r.campaign_id
    )
    RETURNING id INTO v_activity;

    UPDATE public.campaign_recipients
    SET status = p_outcome::public.campaign_recipient_status,
        sent_at = now(),
        responded_at = CASE WHEN p_outcome = 'responded' THEN now() END,
        handled_at = now(),
        handled_by = auth.uid(),
        activity_id = v_activity
    WHERE id = v_r.id;

  ELSIF p_outcome = 'responded' AND v_r.status = 'sent' THEN
    UPDATE public.campaign_recipients
    SET status = 'responded', responded_at = now()
    WHERE id = v_r.id;

  ELSIF p_outcome = 'skipped' AND v_r.status = 'pending' THEN
    UPDATE public.campaign_recipients
    SET status = 'skipped', handled_at = now(), handled_by = auth.uid()
    WHERE id = v_r.id;

  ELSIF p_outcome = 'do_not_contact' AND v_r.status IN ('pending', 'sent', 'responded') THEN
    IF v_r.lead_id IS NOT NULL THEN
      PERFORM public.mark_do_not_contact('lead', v_r.lead_id, 'whatsapp');
    ELSE
      PERFORM public.mark_do_not_contact('contact', v_r.contact_id, 'whatsapp');
    END IF;
    UPDATE public.campaign_recipients
    SET status = 'do_not_contact', handled_at = now(), handled_by = auth.uid()
    WHERE id = v_r.id;

  ELSE
    RAISE EXCEPTION 'Este destinatario ya fue gestionado o el resultado no es válido';
  END IF;

  RETURN (SELECT status FROM public.campaign_recipients WHERE id = v_r.id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_campaign_outcome(uuid, text, text) TO authenticated;

-- Reporte de la campaña por responsable (RF-45) con atribución de 30 días
-- (RF-46): una oportunidad se atribuye si se creó en los 30 días siguientes
-- al envío, sobre el mismo lead o la misma cuenta.
CREATE OR REPLACE FUNCTION public.campaign_report(p_campaign_id uuid)
RETURNS TABLE (
  assigned_to uuid,
  full_name text,
  total int,
  pending int,
  sent int,
  responded int,
  skipped int,
  do_not_contact int,
  converted int,
  opportunities int,
  won int,
  won_amount bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH r AS (
    SELECT cr.*
    FROM public.campaign_recipients cr
    WHERE cr.campaign_id = p_campaign_id
      AND cr.company_id = private.current_company_id()
      AND private.is_admin_or_manager()
  ),
  opp AS (
    SELECT DISTINCT r.id AS recipient_id, o.id AS opportunity_id, o.status, o.amount
    FROM r
    JOIN public.opportunities o
      ON o.company_id = r.company_id
     AND o.archived_at IS NULL
     AND o.created_at >= r.sent_at
     AND o.created_at < r.sent_at + interval '30 days'
     AND ((r.lead_id IS NOT NULL AND o.lead_id = r.lead_id)
       OR (r.account_id IS NOT NULL AND o.account_id = r.account_id))
    WHERE r.sent_at IS NOT NULL
  ),
  per AS (
    SELECT r.assigned_to, r.status, r.sent_at,
           (SELECT count(*) FROM opp WHERE opp.recipient_id = r.id) AS n_opp,
           (SELECT count(*) FROM opp WHERE opp.recipient_id = r.id AND opp.status = 'won') AS n_won,
           (SELECT coalesce(sum(opp.amount), 0) FROM opp
             WHERE opp.recipient_id = r.id AND opp.status = 'won') AS won_amt
    FROM r
  )
  SELECT per.assigned_to,
         up.full_name,
         count(*)::int,
         count(*) FILTER (WHERE per.status = 'pending')::int,
         count(*) FILTER (WHERE per.sent_at IS NOT NULL)::int,
         count(*) FILTER (WHERE per.status = 'responded')::int,
         count(*) FILTER (WHERE per.status = 'skipped')::int,
         count(*) FILTER (WHERE per.status = 'do_not_contact')::int,
         count(*) FILTER (WHERE per.n_opp > 0)::int,
         coalesce(sum(per.n_opp), 0)::int,
         coalesce(sum(per.n_won), 0)::int,
         coalesce(sum(per.won_amt), 0)::bigint
  FROM per
  JOIN public.user_profiles up ON up.id = per.assigned_to
  GROUP BY per.assigned_to, up.full_name
  ORDER BY up.full_name;
$$;

GRANT EXECUTE ON FUNCTION public.campaign_report(uuid) TO authenticated;
