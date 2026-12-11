-- ============================================================================
-- Migración 22: Invitaciones por enlace (RF-20a), decisión del 14 dic. 2026
--
-- El administrador invita desde el CRM y envía el enlace por WhatsApp. El
-- enlace es la prueba: aleatorio, de un solo uso, vence a los 14 días y fija
-- el correo. Solo se guarda su huella SHA-256: el enlace se muestra una vez.
-- La cuenta la crea la Edge Function invitation-accept con la llave de
-- servicio (correo ya confirmado), porque el correo de confirmación de
-- Supabase no llega a clientes sin un SMTP propio.
-- ============================================================================

ALTER TABLE public.company_invitations
  ADD COLUMN token_hash text UNIQUE,
  ADD COLUMN revoked_at timestamptz,
  ADD COLUMN last_sent_at timestamptz;

-- Huella del enlace (hex de SHA-256). La Edge Function calcula la misma.
CREATE OR REPLACE FUNCTION private.invitation_token_hash(p_token text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;

CREATE OR REPLACE FUNCTION private.new_invitation_token()
RETURNS text
LANGUAGE sql
VOLATILE
AS $$
  SELECT encode(extensions.gen_random_bytes(24), 'hex');
$$;

-- Una invitación revocada ya no se acepta por correo (disparador de Auth)
CREATE OR REPLACE FUNCTION private.accept_pending_invitation(p_user_id uuid, p_email text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv public.company_invitations;
BEGIN
  IF p_email IS NULL OR EXISTS (SELECT 1 FROM public.user_profiles WHERE id = p_user_id) THEN
    RETURN false;
  END IF;

  SELECT * INTO v_inv FROM public.company_invitations
  WHERE email_normalized = lower(trim(p_email))
    AND accepted_at IS NULL
    AND revoked_at IS NULL
    AND expires_at > now()
  ORDER BY created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  INSERT INTO public.user_profiles (id, company_id, full_name, email, role, can_export)
  VALUES (p_user_id, v_inv.company_id, v_inv.full_name, p_email, v_inv.role, v_inv.can_export);

  UPDATE public.company_invitations
  SET accepted_at = now(), accepted_user_id = p_user_id
  WHERE id = v_inv.id;

  RETURN true;
END;
$$;

-- ----------------------------------------------------------------------------
-- Crear o renovar (el administrador de la empresa)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_company_invitation(
  p_email text,
  p_full_name text,
  p_role public.user_role,
  p_can_export boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company uuid := private.current_company_id();
  v_email text := lower(trim(p_email));
  v_token text := private.new_invitation_token();
  v_id uuid;
BEGIN
  IF v_company IS NULL OR NOT private.is_admin() THEN
    RAISE EXCEPTION 'Solo el administrador invita usuarios' USING ERRCODE = '42501';
  END IF;
  IF v_email IS NULL OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'El correo no es válido.' USING ERRCODE = '22023';
  END IF;
  IF nullif(trim(p_full_name), '') IS NULL OR length(p_full_name) > 120 THEN
    RAISE EXCEPTION 'Escribe el nombre de la persona.' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_profiles WHERE lower(email) = v_email) THEN
    RAISE EXCEPTION 'Ese correo ya tiene usuario en Kawah CRM.' USING ERRCODE = '23505';
  END IF;

  -- Una invitación pendiente por correo y empresa: se renueva si ya existe
  UPDATE public.company_invitations
  SET full_name = trim(p_full_name), role = p_role, can_export = coalesce(p_can_export, false),
      token_hash = private.invitation_token_hash(v_token), revoked_at = NULL,
      expires_at = now() + interval '14 days', last_sent_at = now(), invited_by = auth.uid()
  WHERE company_id = v_company AND email_normalized = v_email AND accepted_at IS NULL
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    INSERT INTO public.company_invitations (
      company_id, email, full_name, role, can_export, invited_by, token_hash, last_sent_at
    )
    VALUES (
      v_company, v_email, trim(p_full_name), p_role, coalesce(p_can_export, false), auth.uid(),
      private.invitation_token_hash(v_token), now()
    )
    RETURNING id INTO v_id;
  END IF;

  RETURN jsonb_build_object('invitation_id', v_id, 'token', v_token);
END;
$$;

-- Nuevo enlace para una invitación pendiente (el anterior deja de servir)
CREATE OR REPLACE FUNCTION public.renew_company_invitation(p_invitation_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token text := private.new_invitation_token();
  v_id uuid;
BEGIN
  UPDATE public.company_invitations
  SET token_hash = private.invitation_token_hash(v_token), revoked_at = NULL,
      expires_at = now() + interval '14 days', last_sent_at = now()
  WHERE id = p_invitation_id
    AND accepted_at IS NULL
    AND ((company_id = private.current_company_id() AND private.is_admin())
         OR private.is_platform_admin())
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Invitación no encontrada' USING ERRCODE = 'P0002';
  END IF;
  RETURN jsonb_build_object('invitation_id', v_id, 'token', v_token);
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_company_invitation(p_invitation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.company_invitations
  SET revoked_at = now(), token_hash = NULL
  WHERE id = p_invitation_id
    AND accepted_at IS NULL
    AND company_id = private.current_company_id()
    AND private.is_admin();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitación no encontrada' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- Página pública /invitacion/:enlace
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.invitation_preview(p_token text)
RETURNS TABLE (company_name text, full_name text, email text, role public.user_role, status text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(nullif(trim(b.trade_name), ''), c.name), i.full_name, i.email, i.role,
         CASE
           WHEN i.accepted_at IS NOT NULL THEN 'used'
           WHEN i.revoked_at IS NOT NULL THEN 'revoked'
           WHEN i.expires_at <= now() THEN 'expired'
           WHEN c.status <> 'active' THEN 'company_suspended'
           ELSE 'valid'
         END
  FROM public.company_invitations i
  JOIN public.companies c ON c.id = i.company_id
  LEFT JOIN public.company_branding b ON b.company_id = i.company_id
  WHERE i.token_hash = private.invitation_token_hash(p_token);
$$;

-- Acepta con un usuario que ya existe (inició sesión y no tiene empresa)
CREATE OR REPLACE FUNCTION public.accept_company_invitation(p_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv public.company_invitations;
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Inicia sesión para aceptar la invitación' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_profiles WHERE id = auth.uid()) THEN
    RAISE EXCEPTION 'Tu usuario ya pertenece a una empresa.' USING ERRCODE = '23505';
  END IF;

  SELECT * INTO v_inv FROM public.company_invitations
  WHERE token_hash = private.invitation_token_hash(p_token)
    AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now()
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La invitación no es válida o ya venció.' USING ERRCODE = 'P0002';
  END IF;
  IF v_inv.email_normalized <> v_email THEN
    RAISE EXCEPTION 'Esta invitación es para otro correo.' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.user_profiles (id, company_id, full_name, email, role, can_export)
  VALUES (auth.uid(), v_inv.company_id, v_inv.full_name, v_inv.email, v_inv.role, v_inv.can_export);
  UPDATE public.company_invitations
  SET accepted_at = now(), accepted_user_id = auth.uid(), token_hash = NULL
  WHERE id = v_inv.id;
  RETURN v_inv.company_id;
END;
$$;

-- Lo usa solo la Edge Function (llave de servicio) tras crear la cuenta: liga
-- al usuario con la empresa de ESTE enlace y quema el enlace.
CREATE OR REPLACE FUNCTION public.accept_invitation_for_user(p_token text, p_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv public.company_invitations;
BEGIN
  SELECT * INTO v_inv FROM public.company_invitations
  WHERE token_hash = private.invitation_token_hash(p_token)
    AND revoked_at IS NULL AND expires_at > now()
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La invitación no es válida o ya venció.' USING ERRCODE = 'P0002';
  END IF;

  -- El disparador de Auth pudo haberla aceptado ya al crear el usuario
  IF NOT EXISTS (SELECT 1 FROM public.user_profiles WHERE id = p_user_id) THEN
    INSERT INTO public.user_profiles (id, company_id, full_name, email, role, can_export)
    VALUES (p_user_id, v_inv.company_id, v_inv.full_name, v_inv.email, v_inv.role, v_inv.can_export);
  END IF;
  UPDATE public.company_invitations
  SET accepted_at = coalesce(accepted_at, now()), accepted_user_id = p_user_id, token_hash = NULL
  WHERE id = v_inv.id;
  RETURN v_inv.company_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- Plataforma: al crear una empresa, Kawah recibe el enlace del administrador
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.platform_create_company(
  p_name text,
  p_nit text,
  p_admin_email text,
  p_admin_full_name text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company uuid;
  v_invitation uuid;
  v_existing_user uuid;
  v_profile_created boolean := false;
  v_token text := private.new_invitation_token();
BEGIN
  IF NOT private.is_platform_admin() THEN
    RAISE EXCEPTION 'Solo un superadministrador de plataforma puede crear empresas'
      USING ERRCODE = '42501';
  END IF;
  IF coalesce(trim(p_name), '') = '' OR coalesce(trim(p_admin_email), '') = ''
     OR coalesce(trim(p_admin_full_name), '') = '' THEN
    RAISE EXCEPTION 'Nombre de empresa, correo y nombre del administrador son obligatorios';
  END IF;

  INSERT INTO public.companies (name, nit, created_by)
  VALUES (trim(p_name), nullif(trim(p_nit), ''), auth.uid())
  RETURNING id INTO v_company;

  INSERT INTO public.company_invitations (
    company_id, email, full_name, role, can_export, invited_by, token_hash, last_sent_at
  )
  VALUES (
    v_company, trim(p_admin_email), trim(p_admin_full_name), 'admin', true, auth.uid(),
    private.invitation_token_hash(v_token), now()
  )
  RETURNING id INTO v_invitation;

  SELECT id INTO v_existing_user FROM auth.users WHERE lower(email) = lower(trim(p_admin_email));
  IF v_existing_user IS NOT NULL THEN
    v_profile_created := private.accept_pending_invitation(v_existing_user, trim(p_admin_email));
  END IF;

  RETURN jsonb_build_object(
    'company_id', v_company,
    'invitation_id', v_invitation,
    'admin_linked', v_profile_created,
    'token', CASE WHEN v_profile_created THEN NULL ELSE v_token END
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- Permisos de ejecución
-- ----------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.create_company_invitation(text, text, public.user_role, boolean) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.renew_company_invitation(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.revoke_company_invitation(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.accept_company_invitation(text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.accept_invitation_for_user(text, uuid) FROM anon, public, authenticated;
REVOKE EXECUTE ON FUNCTION public.invitation_preview(text) FROM public;

GRANT EXECUTE ON FUNCTION public.create_company_invitation(text, text, public.user_role, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.renew_company_invitation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_company_invitation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_company_invitation(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_invitation_for_user(text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.invitation_preview(text) TO anon, authenticated;
