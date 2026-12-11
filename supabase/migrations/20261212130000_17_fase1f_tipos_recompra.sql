-- ============================================================================
-- Migración 17: Entrega 1F manual — tipos de recompra y recomendación
-- Va sola porque un valor nuevo de enum no se puede usar en la misma
-- transacción en que se crea.
-- ============================================================================
ALTER TYPE public.task_type ADD VALUE IF NOT EXISTS 'repurchase';
ALTER TYPE public.task_type ADD VALUE IF NOT EXISTS 'recommendation';
ALTER TYPE public.automation_kind ADD VALUE IF NOT EXISTS 'repurchase';
ALTER TYPE public.automation_kind ADD VALUE IF NOT EXISTS 'recommendation';
