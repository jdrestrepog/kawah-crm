-- ============================================================================
-- Migración 14: Entrega 1E — nuevos recordatorios de seguimiento (RF-41)
-- Va sola porque un valor nuevo de enum no se puede usar en la misma
-- transacción en que se crea.
-- ============================================================================
ALTER TYPE public.automation_kind ADD VALUE IF NOT EXISTS 'lead_no_contact';
ALTER TYPE public.automation_kind ADD VALUE IF NOT EXISTS 'quote_no_reply';
ALTER TYPE public.automation_kind ADD VALUE IF NOT EXISTS 'welcome';
