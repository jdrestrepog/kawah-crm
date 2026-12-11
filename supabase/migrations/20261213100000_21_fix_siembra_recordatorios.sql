-- ============================================================================
-- Migración 21: Corrige la siembra de recordatorios de la 1D (migración 13)
--
-- Los disparadores AFTER INSERT de companies se ejecutan en orden alfabético:
--   trg_companies_seed_defaults → _followups (15) → _reminders (13) → _repurchase (18)
-- seed_reminder_defaults salía si la empresa ya tenía CUALQUIER recordatorio,
-- y _followups ya había creado los suyos. Resultado: toda empresa creada
-- después de la migración 15 nacía sin "Cumpleaños" ni "Confirmar cita de
-- mañana". Ahora se revisa cada recordatorio por separado, como en 15 y 18.
-- ============================================================================
CREATE OR REPLACE FUNCTION private.seed_reminder_defaults(p_company_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_template uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.automations WHERE company_id = p_company_id AND kind = 'birthday') THEN
    INSERT INTO public.message_templates (company_id, channel, purpose, name, body)
    VALUES (
      p_company_id, 'whatsapp', 'marketing', 'Cumpleaños',
      E'¡Feliz cumpleaños, {nombre}! 🎉 En {empresa} te deseamos un excelente día.\n\n{firma}\n\nSi no quieres recibir más mensajes, responde NO.'
    )
    RETURNING id INTO v_template;
    INSERT INTO public.automations (company_id, kind, enabled, template_id, updated_by)
    VALUES (p_company_id, 'birthday', true, v_template, NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.automations WHERE company_id = p_company_id AND kind = 'appointment_reminder') THEN
    INSERT INTO public.message_templates (company_id, channel, purpose, name, body)
    VALUES (
      p_company_id, 'whatsapp', 'transactional', 'Confirmar cita de mañana',
      E'Hola {nombre}, te escribo de {empresa} para confirmar nuestra cita de mañana {fecha_cita} a las {hora_cita}. ¿Nos confirmas tu asistencia?\n\n{firma}'
    )
    RETURNING id INTO v_template;
    INSERT INTO public.automations (company_id, kind, enabled, template_id, updated_by)
    VALUES (p_company_id, 'appointment_reminder', true, v_template, NULL);
  END IF;
END;
$$;

-- Completa las empresas que nacieron sin estos dos recordatorios
SELECT private.seed_reminder_defaults(id) FROM public.companies;
