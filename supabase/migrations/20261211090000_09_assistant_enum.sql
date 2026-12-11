-- ============================================================================
-- Migración 09: Agregar valor 'assistant' al enum public.user_role
-- Kawah CRM — Fase 1, Entrega 1A
--
-- Se separa en su propia migración porque PostgreSQL no permite usar un valor
-- recién agregado a un ENUM dentro de la misma transacción.
-- ============================================================================

ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'assistant';
