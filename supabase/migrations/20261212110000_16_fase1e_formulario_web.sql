-- ============================================================================
-- Migración 16: Entrega 1E — Formulario web de captura de leads (RF-48)
-- Decisiones del 12 dic. 2026: página pública del CRM, campo oculto con
-- límite por IP, responsable fijo por formulario.
--
-- El visitante no tiene sesión: solo puede ejecutar public_lead_form y
-- submit_lead_form (SECURITY DEFINER, validan todo). Nunca lee tablas.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Formularios
-- ----------------------------------------------------------------------------
CREATE TABLE public.lead_forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  -- Parte pública del enlace: aleatoria para que no se pueda adivinar.
  slug text NOT NULL UNIQUE DEFAULT encode(extensions.gen_random_bytes(9), 'hex'),
  name text NOT NULL CHECK (length(trim(name)) > 0 AND length(name) <= 120),
  title text NOT NULL CHECK (length(trim(title)) > 0 AND length(title) <= 120),
  intro text CHECK (intro IS NULL OR length(intro) <= 500),
  thanks_message text CHECK (thanks_message IS NULL OR length(thanks_message) <= 300),
  interest text CHECK (interest IS NULL OR length(interest) <= 120),
  assigned_to uuid NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, assigned_to) REFERENCES public.user_profiles(company_id, id),
  UNIQUE (company_id, id)
);

CREATE INDEX idx_lead_forms_company ON public.lead_forms(company_id, created_at DESC);

CREATE TRIGGER trg_lead_forms_updated_at
  BEFORE UPDATE ON public.lead_forms
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.lead_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_forms FORCE ROW LEVEL SECURITY;

CREATE POLICY lead_forms_select ON public.lead_forms FOR SELECT TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager());
CREATE POLICY lead_forms_insert ON public.lead_forms FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin_or_manager());
CREATE POLICY lead_forms_update ON public.lead_forms FOR UPDATE TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager())
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin_or_manager());
CREATE POLICY lead_forms_delete ON public.lead_forms FOR DELETE TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager());

-- ----------------------------------------------------------------------------
-- 2. Envíos: evidencia de la autorización de datos y base del límite por IP.
--    La IP se guarda cifrada (SHA-256), nunca en claro.
-- ----------------------------------------------------------------------------
CREATE TABLE public.lead_form_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  form_id uuid NOT NULL,
  lead_id uuid,
  ip_hash text NOT NULL,
  data_policy_accepted_at timestamptz NOT NULL,
  marketing_whatsapp boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, form_id) REFERENCES public.lead_forms(company_id, id) ON DELETE CASCADE,
  FOREIGN KEY (company_id, lead_id) REFERENCES public.leads(company_id, id) ON DELETE SET NULL (lead_id)
);

CREATE INDEX idx_lead_form_submissions_ip ON public.lead_form_submissions(ip_hash, created_at DESC);
CREATE INDEX idx_lead_form_submissions_form ON public.lead_form_submissions(form_id, created_at DESC);

ALTER TABLE public.lead_form_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_form_submissions FORCE ROW LEVEL SECURITY;

-- Solo lectura para la gerencia; se escribe únicamente con submit_lead_form.
CREATE POLICY lead_form_submissions_select ON public.lead_form_submissions FOR SELECT TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager());

-- ----------------------------------------------------------------------------
-- 3. Funciones públicas
-- ----------------------------------------------------------------------------

-- Datos para pintar el formulario: solo textos y marca pública.
CREATE OR REPLACE FUNCTION public.public_lead_form(p_slug text)
RETURNS TABLE (
  title text,
  intro text,
  trade_name text,
  privacy_policy_url text,
  thanks_message text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT f.title, f.intro,
         coalesce(nullif(trim(b.trade_name), ''), c.name),
         b.privacy_policy_url,
         f.thanks_message
  FROM public.lead_forms f
  JOIN public.companies c ON c.id = f.company_id AND c.status = 'active'
  LEFT JOIN public.company_branding b ON b.company_id = f.company_id
  WHERE f.slug = p_slug AND f.active;
$$;

-- Recibe un envío. Devuelve 'ok' también cuando descarta un robot (campo
-- oculto lleno) para no darle pistas. Errores con mensajes en español.
CREATE OR REPLACE FUNCTION public.submit_lead_form(
  p_slug text,
  p_first_name text,
  p_last_name text,
  p_phone text,
  p_email text,
  p_city text,
  p_message text,
  p_accept_data_policy boolean,
  p_accept_marketing_whatsapp boolean,
  p_website text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_form public.lead_forms;
  v_headers json := nullif(current_setting('request.headers', true), '')::json;
  v_ip text;
  v_ip_hash text;
  v_lead uuid;
  v_first text := nullif(trim(p_first_name), '');
  v_phone text := nullif(trim(p_phone), '');
  v_email text := nullif(lower(trim(p_email)), '');
BEGIN
  SELECT f.* INTO v_form
  FROM public.lead_forms f
  JOIN public.companies c ON c.id = f.company_id AND c.status = 'active'
  WHERE f.slug = p_slug AND f.active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este formulario no está disponible.' USING ERRCODE = 'P0002';
  END IF;

  -- Campo oculto: una persona nunca lo ve ni lo llena.
  IF nullif(trim(p_website), '') IS NOT NULL THEN
    RETURN 'ok';
  END IF;

  -- Límite por IP: 5 envíos por hora en todos los formularios; y 300 al día
  -- por formulario, como freno general.
  -- cf-connecting-ip la pone Cloudflare en Supabase (no se puede falsificar);
  -- x-forwarded-for y x-real-ip solo se usan en local, donde no hay Cloudflare.
  v_ip := coalesce(
    nullif(trim(v_headers->>'cf-connecting-ip'), ''),
    nullif(trim(split_part(v_headers->>'x-forwarded-for', ',', 1)), ''),
    nullif(trim(v_headers->>'x-real-ip'), ''),
    'desconocida');
  v_ip_hash := encode(extensions.digest(v_ip, 'sha256'), 'hex');

  IF (SELECT count(*) FROM public.lead_form_submissions
      WHERE ip_hash = v_ip_hash AND created_at > now() - interval '1 hour') >= 5
     OR (SELECT count(*) FROM public.lead_form_submissions
         WHERE form_id = v_form.id AND created_at > now() - interval '1 day') >= 300 THEN
    RAISE EXCEPTION 'Recibimos demasiados envíos. Intenta de nuevo más tarde.' USING ERRCODE = 'P0001';
  END IF;

  -- Validaciones (el navegador también valida, pero no es la última barrera)
  IF v_first IS NULL OR length(v_first) > 120 THEN
    RAISE EXCEPTION 'Escribe tu nombre.' USING ERRCODE = '22023';
  END IF;
  IF v_phone IS NULL AND v_email IS NULL THEN
    RAISE EXCEPTION 'Escribe un teléfono o un correo para contactarte.' USING ERRCODE = '22023';
  END IF;
  IF v_email IS NOT NULL AND v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'El correo no es válido.' USING ERRCODE = '22023';
  END IF;
  IF length(coalesce(p_last_name, '')) > 120 OR length(coalesce(p_phone, '')) > 40
     OR length(coalesce(p_email, '')) > 160 OR length(coalesce(p_city, '')) > 80
     OR length(coalesce(p_message, '')) > 1000 THEN
    RAISE EXCEPTION 'Algún dato es demasiado largo.' USING ERRCODE = '22023';
  END IF;
  -- Ley 1581: sin autorización de tratamiento de datos no se guarda nada.
  IF NOT coalesce(p_accept_data_policy, false) THEN
    RAISE EXCEPTION 'Debes autorizar el tratamiento de tus datos para enviar el formulario.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.leads (
    company_id, first_name, last_name, phone, email, city, source, is_inbound,
    interest, notes, owner_id, created_by
  )
  VALUES (
    v_form.company_id, v_first, nullif(trim(p_last_name), ''), v_phone, v_email,
    nullif(trim(p_city), ''), 'web', true,
    v_form.interest,
    nullif(trim(p_message), ''),
    v_form.assigned_to, NULL
  )
  RETURNING id INTO v_lead;

  INSERT INTO public.communication_consents (
    company_id, subject_type, subject_id, channel, status, source, granted_at, recorded_by
  )
  VALUES (
    v_form.company_id, 'lead', v_lead, 'whatsapp',
    CASE WHEN coalesce(p_accept_marketing_whatsapp, false) THEN 'granted' ELSE 'unknown' END::public.consent_status,
    'web_form',
    CASE WHEN coalesce(p_accept_marketing_whatsapp, false) THEN now() END,
    NULL
  );

  INSERT INTO public.lead_form_submissions (
    company_id, form_id, lead_id, ip_hash, data_policy_accepted_at, marketing_whatsapp
  )
  VALUES (
    v_form.company_id, v_form.id, v_lead, v_ip_hash, now(), coalesce(p_accept_marketing_whatsapp, false)
  );

  RETURN 'ok';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.public_lead_form(text) FROM public;
REVOKE EXECUTE ON FUNCTION public.submit_lead_form(text, text, text, text, text, text, text, boolean, boolean, text) FROM public;
GRANT EXECUTE ON FUNCTION public.public_lead_form(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_lead_form(text, text, text, text, text, text, text, boolean, boolean, text) TO anon, authenticated;

-- Conteo de leads por formulario en Configuración
CREATE OR REPLACE FUNCTION public.lead_form_stats()
RETURNS TABLE (form_id uuid, submissions int, last_submission_at timestamptz)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT s.form_id, count(*)::int, max(s.created_at)
  FROM public.lead_form_submissions s
  WHERE s.company_id = private.current_company_id()
  GROUP BY s.form_id;
$$;

-- ----------------------------------------------------------------------------
-- 4. Funciones de las migraciones 12 a 15 solo para usuarios con sesión
--    (Postgres da EXECUTE a PUBLIC por defecto; mismo criterio que reportes).
-- ----------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.lead_form_stats() FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.segment_preview(public.segment_entity, jsonb) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.register_whatsapp_send(text, boolean, uuid, uuid, uuid, uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.activate_campaign(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.record_campaign_outcome(uuid, text, text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.campaign_report(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.today_reminders(text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.company_tags() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.lead_form_stats() TO authenticated;
