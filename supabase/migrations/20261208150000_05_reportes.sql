-- ============================================================================
-- Migración 05: Reportes estándar (RF-16, RF-17)
-- Kawah CRM — Fase 0, Entrega 5
--
-- Todas las funciones son SECURITY INVOKER: la RLS de cada tabla se aplica tal
-- cual. Así el vendedor ve sus reportes (propios y de su equipo), gerente y
-- administrador ven toda la empresa, y soporte solo ve datos de casos, como en
-- la matriz de permisos. Ningún reporte cruza empresas.
--
-- Fechas: p_from / p_to son días (date) en hora de Bogotá, ambos incluidos.
-- ============================================================================

-- Etapa que cuenta como "demostración realizada" para la meta de 5 por semana
ALTER TABLE public.pipeline_stages ADD COLUMN counts_as_demo boolean NOT NULL DEFAULT false;
UPDATE public.pipeline_stages SET counts_as_demo = true WHERE name = 'Demostración realizada';

-- Las empresas nuevas también la marcan
CREATE OR REPLACE FUNCTION private.mark_demo_stage()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.name = 'Demostración realizada' AND TG_OP = 'INSERT' THEN
    NEW.counts_as_demo := true;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_pipeline_stages_demo BEFORE INSERT ON public.pipeline_stages
  FOR EACH ROW EXECUTE FUNCTION private.mark_demo_stage();

-- Rango [p_from 00:00, p_to+1 00:00) en Bogotá como timestamptz
CREATE OR REPLACE FUNCTION private.bogota_range_start(p_day date)
RETURNS timestamptz LANGUAGE sql IMMUTABLE AS $$
  SELECT (p_day::timestamp AT TIME ZONE 'America/Bogota');
$$;
GRANT EXECUTE ON FUNCTION private.bogota_range_start(date) TO authenticated;

-- ----------------------------------------------------------------------------
-- 1. Embudo por etapa (foto actual de oportunidades abiertas)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.report_funnel(p_owner uuid DEFAULT NULL)
RETURNS TABLE (stage_id uuid, stage_name text, stage_position integer, probability smallint, opportunities bigint, amount numeric)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT s.id, s.name, s.position, s.probability,
         count(o.id),
         coalesce(sum(o.amount), 0)
  FROM public.pipelines p
  JOIN public.pipeline_stages s ON s.pipeline_id = p.id AND s.kind = 'open' AND s.is_active
  LEFT JOIN public.opportunities o
    ON o.stage_id = s.id AND o.status = 'open' AND o.archived_at IS NULL
   AND (p_owner IS NULL OR o.owner_id = p_owner)
  WHERE p.is_default
  GROUP BY s.id, s.name, s.position, s.probability
  ORDER BY s.position;
$$;

-- ----------------------------------------------------------------------------
-- 2. Ganadas y perdidas en el periodo, con motivo
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.report_won_lost(p_from date, p_to date, p_owner uuid DEFAULT NULL)
RETURNS TABLE (status text, reason text, opportunities bigint, amount numeric)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT o.status::text,
         CASE WHEN o.status = 'lost' THEN coalesce(r.name, 'Sin motivo') END,
         count(*),
         coalesce(sum(o.amount), 0)
  FROM public.opportunities o
  LEFT JOIN public.loss_reasons r ON r.id = o.loss_reason_id
  WHERE o.status IN ('won', 'lost')
    AND o.closed_at >= private.bogota_range_start(p_from)
    AND o.closed_at <  private.bogota_range_start(p_to + 1)
    AND (p_owner IS NULL OR o.owner_id = p_owner)
  GROUP BY 1, 2
  ORDER BY 1 DESC, 3 DESC;
$$;

-- ----------------------------------------------------------------------------
-- 3. Prospectos y demostraciones por vendedor por semana (metas 20 y 5)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.report_weekly_by_seller(p_from date, p_to date, p_owner uuid DEFAULT NULL)
RETURNS TABLE (week_start date, owner_id uuid, owner_name text, new_leads bigint, demos bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH leads_w AS (
    SELECT date_trunc('week', l.created_at AT TIME ZONE 'America/Bogota')::date AS week_start,
           l.owner_id, count(*) AS n
    FROM public.leads l
    WHERE l.created_at >= private.bogota_range_start(p_from)
      AND l.created_at <  private.bogota_range_start(p_to + 1)
      AND (p_owner IS NULL OR l.owner_id = p_owner)
    GROUP BY 1, 2
  ),
  demos_w AS (
    -- Cada oportunidad cuenta una vez por semana al entrar a la etapa de demo realizada
    SELECT date_trunc('week', h.changed_at AT TIME ZONE 'America/Bogota')::date AS week_start,
           o.owner_id, count(DISTINCT h.opportunity_id) AS n
    FROM public.opportunity_stage_history h
    JOIN public.pipeline_stages s ON s.id = h.to_stage_id AND s.counts_as_demo
    JOIN public.opportunities o ON o.id = h.opportunity_id
    WHERE h.changed_at >= private.bogota_range_start(p_from)
      AND h.changed_at <  private.bogota_range_start(p_to + 1)
      AND (p_owner IS NULL OR o.owner_id = p_owner)
    GROUP BY 1, 2
  )
  SELECT coalesce(l.week_start, d.week_start),
         coalesce(l.owner_id, d.owner_id),
         u.full_name,
         coalesce(l.n, 0),
         coalesce(d.n, 0)
  FROM leads_w l
  FULL JOIN demos_w d ON d.week_start = l.week_start AND d.owner_id = l.owner_id
  LEFT JOIN public.user_profiles u ON u.id = coalesce(l.owner_id, d.owner_id)
  ORDER BY 1 DESC, 3;
$$;

-- ----------------------------------------------------------------------------
-- 4. Cumplimiento de primer contacto (entrantes < 1 hora hábil, meta 90 %)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.report_first_contact(p_from date, p_to date, p_owner uuid DEFAULT NULL)
RETURNS TABLE (owner_id uuid, owner_name text, inbound_leads bigint, contacted bigint, within_one_hour bigint, avg_business_minutes numeric)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH base AS (
    SELECT l.owner_id, l.first_contact_at,
           CASE WHEN l.first_contact_at IS NOT NULL
                THEN public.business_minutes_between(l.company_id, l.created_at, l.first_contact_at) END AS minutes
    FROM public.leads l
    WHERE l.is_inbound
      AND l.created_at >= private.bogota_range_start(p_from)
      AND l.created_at <  private.bogota_range_start(p_to + 1)
      AND (p_owner IS NULL OR l.owner_id = p_owner)
  )
  SELECT b.owner_id, u.full_name,
         count(*),
         count(b.first_contact_at),
         count(*) FILTER (WHERE b.minutes <= 60),
         round(avg(b.minutes), 0)
  FROM base b
  LEFT JOIN public.user_profiles u ON u.id = b.owner_id
  GROUP BY b.owner_id, u.full_name
  ORDER BY u.full_name;
$$;

-- ----------------------------------------------------------------------------
-- 5. Casos: abiertos hoy y desempeño del periodo
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.report_cases(p_from date, p_to date)
RETURNS TABLE (
  case_type text,
  open_now bigint,
  open_urgent_high bigint,
  created_in_period bigint,
  resolved_in_period bigint,
  avg_resolution_hours numeric,
  avg_first_response_hours numeric
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT c.type::text,
         count(*) FILTER (WHERE c.status IN ('open', 'in_progress', 'waiting_customer')),
         count(*) FILTER (WHERE c.status IN ('open', 'in_progress', 'waiting_customer') AND c.priority IN ('high', 'urgent')),
         count(*) FILTER (WHERE c.opened_at >= private.bogota_range_start(p_from)
                            AND c.opened_at <  private.bogota_range_start(p_to + 1)),
         count(*) FILTER (WHERE c.resolved_at >= private.bogota_range_start(p_from)
                            AND c.resolved_at <  private.bogota_range_start(p_to + 1)),
         round(avg(extract(epoch FROM c.resolved_at - c.opened_at) / 3600)
               FILTER (WHERE c.resolved_at >= private.bogota_range_start(p_from)
                         AND c.resolved_at <  private.bogota_range_start(p_to + 1)), 1),
         round(avg(extract(epoch FROM c.first_response_at - c.opened_at) / 3600)
               FILTER (WHERE c.opened_at >= private.bogota_range_start(p_from)
                         AND c.opened_at <  private.bogota_range_start(p_to + 1)
                         AND c.first_response_at IS NOT NULL), 1)
  FROM public.cases c
  GROUP BY c.type
  ORDER BY c.type;
$$;

GRANT EXECUTE ON FUNCTION public.report_funnel(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_won_lost(date, date, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_weekly_by_seller(date, date, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_first_contact(date, date, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_cases(date, date) TO authenticated;

-- Ninguna función de reporte se expone a usuarios anónimos
REVOKE EXECUTE ON FUNCTION public.report_funnel(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.report_won_lost(date, date, uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.report_weekly_by_seller(date, date, uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.report_first_contact(date, date, uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.report_cases(date, date) FROM anon, public;
