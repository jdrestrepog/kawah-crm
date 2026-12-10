-- ============================================================================
-- Migración 08: Base lado CRM para conexión con POS (KawahPOS y Kawah Tech)
-- Kawah CRM — Cierre Fase 0 / Inicio Fase 1
--
-- Arquitectura (decisión 10 dic.):
--   - Los POS envían eventos firmados (outbox) hacia la Edge Function del CRM.
--   - El CRM guarda una copia local de solo lectura; sus vistas nunca consultan
--     los POS en vivo.
--   - Toda tabla lleva company_id NOT NULL y RLS forzada.
--   - Sin unión automática de clientes si hay duda: link_status = 'suggested'
--     hasta que un usuario lo confirme.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Conexiones POS por empresa (llaves revocables, sin contraseñas)
-- ----------------------------------------------------------------------------
CREATE TABLE public.pos_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  source_system public.source_system NOT NULL,
  label text NOT NULL,
  external_tenant_id text,
  status text NOT NULL DEFAULT 'connected' CHECK (status IN ('pending', 'connected', 'revoked')),
  signing_secret text NOT NULL,
  last_synced_at timestamptz,
  created_by uuid DEFAULT auth.uid(),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_pos_connections_company ON public.pos_connections(company_id, source_system);
CREATE TRIGGER trg_pos_connections_updated_at BEFORE UPDATE ON public.pos_connections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.pos_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_connections FORCE ROW LEVEL SECURITY;

-- Solo el admin de la empresa ve sus conexiones (nunca se expone a otras empresas)
CREATE POLICY pos_connections_select_admin
  ON public.pos_connections FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin());

-- RPC para crear conexión y devolver el secreto una sola vez
CREATE OR REPLACE FUNCTION public.create_pos_connection(
  p_source_system public.source_system,
  p_label text
)
RETURNS TABLE (connection_id uuid, signing_secret text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company_id uuid := private.current_company_id();
  v_secret text;
  v_id uuid;
BEGIN
  IF NOT private.is_admin() OR v_company_id IS NULL THEN
    RAISE EXCEPTION 'Solo el administrador puede crear conexiones POS' USING ERRCODE = '42501';
  END IF;

  IF length(trim(coalesce(p_label, ''))) < 2 THEN
    RAISE EXCEPTION 'Debes indicar un nombre para la conexión';
  END IF;

  v_secret := 'kwh_' || encode(extensions.gen_random_bytes(24), 'hex');

  INSERT INTO public.pos_connections (company_id, source_system, label, signing_secret, created_by)
  VALUES (v_company_id, p_source_system, trim(p_label), v_secret, auth.uid())
  RETURNING id INTO v_id;

  RETURN QUERY SELECT v_id, v_secret;
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_pos_connection(p_connection_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'Solo el administrador puede revocar conexiones POS' USING ERRCODE = '42501';
  END IF;

  UPDATE public.pos_connections
  SET status = 'revoked',
      revoked_at = now()
  WHERE id = p_connection_id
    AND company_id = private.current_company_id();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conexión no encontrada en tu empresa' USING ERRCODE = '42501';
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_pos_connection(public.source_system, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_pos_connection(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. Bandeja de eventos recibidos (idempotencia por event_id)
-- ----------------------------------------------------------------------------
CREATE TABLE public.pos_inbox_events (
  event_id uuid PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  connection_id uuid NOT NULL REFERENCES public.pos_connections(id) ON DELETE CASCADE,
  source_system public.source_system NOT NULL,
  event_type text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  error_message text
);

CREATE INDEX idx_pos_inbox_events_company ON public.pos_inbox_events(company_id, received_at DESC);

ALTER TABLE public.pos_inbox_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_inbox_events FORCE ROW LEVEL SECURITY;

CREATE POLICY pos_inbox_events_select_admin
  ON public.pos_inbox_events FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id() AND private.is_admin());

-- ----------------------------------------------------------------------------
-- 3. Vínculos POS <-> Cuenta del CRM (sin unión automática si hay duda)
-- ----------------------------------------------------------------------------
CREATE TABLE public.pos_customer_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  account_id uuid,
  source_system public.source_system NOT NULL,
  external_customer_id text NOT NULL,
  external_name text NOT NULL,
  external_document text,
  external_document_normalized text GENERATED ALWAYS AS (public.normalize_document(external_document)) STORED,
  external_phone text,
  external_email text,
  link_status text NOT NULL DEFAULT 'suggested' CHECK (link_status IN ('suggested', 'linked', 'ignored')),
  linked_by uuid,
  linked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, account_id) REFERENCES public.accounts(company_id, id) ON DELETE SET NULL (account_id),
  UNIQUE (company_id, source_system, external_customer_id)
);

CREATE INDEX idx_pos_customer_links_account ON public.pos_customer_links(company_id, account_id);
CREATE TRIGGER trg_pos_customer_links_updated_at BEFORE UPDATE ON public.pos_customer_links
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.pos_customer_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_customer_links FORCE ROW LEVEL SECURITY;

CREATE POLICY pos_customer_links_select
  ON public.pos_customer_links FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id());

CREATE POLICY pos_customer_links_update_sales_up
  ON public.pos_customer_links FOR UPDATE
  TO authenticated
  USING (company_id = private.current_company_id() AND private.current_user_role() <> 'support'::public.user_role)
  WITH CHECK (company_id = private.current_company_id() AND private.current_user_role() <> 'support'::public.user_role);

-- ----------------------------------------------------------------------------
-- 4. Compras POS (copia local de solo lectura) y detalle de ítems
-- ----------------------------------------------------------------------------
CREATE TABLE public.pos_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  account_id uuid,
  source_system public.source_system NOT NULL,
  external_sale_id text NOT NULL,
  external_customer_id text,
  sale_number text NOT NULL,
  purchased_at timestamptz NOT NULL,
  total_cop bigint NOT NULL,
  status text NOT NULL,
  is_voided boolean NOT NULL DEFAULT false,
  branch_name text,
  synced_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, account_id) REFERENCES public.accounts(company_id, id) ON DELETE SET NULL (account_id),
  UNIQUE (company_id, source_system, external_sale_id)
);

CREATE INDEX idx_pos_purchases_account_date ON public.pos_purchases(company_id, account_id, purchased_at DESC);

ALTER TABLE public.pos_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_purchases FORCE ROW LEVEL SECURITY;

CREATE POLICY pos_purchases_select
  ON public.pos_purchases FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id());

CREATE TABLE public.pos_purchase_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  purchase_id uuid NOT NULL REFERENCES public.pos_purchases(id) ON DELETE CASCADE,
  external_product_id text,
  product_name text NOT NULL,
  quantity numeric(10,2) NOT NULL CHECK (quantity > 0),
  unit_price_cop bigint NOT NULL,
  total_cop bigint NOT NULL
);

CREATE INDEX idx_pos_purchase_items_purchase ON public.pos_purchase_items(purchase_id);

ALTER TABLE public.pos_purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_purchase_items FORCE ROW LEVEL SECURITY;

CREATE POLICY pos_purchase_items_select
  ON public.pos_purchase_items FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id());

-- ----------------------------------------------------------------------------
-- 5. Resumen de compras por cuenta y POS (Vista 360)
-- ----------------------------------------------------------------------------
CREATE TABLE public.account_purchase_summaries (
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  account_id uuid NOT NULL,
  source_system public.source_system NOT NULL,
  total_spent_cop bigint NOT NULL DEFAULT 0,
  purchase_count integer NOT NULL DEFAULT 0,
  last_purchase_at timestamptz,
  avg_ticket_cop bigint NOT NULL DEFAULT 0,
  last_synced_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, account_id, source_system),
  FOREIGN KEY (company_id, account_id) REFERENCES public.accounts(company_id, id) ON DELETE CASCADE
);

ALTER TABLE public.account_purchase_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_purchase_summaries FORCE ROW LEVEL SECURITY;

CREATE POLICY account_purchase_summaries_select
  ON public.account_purchase_summaries FOR SELECT
  TO authenticated
  USING (company_id = private.current_company_id());
