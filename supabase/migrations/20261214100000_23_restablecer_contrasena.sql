-- ============================================================================
-- Migración 23: Restablecer contraseña con enlace (decisión del 14 dic. 2026)
--
-- El correo de recuperación de Supabase no llega a clientes sin SMTP propio.
-- Mientras llega el correo (Resend), el administrador de la empresa genera
-- un enlace para un miembro de su equipo y se lo envía por WhatsApp. Igual
-- que las invitaciones: solo se guarda la huella SHA-256, sirve una vez,
-- vence en 24 horas y uno nuevo anula el anterior. La contraseña la cambia
-- la Edge Function password-reset con la llave de servicio.
-- ============================================================================

CREATE TABLE public.password_reset_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  token_hash text UNIQUE,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours',
  used_at timestamptz,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, user_id) REFERENCES public.user_profiles(company_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_password_reset_links_user ON public.password_reset_links(user_id, created_at DESC);

ALTER TABLE public.password_reset_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_reset_links FORCE ROW LEVEL SECURITY;

-- Solo lectura para el administrador (auditoría); se escribe con las funciones.
CREATE POLICY password_reset_links_select ON public.password_reset_links FOR SELECT TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin());

-- El administrador genera el enlace para alguien de SU empresa (no para sí
-- mismo: él puede cambiarla con la sesión abierta). El superadministrador
-- puede generarlo para cualquier usuario (p. ej. el administrador de un cliente).
CREATE OR REPLACE FUNCTION public.create_password_reset_link(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.user_profiles;
  v_token text := private.new_invitation_token();
  v_id uuid;
BEGIN
  SELECT * INTO v_profile FROM public.user_profiles WHERE id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuario no encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF NOT (
    private.is_platform_admin()
    OR (private.is_admin() AND v_profile.company_id = private.current_company_id()
        AND p_user_id <> auth.uid())
  ) THEN
    RAISE EXCEPTION 'Solo el administrador de la empresa genera este enlace' USING ERRCODE = '42501';
  END IF;

  -- Los enlaces anteriores sin usar dejan de servir
  UPDATE public.password_reset_links
  SET token_hash = NULL
  WHERE user_id = p_user_id AND used_at IS NULL;

  INSERT INTO public.password_reset_links (company_id, user_id, token_hash)
  VALUES (v_profile.company_id, p_user_id, private.invitation_token_hash(v_token))
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('link_id', v_id, 'token', v_token);
END;
$$;

-- Página pública /restablecer/:enlace
CREATE OR REPLACE FUNCTION public.password_reset_preview(p_token text)
RETURNS TABLE (full_name text, email text, company_name text, status text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.full_name, p.email, coalesce(nullif(trim(b.trade_name), ''), c.name),
         CASE
           WHEN l.used_at IS NOT NULL THEN 'used'
           WHEN l.expires_at <= now() THEN 'expired'
           WHEN NOT p.is_active OR c.status <> 'active' THEN 'inactive'
           ELSE 'valid'
         END
  FROM public.password_reset_links l
  JOIN public.user_profiles p ON p.id = l.user_id
  JOIN public.companies c ON c.id = l.company_id
  LEFT JOIN public.company_branding b ON b.company_id = l.company_id
  WHERE l.token_hash = private.invitation_token_hash(p_token);
$$;

-- Solo la Edge Function (llave de servicio): valida y quema el enlace, y
-- devuelve el usuario al que se le cambia la contraseña.
CREATE OR REPLACE FUNCTION public.consume_password_reset_link(p_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link public.password_reset_links;
BEGIN
  SELECT l.* INTO v_link
  FROM public.password_reset_links l
  JOIN public.user_profiles p ON p.id = l.user_id AND p.is_active
  JOIN public.companies c ON c.id = l.company_id AND c.status = 'active'
  WHERE l.token_hash = private.invitation_token_hash(p_token)
    AND l.used_at IS NULL
    AND l.expires_at > now()
  FOR UPDATE OF l;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'El enlace no es válido o ya venció.' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.password_reset_links
  SET used_at = now(), token_hash = NULL
  WHERE id = v_link.id;
  RETURN v_link.user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_password_reset_link(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.password_reset_preview(text) FROM public;
REVOKE EXECUTE ON FUNCTION public.consume_password_reset_link(text) FROM anon, public, authenticated;
GRANT EXECUTE ON FUNCTION public.create_password_reset_link(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.password_reset_preview(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_password_reset_link(text) TO service_role;
