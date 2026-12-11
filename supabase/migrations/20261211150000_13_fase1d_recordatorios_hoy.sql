-- ============================================================================
-- Migración 13: Entrega 1D — Recordatorios por WhatsApp asistido en "Hoy"
-- Kawah CRM — Fase 1 (RF-40), docs/spec-fase1-ventas-y-marketing.md v0.5
--
-- Sin procesos programados: los recordatorios se calculan al abrir "Hoy"
-- en hora de America/Bogota. Cada empresa enciende o apaga cada recordatorio
-- y elige su plantilla.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Configuración de recordatorios por empresa (lista cerrada, F10)
-- ----------------------------------------------------------------------------
CREATE TYPE public.automation_kind AS ENUM ('birthday', 'appointment_reminder');

CREATE TABLE public.automations (
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  kind public.automation_kind NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  template_id uuid,
  updated_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, kind),
  FOREIGN KEY (company_id, template_id) REFERENCES public.message_templates(company_id, id)
    ON DELETE SET NULL (template_id)
);

CREATE TRIGGER trg_automations_updated_at
  BEFORE UPDATE ON public.automations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.automations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automations FORCE ROW LEVEL SECURITY;

CREATE POLICY automations_select ON public.automations FOR SELECT TO authenticated
  USING (company_id = private.current_company_id());
CREATE POLICY automations_insert ON public.automations FOR INSERT TO authenticated
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin_or_manager());
CREATE POLICY automations_update ON public.automations FOR UPDATE TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin_or_manager())
  WITH CHECK (company_id = private.current_company_id() AND private.is_admin_or_manager());

-- ----------------------------------------------------------------------------
-- 2. Plantillas de ejemplo y recordatorios encendidos para cada empresa
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.seed_reminder_defaults(p_company_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_birthday uuid;
  v_appointment uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM public.automations WHERE company_id = p_company_id) THEN
    RETURN;
  END IF;

  INSERT INTO public.message_templates (company_id, channel, purpose, name, body)
  VALUES (
    p_company_id, 'whatsapp', 'marketing', 'Cumpleaños',
    E'¡Feliz cumpleaños, {nombre}! 🎉 En {empresa} te deseamos un excelente día.\n\n{firma}\n\nSi no quieres recibir más mensajes, responde NO.'
  )
  RETURNING id INTO v_birthday;

  INSERT INTO public.message_templates (company_id, channel, purpose, name, body)
  VALUES (
    p_company_id, 'whatsapp', 'transactional', 'Confirmar cita de mañana',
    E'Hola {nombre}, te escribo de {empresa} para confirmar nuestra cita de mañana {fecha_cita} a las {hora_cita}. ¿Nos confirmas tu asistencia?\n\n{firma}'
  )
  RETURNING id INTO v_appointment;

  INSERT INTO public.automations (company_id, kind, enabled, template_id, updated_by)
  VALUES
    (p_company_id, 'birthday', true, v_birthday, NULL),
    (p_company_id, 'appointment_reminder', true, v_appointment, NULL);
END;
$$;

CREATE OR REPLACE FUNCTION private.companies_seed_reminders()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM private.seed_reminder_defaults(NEW.id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_companies_seed_reminders
  AFTER INSERT ON public.companies
  FOR EACH ROW EXECUTE FUNCTION private.companies_seed_reminders();

-- Empresas existentes
SELECT private.seed_reminder_defaults(id) FROM public.companies;

-- ----------------------------------------------------------------------------
-- 3. Recordatorios de hoy (RF-40)
--    p_scope = 'mine': lo del usuario (dueño del lead o de la cuenta; tarea
--    asignada). p_scope = 'team': toda la empresa, solo para quien la ve.
--    SECURITY INVOKER: respeta la visibilidad de quien consulta.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.today_reminders(p_scope text DEFAULT 'mine')
RETURNS TABLE (
  kind public.automation_kind,
  lead_id uuid,
  contact_id uuid,
  account_id uuid,
  task_id uuid,
  first_name text,
  last_name text,
  phone text,
  owner_id uuid,
  template_id uuid,
  appointment_date date,
  appointment_time time,
  appointment_title text,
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
    SELECT a.kind, a.template_id
    FROM public.automations a
    WHERE a.company_id = private.current_company_id() AND a.enabled
  ),
  -- Cumpleaños de hoy. Los del 29 de febrero se felicitan el 28 en años no bisiestos.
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
  SELECT 'birthday'::public.automation_kind,
         bd.lead_id, bd.contact_id, bd.account_id, NULL::uuid,
         bd.first_name, bd.last_name, bd.phone, bd.owner_id,
         cfg.template_id, NULL::date, NULL::time, NULL::text,
         EXISTS (
           SELECT 1 FROM public.activities a, ctx
           WHERE a.type = 'whatsapp' AND a.occurred_at >= ctx.day_start
             AND ((bd.lead_id IS NOT NULL AND a.lead_id = bd.lead_id)
               OR (bd.contact_id IS NOT NULL AND a.contact_id = bd.contact_id))
         ),
         private.marketing_block_reason(bd.lead_id, bd.contact_id)
  FROM birthdays bd
  JOIN cfg ON cfg.kind = 'birthday'
  -- Cumpleaños es publicidad: solo quien autorizó WhatsApp publicitario.
  WHERE EXISTS (
    SELECT 1 FROM public.communication_consents cc
    WHERE cc.company_id = private.current_company_id()
      AND cc.channel = 'whatsapp' AND cc.status = 'granted'
      AND ((bd.lead_id IS NOT NULL AND cc.subject_type = 'lead' AND cc.subject_id = bd.lead_id)
        OR (bd.contact_id IS NOT NULL AND cc.subject_type = 'contact' AND cc.subject_id = bd.contact_id))
  )

  UNION ALL

  -- Citas de mañana por confirmar: reuniones y demostraciones abiertas.
  SELECT 'appointment_reminder'::public.automation_kind,
         t.lead_id, t.contact_id, coalesce(t.account_id, ct.account_id), t.id,
         coalesce(ct.first_name, l.first_name, ac.name),
         coalesce(ct.last_name, l.last_name),
         coalesce(ct.phone_normalized, l.phone_normalized, ac.phone_normalized),
         t.assigned_to,
         cfg.template_id, t.due_date, t.due_time, t.title,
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
    AND (ctx.team OR t.assigned_to = auth.uid());
$$;

GRANT EXECUTE ON FUNCTION public.today_reminders(text) TO authenticated;
