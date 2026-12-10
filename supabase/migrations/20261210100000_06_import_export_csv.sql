-- ============================================================================
-- Migración 06: Importación y exportación CSV controlada por rol (RF-14, RF-18)
-- Kawah CRM — Fase 0, Entrega 6
--
-- Reglas de exportación (RF-14):
--   - admin: siempre permitido en su empresa
--   - manager: permitido solo si user_profiles.can_export = true
--   - sales y support: denegado (sin exportación masiva)
--
-- Todas las RPCs de lectura/exportación son SECURITY INVOKER para que la RLS
-- de cada tabla garantice el aislamiento por empresa sin excepciones.
-- ============================================================================

CREATE OR REPLACE FUNCTION private.can_current_user_export()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_profiles
    WHERE id = auth.uid()
      AND is_active = true
      AND (
        role = 'admin'::public.user_role
        OR (role = 'manager'::public.user_role AND can_export = true)
      )
  );
$$;

GRANT EXECUTE ON FUNCTION private.can_current_user_export() TO authenticated;

-- ----------------------------------------------------------------------------
-- 1. Exportación de leads (RF-14)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.export_leads_csv()
RETURNS TABLE (
  first_name text,
  last_name text,
  business_name text,
  document_type text,
  document text,
  phone text,
  email text,
  city text,
  source text,
  is_inbound boolean,
  interest text,
  status text,
  owner_name text,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT private.can_current_user_export() THEN
    RAISE EXCEPTION 'No tienes permiso para exportar datos' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    l.first_name,
    l.last_name,
    l.business_name,
    l.document_type,
    l.document,
    l.phone,
    l.email,
    l.city,
    l.source,
    l.is_inbound,
    l.interest,
    l.status::text,
    u.full_name,
    l.created_at
  FROM public.leads l
  LEFT JOIN public.user_profiles u ON u.id = l.owner_id
  WHERE l.archived_at IS NULL
  ORDER BY l.created_at DESC;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Exportación de cuentas (RF-14)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.export_accounts_csv()
RETURNS TABLE (
  name text,
  kind text,
  status text,
  document_type text,
  document text,
  phone text,
  email text,
  city text,
  address text,
  industry text,
  owner_name text,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT private.can_current_user_export() THEN
    RAISE EXCEPTION 'No tienes permiso para exportar datos' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    a.name,
    a.kind::text,
    a.status::text,
    a.document_type,
    a.document,
    a.phone,
    a.email,
    a.city,
    a.address,
    a.industry,
    u.full_name,
    a.created_at
  FROM public.accounts a
  LEFT JOIN public.user_profiles u ON u.id = a.owner_id
  WHERE a.archived_at IS NULL
  ORDER BY a.name;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Exportación de contactos (RF-14)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.export_contacts_csv()
RETURNS TABLE (
  account_name text,
  first_name text,
  last_name text,
  job_title text,
  document_type text,
  document text,
  phone text,
  email text,
  is_primary boolean,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT private.can_current_user_export() THEN
    RAISE EXCEPTION 'No tienes permiso para exportar datos' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    a.name,
    c.first_name,
    c.last_name,
    c.job_title,
    c.document_type,
    c.document,
    c.phone,
    c.email,
    c.is_primary,
    c.created_at
  FROM public.contacts c
  JOIN public.accounts a ON a.id = c.account_id
  WHERE c.archived_at IS NULL
  ORDER BY a.name, c.first_name;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Exportación de oportunidades (RF-14)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.export_opportunities_csv()
RETURNS TABLE (
  title text,
  account_name text,
  stage_name text,
  status text,
  amount numeric,
  expected_close_date date,
  owner_name text,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT private.can_current_user_export() THEN
    RAISE EXCEPTION 'No tienes permiso para exportar datos' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    o.name,
    a.name,
    s.name,
    o.status::text,
    o.amount,
    o.expected_close_date,
    u.full_name,
    o.created_at
  FROM public.opportunities o
  JOIN public.accounts a ON a.id = o.account_id
  JOIN public.pipeline_stages s ON s.id = o.stage_id
  LEFT JOIN public.user_profiles u ON u.id = o.owner_id
  WHERE o.archived_at IS NULL
  ORDER BY o.created_at DESC;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Exportación de casos (RF-14)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.export_cases_csv()
RETURNS TABLE (
  subject text,
  account_name text,
  case_type text,
  priority text,
  status text,
  source_system text,
  owner_name text,
  created_at timestamptz,
  closed_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT private.can_current_user_export() THEN
    RAISE EXCEPTION 'No tienes permiso para exportar datos' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    cs.subject,
    a.name,
    cs.case_type::text,
    cs.priority::text,
    cs.status::text,
    cs.source_system::text,
    u.full_name,
    cs.created_at,
    cs.closed_at
  FROM public.cases cs
  JOIN public.accounts a ON a.id = cs.account_id
  LEFT JOIN public.user_profiles u ON u.id = cs.owner_id
  WHERE cs.archived_at IS NULL
  ORDER BY cs.created_at DESC;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Verificación por lotes de posibles duplicados para importación CSV (RF-18)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_csv_duplicates(
  p_entity text,
  p_documents text[] DEFAULT '{}'::text[],
  p_phones text[] DEFAULT '{}'::text[],
  p_emails text[] DEFAULT '{}'::text[]
)
RETURNS TABLE (
  match_field text,
  normalized_value text,
  existing_label text
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF p_entity = 'leads' THEN
    RETURN QUERY
    SELECT 'document'::text, l.document_normalized, trim(concat_ws(' ', l.first_name, l.last_name))
    FROM public.leads l
    WHERE l.archived_at IS NULL AND l.document_normalized = ANY(p_documents)
    UNION ALL
    SELECT 'phone'::text, l.phone_normalized, trim(concat_ws(' ', l.first_name, l.last_name))
    FROM public.leads l
    WHERE l.archived_at IS NULL AND l.phone_normalized = ANY(p_phones)
    UNION ALL
    SELECT 'email'::text, l.email_normalized, trim(concat_ws(' ', l.first_name, l.last_name))
    FROM public.leads l
    WHERE l.archived_at IS NULL AND l.email_normalized = ANY(p_emails);

  ELSIF p_entity = 'accounts' THEN
    RETURN QUERY
    SELECT 'document'::text, a.document_normalized, a.name
    FROM public.accounts a
    WHERE a.archived_at IS NULL AND a.document_normalized = ANY(p_documents)
    UNION ALL
    SELECT 'phone'::text, a.phone_normalized, a.name
    FROM public.accounts a
    WHERE a.archived_at IS NULL AND a.phone_normalized = ANY(p_phones)
    UNION ALL
    SELECT 'email'::text, a.email_normalized, a.name
    FROM public.accounts a
    WHERE a.archived_at IS NULL AND a.email_normalized = ANY(p_emails);

  ELSIF p_entity = 'contacts' THEN
    RETURN QUERY
    SELECT 'document'::text, c.document_normalized, trim(concat_ws(' ', c.first_name, c.last_name))
    FROM public.contacts c
    WHERE c.archived_at IS NULL AND c.document_normalized = ANY(p_documents)
    UNION ALL
    SELECT 'phone'::text, c.phone_normalized, trim(concat_ws(' ', c.first_name, c.last_name))
    FROM public.contacts c
    WHERE c.archived_at IS NULL AND c.phone_normalized = ANY(p_phones)
    UNION ALL
    SELECT 'email'::text, c.email_normalized, trim(concat_ws(' ', c.first_name, c.last_name))
    FROM public.contacts c
    WHERE c.archived_at IS NULL AND c.email_normalized = ANY(p_emails);
  ELSE
    RAISE EXCEPTION 'Entidad no soportada para verificación de duplicados: %', p_entity;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.export_leads_csv() TO authenticated;
GRANT EXECUTE ON FUNCTION public.export_accounts_csv() TO authenticated;
GRANT EXECUTE ON FUNCTION public.export_contacts_csv() TO authenticated;
GRANT EXECUTE ON FUNCTION public.export_opportunities_csv() TO authenticated;
GRANT EXECUTE ON FUNCTION public.export_cases_csv() TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_csv_duplicates(text, text[], text[], text[]) TO authenticated;
