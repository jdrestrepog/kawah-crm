-- ============================================================================
-- Migración 07: Acceso temporal y auditado de soporte Kawah (RF-21, RF-22)
-- Kawah CRM — Fase 0, Entrega 7
--
-- Reglas del spec:
--   - El superadministrador NO tiene acceso abierto por defecto a datos cliente.
--   - Para soporte requiere autorización del admin del cliente, motivo, alcance
--     y duración temporal (solo lectura por defecto).
--   - Las excepciones urgentes quedan registradas con is_emergency = true y
--     notified_at = now() para notificación inmediata al cliente.
--   - Todo acceso queda auditado y nunca se borra.
-- ============================================================================

ALTER TABLE public.platform_support_access_logs
  ADD COLUMN status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'revoked', 'expired')),
  ADD COLUMN access_mode text NOT NULL DEFAULT 'read_only'
    CHECK (access_mode IN ('read_only', 'read_write')),
  ADD COLUMN revoked_at timestamptz,
  ADD COLUMN revoked_by uuid;

-- El superadmin de plataforma puede consultar el historial de solicitudes/accesos
CREATE POLICY support_access_logs_select_platform
  ON public.platform_support_access_logs FOR SELECT
  TO authenticated
  USING (private.is_platform_admin());

-- ----------------------------------------------------------------------------
-- 1. Solicitar acceso temporal (o registrar excepción urgente) — solo superadmin
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.request_support_access(
  p_company_id uuid,
  p_reason text,
  p_scope text,
  p_duration_minutes integer DEFAULT 60,
  p_access_mode text DEFAULT 'read_only',
  p_is_emergency boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_now timestamptz := now();
BEGIN
  IF NOT private.is_platform_admin() THEN
    RAISE EXCEPTION 'Solo el superadministrador de plataforma puede solicitar acceso de soporte'
      USING ERRCODE = '42501';
  END IF;

  IF length(trim(coalesce(p_reason, ''))) < 5 THEN
    RAISE EXCEPTION 'Debes indicar un motivo claro (mínimo 5 caracteres)';
  END IF;

  IF length(trim(coalesce(p_scope, ''))) < 3 THEN
    RAISE EXCEPTION 'Debes indicar el alcance del acceso';
  END IF;

  IF p_duration_minutes < 15 OR p_duration_minutes > 1440 THEN
    RAISE EXCEPTION 'La duración debe estar entre 15 minutos y 24 horas (1440 min)';
  END IF;

  IF p_access_mode NOT IN ('read_only', 'read_write') THEN
    RAISE EXCEPTION 'Modo de acceso inválido: %', p_access_mode;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.companies WHERE id = p_company_id) THEN
    RAISE EXCEPTION 'Empresa no encontrada';
  END IF;

  INSERT INTO public.platform_support_access_logs (
    company_id,
    actor_user_id,
    reason,
    scope,
    access_mode,
    is_emergency,
    status,
    starts_at,
    expires_at,
    notified_at
  )
  VALUES (
    p_company_id,
    auth.uid(),
    trim(p_reason),
    trim(p_scope),
    p_access_mode,
    p_is_emergency,
    CASE WHEN p_is_emergency THEN 'approved' ELSE 'pending' END,
    v_now,
    v_now + make_interval(mins => p_duration_minutes),
    CASE WHEN p_is_emergency THEN v_now ELSE NULL END
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Autorizar, rechazar o revocar acceso — solo admin de la empresa cliente
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.decide_support_access(
  p_log_id uuid,
  p_decision text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_log public.platform_support_access_logs;
  v_duration interval;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'Solo el administrador de la empresa puede gestionar accesos de soporte'
      USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected', 'revoked') THEN
    RAISE EXCEPTION 'Decisión inválida: %', p_decision;
  END IF;

  SELECT * INTO v_log
  FROM public.platform_support_access_logs
  WHERE id = p_log_id
    AND company_id = private.current_company_id();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Solicitud de acceso no encontrada en tu empresa'
      USING ERRCODE = '42501';
  END IF;

  IF p_decision = 'approved' THEN
    IF v_log.status <> 'pending' THEN
      RAISE EXCEPTION 'Solo se pueden autorizar solicitudes pendientes';
    END IF;
    v_duration := v_log.expires_at - v_log.starts_at;
    UPDATE public.platform_support_access_logs
    SET status = 'approved',
        authorized_by_user_id = auth.uid(),
        starts_at = now(),
        expires_at = now() + v_duration
    WHERE id = p_log_id;

  ELSIF p_decision = 'rejected' THEN
    IF v_log.status <> 'pending' THEN
      RAISE EXCEPTION 'Solo se pueden rechazar solicitudes pendientes';
    END IF;
    UPDATE public.platform_support_access_logs
    SET status = 'rejected',
        authorized_by_user_id = auth.uid()
    WHERE id = p_log_id;

  ELSIF p_decision = 'revoked' THEN
    IF v_log.status <> 'approved' THEN
      RAISE EXCEPTION 'Solo se pueden revocar accesos aprobados';
    END IF;
    UPDATE public.platform_support_access_logs
    SET status = 'revoked',
        revoked_at = now(),
        revoked_by = auth.uid()
    WHERE id = p_log_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.request_support_access(uuid, text, text, integer, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decide_support_access(uuid, text) TO authenticated;
