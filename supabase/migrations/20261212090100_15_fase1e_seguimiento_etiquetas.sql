-- ============================================================================
-- Migración 15: Entrega 1E — seguimiento en "Hoy" y etiquetas
-- Kawah CRM — Fase 1 (RF-41, RF-44), docs/spec-fase1-ventas-y-marketing.md
--
-- Recordatorios nuevos (calculados al abrir "Hoy", sin procesos programados):
--   lead_no_contact: lead entrante sin primer contacto tras N minutos hábiles
--   quote_no_reply:  oportunidad en la etapa de propuesta sin actividad en N días
--   welcome:         oportunidad ganada en los últimos N días sin WhatsApp posterior
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Parámetros por recordatorio (minutos, días, etapa)
-- ----------------------------------------------------------------------------
ALTER TABLE public.automations
  ADD COLUMN params jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(params) = 'object');

CREATE OR REPLACE FUNCTION private.seed_followup_defaults(p_company_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_template uuid;
  v_stage uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.automations WHERE company_id = p_company_id AND kind = 'lead_no_contact') THEN
    INSERT INTO public.message_templates (company_id, channel, purpose, name, body)
    VALUES (p_company_id, 'whatsapp', 'transactional', 'Primer contacto con lead',
      E'Hola {nombre}, gracias por escribirnos a {empresa}. Soy {vendedor} y te ayudo con lo que necesites. ¿En qué te puedo colaborar?')
    RETURNING id INTO v_template;
    INSERT INTO public.automations (company_id, kind, enabled, template_id, params, updated_by)
    VALUES (p_company_id, 'lead_no_contact', true, v_template, '{"minutes": 30}', NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.automations WHERE company_id = p_company_id AND kind = 'quote_no_reply') THEN
    SELECT s.id INTO v_stage
    FROM public.pipeline_stages s
    JOIN public.pipelines p ON p.id = s.pipeline_id AND p.is_default
    WHERE s.company_id = p_company_id AND s.kind = 'open' AND lower(s.name) LIKE 'propuesta%'
    ORDER BY s.position
    LIMIT 1;

    INSERT INTO public.message_templates (company_id, channel, purpose, name, body)
    VALUES (p_company_id, 'whatsapp', 'transactional', 'Seguimiento a propuesta',
      E'Hola {nombre}, ¿pudiste revisar la propuesta que te enviamos? Quedo atento a tus dudas.\n\n{firma}')
    RETURNING id INTO v_template;
    INSERT INTO public.automations (company_id, kind, enabled, template_id, params, updated_by)
    VALUES (p_company_id, 'quote_no_reply', true, v_template,
            jsonb_build_object('days', 3, 'stage_id', v_stage), NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.automations WHERE company_id = p_company_id AND kind = 'welcome') THEN
    INSERT INTO public.message_templates (company_id, channel, purpose, name, body)
    VALUES (p_company_id, 'whatsapp', 'transactional', 'Bienvenida a cliente nuevo',
      E'¡Bienvenido a {empresa}, {nombre}! Gracias por confiar en nosotros. Cualquier cosa que necesites, escríbenos por aquí.\n\n{firma}')
    RETURNING id INTO v_template;
    INSERT INTO public.automations (company_id, kind, enabled, template_id, params, updated_by)
    VALUES (p_company_id, 'welcome', true, v_template, '{"days": 7}', NULL);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.companies_seed_followups()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM private.seed_followup_defaults(NEW.id);
  RETURN NEW;
END;
$$;

-- El nombre ordena el disparo después de trg_companies_seed_defaults (pipeline).
CREATE TRIGGER trg_companies_seed_followups
  AFTER INSERT ON public.companies
  FOR EACH ROW EXECUTE FUNCTION private.companies_seed_followups();

SELECT private.seed_followup_defaults(id) FROM public.companies;

-- ----------------------------------------------------------------------------
-- 2. Etiquetas libres en leads, cuentas y contactos (RF-44)
--    Se guardan en minúsculas, sin espacios sobrantes ni repetidas; máx. 10.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.normalize_tags(p_tags text[])
RETURNS text[]
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT coalesce(array_agg(DISTINCT t ORDER BY t), '{}'::text[])
  FROM (
    SELECT left(lower(trim(x)), 40) AS t
    FROM unnest(coalesce(p_tags, '{}'::text[])) x
  ) s
  WHERE t <> '';
$$;

CREATE OR REPLACE FUNCTION private.tags_before_write()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.tags := private.normalize_tags(NEW.tags);
  RETURN NEW;
END;
$$;

ALTER TABLE public.leads    ADD COLUMN tags text[] NOT NULL DEFAULT '{}' CHECK (cardinality(tags) <= 10);
ALTER TABLE public.accounts ADD COLUMN tags text[] NOT NULL DEFAULT '{}' CHECK (cardinality(tags) <= 10);
ALTER TABLE public.contacts ADD COLUMN tags text[] NOT NULL DEFAULT '{}' CHECK (cardinality(tags) <= 10);

CREATE TRIGGER trg_leads_tags    BEFORE INSERT OR UPDATE OF tags ON public.leads
  FOR EACH ROW EXECUTE FUNCTION private.tags_before_write();
CREATE TRIGGER trg_accounts_tags BEFORE INSERT OR UPDATE OF tags ON public.accounts
  FOR EACH ROW EXECUTE FUNCTION private.tags_before_write();
CREATE TRIGGER trg_contacts_tags BEFORE INSERT OR UPDATE OF tags ON public.contacts
  FOR EACH ROW EXECUTE FUNCTION private.tags_before_write();

CREATE INDEX idx_leads_tags    ON public.leads    USING gin (tags);
CREATE INDEX idx_accounts_tags ON public.accounts USING gin (tags);
CREATE INDEX idx_contacts_tags ON public.contacts USING gin (tags);

-- Etiquetas en uso en la empresa, para sugerirlas al escribir.
CREATE OR REPLACE FUNCTION public.company_tags()
RETURNS TABLE (tag text, uses int)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT t, count(*)::int
  FROM (
    SELECT unnest(tags) AS t FROM public.leads    WHERE company_id = private.current_company_id()
    UNION ALL
    SELECT unnest(tags)      FROM public.accounts WHERE company_id = private.current_company_id()
    UNION ALL
    SELECT unnest(tags)      FROM public.contacts WHERE company_id = private.current_company_id()
  ) s
  GROUP BY t
  ORDER BY count(*) DESC, t
  LIMIT 100;
$$;

GRANT EXECUTE ON FUNCTION public.company_tags() TO authenticated;

-- Segmentos: filtro "tags" (cualquiera de las etiquetas). En contactos cuenta
-- la etiqueta del contacto o la de su cuenta. Resto igual a la migración 12.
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
      private.normalize_tags(ARRAY(SELECT x FROM jsonb_array_elements_text(coalesce(p_filters->'tags', '[]'::jsonb)) x)) AS tags,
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
    AND (cardinality(f.tags) = 0 OR l.tags && f.tags)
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
    AND (cardinality(f.tags) = 0 OR ct.tags && f.tags OR ac.tags && f.tags)
    AND (f.birthday_month IS NULL OR ct.birth_month = f.birthday_month)
    AND (f.inactive_days IS NULL OR NOT EXISTS (
          SELECT 1 FROM public.activities a
          WHERE a.account_id = ac.id
            AND a.occurred_at > now() - make_interval(days => f.inactive_days)));
$$;

-- ----------------------------------------------------------------------------
-- 3. Recordatorios de hoy con los tres seguimientos nuevos (RF-40, RF-41)
--    Cambia el tipo de retorno: se elimina y se vuelve a crear.
-- ----------------------------------------------------------------------------
DROP FUNCTION public.today_reminders(text);

CREATE FUNCTION public.today_reminders(p_scope text DEFAULT 'mine')
RETURNS TABLE (
  kind public.automation_kind,
  lead_id uuid,
  contact_id uuid,
  account_id uuid,
  opportunity_id uuid,
  task_id uuid,
  first_name text,
  last_name text,
  phone text,
  owner_id uuid,
  template_id uuid,
  appointment_date date,
  appointment_time time,
  detail text,
  waiting_minutes int,
  sent_today boolean,
  block_reason text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH ctx AS (
    SELECT
      (now() AT TIME ZONE 'America/Bogota')::date AS today,
      (now() AT TIME ZONE 'America/Bogota')::date + 1 AS tomorrow,
      date_trunc('day', now() AT TIME ZONE 'America/Bogota') AT TIME ZONE 'America/Bogota' AS day_start,
      p_scope = 'team' AND private.sees_whole_company() AS team
  ),
  cfg AS (
    SELECT a.kind, a.template_id, a.params
    FROM public.automations a
    WHERE a.company_id = private.current_company_id() AND a.enabled
  ),
  bday_match AS (
    SELECT ctx.*,
           extract(month FROM ctx.today)::int AS m,
           extract(day FROM ctx.today)::int AS d,
           (extract(month FROM ctx.today) = 2 AND extract(day FROM ctx.today) = 28
            AND extract(day FROM (date_trunc('year', ctx.today) + interval '1 month 28 days')::date) <> 29)
             AS add_feb29
    FROM ctx
  ),
  birthdays AS (
    SELECT l.id AS lead_id, NULL::uuid AS contact_id, NULL::uuid AS account_id,
           l.first_name, l.last_name, l.phone_normalized AS phone, l.owner_id
    FROM public.leads l, bday_match b
    WHERE l.company_id = private.current_company_id()
      AND l.archived_at IS NULL
      AND l.status NOT IN ('converted', 'discarded')
      AND ((l.birth_month = b.m AND l.birth_day = b.d)
        OR (b.add_feb29 AND l.birth_month = 2 AND l.birth_day = 29))
      AND (b.team OR l.owner_id = auth.uid())
    UNION ALL
    SELECT NULL, ct.id, ac.id, ct.first_name, ct.last_name, ct.phone_normalized, ac.owner_id
    FROM public.contacts ct
    JOIN public.accounts ac ON ac.id = ct.account_id
    CROSS JOIN bday_match b
    WHERE ct.company_id = private.current_company_id()
      AND ct.archived_at IS NULL
      AND ac.archived_at IS NULL
      AND ((ct.birth_month = b.m AND ct.birth_day = b.d)
        OR (b.add_feb29 AND ct.birth_month = 2 AND ct.birth_day = 29))
      AND (b.team OR ac.owner_id = auth.uid())
  )
  -- Cumpleaños de hoy (publicidad: solo con autorización)
  SELECT 'birthday'::public.automation_kind,
         bd.lead_id, bd.contact_id, bd.account_id, NULL::uuid, NULL::uuid,
         bd.first_name, bd.last_name, bd.phone, bd.owner_id,
         cfg.template_id, NULL::date, NULL::time, NULL::text, NULL::int,
         EXISTS (
           SELECT 1 FROM public.activities a, ctx
           WHERE a.type = 'whatsapp' AND a.occurred_at >= ctx.day_start
             AND ((bd.lead_id IS NOT NULL AND a.lead_id = bd.lead_id)
               OR (bd.contact_id IS NOT NULL AND a.contact_id = bd.contact_id))
         ),
         private.marketing_block_reason(bd.lead_id, bd.contact_id)
  FROM birthdays bd
  JOIN cfg ON cfg.kind = 'birthday'
  WHERE EXISTS (
    SELECT 1 FROM public.communication_consents cc
    WHERE cc.company_id = private.current_company_id()
      AND cc.channel = 'whatsapp' AND cc.status = 'granted'
      AND ((bd.lead_id IS NOT NULL AND cc.subject_type = 'lead' AND cc.subject_id = bd.lead_id)
        OR (bd.contact_id IS NOT NULL AND cc.subject_type = 'contact' AND cc.subject_id = bd.contact_id))
  )

  UNION ALL

  -- Citas de mañana por confirmar
  SELECT 'appointment_reminder'::public.automation_kind,
         t.lead_id, t.contact_id, coalesce(t.account_id, ct.account_id), t.opportunity_id, t.id,
         coalesce(ct.first_name, l.first_name, ac.name),
         coalesce(ct.last_name, l.last_name),
         coalesce(ct.phone_normalized, l.phone_normalized, ac.phone_normalized),
         t.assigned_to,
         cfg.template_id, t.due_date, t.due_time, t.title, NULL::int,
         EXISTS (
           SELECT 1 FROM public.activities a, ctx
           WHERE a.type = 'whatsapp' AND NOT a.is_marketing AND a.occurred_at >= ctx.day_start
             AND ((t.lead_id IS NOT NULL AND a.lead_id = t.lead_id)
               OR (t.contact_id IS NOT NULL AND a.contact_id = t.contact_id)
               OR (t.lead_id IS NULL AND t.contact_id IS NULL AND a.account_id = t.account_id))
         ),
         NULL::text
  FROM public.tasks t
  CROSS JOIN ctx
  JOIN cfg ON cfg.kind = 'appointment_reminder'
  LEFT JOIN public.leads l ON l.id = t.lead_id
  LEFT JOIN public.contacts ct ON ct.id = t.contact_id
  LEFT JOIN public.accounts ac ON ac.id = t.account_id
  WHERE t.company_id = private.current_company_id()
    AND t.status = 'open'
    AND t.task_type IN ('meeting', 'demo')
    AND t.due_date = ctx.tomorrow
    AND (ctx.team OR t.assigned_to = auth.uid())

  UNION ALL

  -- Lead entrante sin primer contacto tras N minutos hábiles (aviso al
  -- responsable y, en Equipo, al gerente y al asistente)
  SELECT 'lead_no_contact'::public.automation_kind,
         w.id, NULL::uuid, NULL::uuid, NULL::uuid, NULL::uuid,
         w.first_name, w.last_name, w.phone_normalized, w.owner_id,
         w.template_id, NULL::date, NULL::time, w.business_name, w.minutes,
         false, NULL::text
  FROM (
    SELECT l.id, l.first_name, l.last_name, l.phone_normalized, l.owner_id, l.business_name,
           cfg.template_id,
           coalesce((cfg.params->>'minutes')::int, 30) AS threshold,
           public.business_minutes_between(l.company_id, l.created_at, now()) AS minutes
    FROM public.leads l
    CROSS JOIN ctx
    JOIN cfg ON cfg.kind = 'lead_no_contact'
    WHERE l.company_id = private.current_company_id()
      AND l.archived_at IS NULL
      AND l.status = 'new'
      AND l.is_inbound
      AND l.first_contact_at IS NULL
      AND (ctx.team OR l.owner_id = auth.uid())
  ) w
  WHERE w.minutes >= w.threshold

  UNION ALL

  -- Propuesta sin respuesta: oportunidad abierta en la etapa configurada sin
  -- actividad en N días
  SELECT 'quote_no_reply'::public.automation_kind,
         NULL::uuid, o.contact_id, o.account_id, o.id, NULL::uuid,
         coalesce(ct.first_name, ac.name), ct.last_name,
         coalesce(ct.phone_normalized, ac.phone_normalized),
         o.owner_id, cfg.template_id, NULL::date, NULL::time, o.name,
         NULL::int,
         EXISTS (
           SELECT 1 FROM public.activities a, ctx
           WHERE a.type = 'whatsapp' AND a.occurred_at >= ctx.day_start
             AND a.opportunity_id = o.id
         ),
         NULL::text
  FROM public.opportunities o
  CROSS JOIN ctx
  JOIN cfg ON cfg.kind = 'quote_no_reply'
  JOIN public.accounts ac ON ac.id = o.account_id
  LEFT JOIN public.contacts ct ON ct.id = o.contact_id
  WHERE o.company_id = private.current_company_id()
    AND o.archived_at IS NULL
    AND o.status = 'open'
    AND o.stage_id = (cfg.params->>'stage_id')::uuid
    AND coalesce(o.last_activity_at, o.stage_changed_at)
        <= now() - make_interval(days => coalesce((cfg.params->>'days')::int, 3))
    AND (ctx.team OR o.owner_id = auth.uid())

  UNION ALL

  -- Bienvenida: oportunidad ganada en los últimos N días sin WhatsApp posterior
  SELECT 'welcome'::public.automation_kind,
         NULL::uuid, o.contact_id, o.account_id, o.id, NULL::uuid,
         coalesce(ct.first_name, ac.name), ct.last_name,
         coalesce(ct.phone_normalized, ac.phone_normalized),
         o.owner_id, cfg.template_id, NULL::date, NULL::time, o.name,
         NULL::int, false, NULL::text
  FROM public.opportunities o
  CROSS JOIN ctx
  JOIN cfg ON cfg.kind = 'welcome'
  JOIN public.accounts ac ON ac.id = o.account_id
  LEFT JOIN public.contacts ct ON ct.id = o.contact_id
  WHERE o.company_id = private.current_company_id()
    AND o.archived_at IS NULL
    AND o.status = 'won'
    AND o.closed_at >= now() - make_interval(days => coalesce((cfg.params->>'days')::int, 7))
    AND NOT EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.type = 'whatsapp' AND a.occurred_at >= o.closed_at
        AND (a.opportunity_id = o.id OR a.account_id = o.account_id)
    )
    AND (ctx.team OR o.owner_id = auth.uid());
$$;

GRANT EXECUTE ON FUNCTION public.today_reminders(text) TO authenticated;
