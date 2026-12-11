-- ============================================================================
-- Migración 18: Entrega 1F manual — recompras y recomendaciones programadas
-- docs/spec-fase1-ventas-y-marketing.md v0.9 (decisión del 12 dic. 2026)
--
-- El vendedor programa a mano una recompra o recomendación para un cliente
-- (al ganar una oportunidad o desde la ficha). Ese día aparece en "Hoy" con
-- su plantilla de WhatsApp. Si se repite, al terminarla se programa la
-- siguiente. Cuando llegue el POS creará estas mismas tareas desde las compras.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Campos de la tarea programada
-- ----------------------------------------------------------------------------
ALTER TABLE public.tasks
  ADD COLUMN offer text CHECK (offer IS NULL OR length(offer) <= 200),
  ADD COLUMN template_id uuid,
  ADD COLUMN repeat_every_days integer CHECK (repeat_every_days IS NULL OR repeat_every_days BETWEEN 1 AND 365),
  ADD CONSTRAINT tasks_template_fk FOREIGN KEY (company_id, template_id)
    REFERENCES public.message_templates(company_id, id) ON DELETE SET NULL (template_id),
  ADD CONSTRAINT tasks_repeat_only_followups
    CHECK (repeat_every_days IS NULL OR task_type IN ('repurchase', 'recommendation'));

CREATE INDEX idx_tasks_followups ON public.tasks(company_id, due_date)
  WHERE status = 'open' AND task_type IN ('repurchase', 'recommendation');

-- Al terminar una que se repite (por envío o a mano), se programa la siguiente
-- contando desde hoy en Bogotá o desde su fecha, la que sea mayor.
CREATE OR REPLACE FUNCTION private.tasks_after_done_repeat()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.status = 'open' AND NEW.status = 'done'
     AND NEW.repeat_every_days IS NOT NULL
     AND NEW.task_type IN ('repurchase', 'recommendation') THEN
    INSERT INTO public.tasks (
      company_id, title, notes, due_date, task_type, assigned_to, team_id,
      lead_id, account_id, contact_id, opportunity_id, offer, template_id,
      repeat_every_days, created_by
    )
    VALUES (
      NEW.company_id, NEW.title, NEW.notes,
      greatest(NEW.due_date, (now() AT TIME ZONE 'America/Bogota')::date) + NEW.repeat_every_days,
      NEW.task_type, NEW.assigned_to, NEW.team_id,
      NEW.lead_id, NEW.account_id, NEW.contact_id, NEW.opportunity_id, NEW.offer, NEW.template_id,
      NEW.repeat_every_days, NEW.created_by
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_tasks_after_done_repeat
  AFTER UPDATE OF status ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION private.tasks_after_done_repeat();

-- ----------------------------------------------------------------------------
-- 2. Plantillas por defecto y encendido en Configuración → Recordatorios
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.seed_repurchase_defaults(p_company_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_template uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.automations WHERE company_id = p_company_id AND kind = 'repurchase') THEN
    INSERT INTO public.message_templates (company_id, channel, purpose, name, body)
    VALUES (p_company_id, 'whatsapp', 'marketing', 'Recompra',
      E'Hola {nombre}, te escribo de {empresa}. Ya se acerca el momento de tu {producto}. ¿Quieres que te lo reservemos?\n\n{firma}\n\nSi no quieres recibir más mensajes, responde NO.')
    RETURNING id INTO v_template;
    INSERT INTO public.automations (company_id, kind, enabled, template_id, updated_by)
    VALUES (p_company_id, 'repurchase', true, v_template, NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.automations WHERE company_id = p_company_id AND kind = 'recommendation') THEN
    INSERT INTO public.message_templates (company_id, channel, purpose, name, body)
    VALUES (p_company_id, 'whatsapp', 'marketing', 'Recomendación',
      E'Hola {nombre}, pensando en lo que compraste en {empresa} te recomiendo {producto}. ¿Te cuento más?\n\n{firma}\n\nSi no quieres recibir más mensajes, responde NO.')
    RETURNING id INTO v_template;
    INSERT INTO public.automations (company_id, kind, enabled, template_id, updated_by)
    VALUES (p_company_id, 'recommendation', true, v_template, NULL);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.companies_seed_repurchase()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM private.seed_repurchase_defaults(NEW.id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_companies_seed_repurchase
  AFTER INSERT ON public.companies
  FOR EACH ROW EXECUTE FUNCTION private.companies_seed_repurchase();

SELECT private.seed_repurchase_defaults(id) FROM public.companies;

-- ----------------------------------------------------------------------------
-- 3. Enviar la recompra o recomendación: registra el WhatsApp publicitario
--    (con autorización y tope semanal) y da la tarea por hecha.
--    SECURITY INVOKER: solo quien puede ver y editar la tarea.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.send_followup(p_task_id uuid, p_body text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_task public.tasks;
  v_reason text;
  v_activity uuid;
BEGIN
  SELECT * INTO v_task FROM public.tasks
  WHERE id = p_task_id
    AND status = 'open'
    AND task_type IN ('repurchase', 'recommendation')
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Seguimiento no encontrado o ya enviado' USING ERRCODE = 'P0002';
  END IF;

  v_reason := private.marketing_block_reason(v_task.lead_id, v_task.contact_id);
  IF v_reason IS NOT NULL THEN
    RAISE EXCEPTION '%', private.marketing_block_message(v_reason)
      USING ERRCODE = 'P0001', DETAIL = v_reason;
  END IF;

  INSERT INTO public.activities (
    company_id, type, body, lead_id, account_id, contact_id, opportunity_id, owner_id, is_marketing
  )
  VALUES (
    v_task.company_id, 'whatsapp',
    coalesce(nullif(trim(p_body), ''), 'Mensaje de seguimiento enviado por WhatsApp'),
    v_task.lead_id, v_task.account_id, v_task.contact_id, v_task.opportunity_id, auth.uid(), true
  )
  RETURNING id INTO v_activity;

  UPDATE public.tasks SET status = 'done' WHERE id = v_task.id;

  RETURN v_activity;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.send_followup(uuid, text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.send_followup(uuid, text) TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. "Hoy" incluye las recompras y recomendaciones (mismo tipo de retorno)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.today_reminders(p_scope text DEFAULT 'mine')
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
        AND (ctx.team OR o.owner_id = auth.uid())

  UNION ALL

  -- Recompras y recomendaciones programadas a mano (de hoy y vencidas).
  -- Son publicidad: aplican autorización y tope semanal.
  SELECT t.task_type::text::public.automation_kind,
         t.lead_id, t.contact_id, coalesce(t.account_id, ct.account_id), t.opportunity_id, t.id,
         coalesce(ct.first_name, l.first_name, ac.name),
         coalesce(ct.last_name, l.last_name),
         coalesce(ct.phone_normalized, l.phone_normalized, ac.phone_normalized),
         t.assigned_to,
         coalesce(t.template_id, cfg.template_id), t.due_date, NULL::time, t.offer, NULL::int,
         false,
         private.marketing_block_reason(t.lead_id, t.contact_id)
  FROM public.tasks t
  CROSS JOIN ctx
  JOIN cfg ON cfg.kind::text = t.task_type::text
  LEFT JOIN public.leads l ON l.id = t.lead_id
  LEFT JOIN public.contacts ct ON ct.id = t.contact_id
  LEFT JOIN public.accounts ac ON ac.id = coalesce(t.account_id, ct.account_id)
  WHERE t.company_id = private.current_company_id()
    AND t.status = 'open'
    AND t.task_type IN ('repurchase', 'recommendation')
    AND t.due_date <= ctx.today
    AND (ctx.team OR t.assigned_to = auth.uid());
$$;

REVOKE EXECUTE ON FUNCTION public.today_reminders(text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.today_reminders(text) TO authenticated;
