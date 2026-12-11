import { queryOptions } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { BoardOpportunity, BoardStage } from '../board';
import type { BoardFilters, LostValues, OpportunityFormValues } from '../schemas/opportunity-schemas';

/** Ganadas y perdidas visibles en el tablero: solo las cerradas en los últimos 30 días. */
export const CLOSED_WINDOW_DAYS = 30;
/** Tope de seguridad de tarjetas por tablero; más allá se usa la vista de lista (futura). */
export const BOARD_LIMIT = 500;

export const opportunityKeys = {
  all: ['opportunities'] as const,
  company: (companyId: string) => [...opportunityKeys.all, companyId] as const,
  board: (companyId: string, filters: BoardFilters) =>
    [...opportunityKeys.company(companyId), 'board', filters] as const,
  pipeline: (companyId: string) => ['pipeline', companyId] as const,
  lossReasons: (companyId: string) => ['loss_reasons', companyId, 'opportunities'] as const,
  accountOptions: (companyId: string, q: string) => ['accounts', companyId, 'options', q] as const,
};

export function defaultPipelineQuery(companyId: string) {
  return queryOptions({
    queryKey: opportunityKeys.pipeline(companyId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('pipelines')
        .select('id, name, pipeline_stages(id, name, position, kind, probability, is_active)')
        .eq('is_default', true)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('La empresa no tiene un pipeline configurado.');
      const stages: BoardStage[] = data.pipeline_stages.filter((s) => s.is_active);
      return { id: data.id, name: data.name, stages };
    },
    staleTime: 10 * 60_000,
  });
}

export function boardQuery(companyId: string, pipelineId: string, filters: BoardFilters) {
  return queryOptions({
    queryKey: opportunityKeys.board(companyId, filters),
    queryFn: async (): Promise<BoardOpportunity[]> => {
      const since = new Date(Date.now() - CLOSED_WINDOW_DAYS * 86_400_000).toISOString();
      let query = supabase
        .from('opportunities')
        .select(
          'id, name, amount, stage_id, status, owner_id, account_id, contact_id, expected_close_date, stage_changed_at, accounts(name)',
        )
        .eq('pipeline_id', pipelineId)
        .is('archived_at', null)
        .or(`status.eq.open,closed_at.gte.${since}`)
        .order('stage_changed_at', { ascending: false })
        .limit(BOARD_LIMIT);
      if (filters.responsable) query = query.eq('owner_id', filters.responsable);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}

export function opportunityLossReasonsQuery(companyId: string) {
  return queryOptions({
    queryKey: opportunityKeys.lossReasons(companyId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('loss_reasons')
        .select('id, name')
        .eq('applies_to_opportunities', true)
        .eq('is_active', true)
        .order('position');
      if (error) throw error;
      return data;
    },
    staleTime: 10 * 60_000,
  });
}

export function accountOptionsQuery(companyId: string, q: string) {
  return queryOptions({
    queryKey: opportunityKeys.accountOptions(companyId, q),
    queryFn: async () => {
      let query = supabase
        .from('accounts')
        .select('id, name')
        .is('archived_at', null)
        .order('name')
        .limit(20);
      const term = q.replace(/[,()*%\\]/g, ' ').trim();
      if (term) query = query.ilike('name', `%${term}%`);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}

export async function moveOpportunity(id: string, stageId: string, lost?: LostValues): Promise<void> {
  const { error } = await supabase
    .from('opportunities')
    .update({ stage_id: stageId, ...(lost ?? {}) })
    .eq('id', id);
  if (error) throw error;
}

export async function createOpportunity(
  companyId: string,
  pipelineId: string,
  values: OpportunityFormValues,
): Promise<void> {
  const { error } = await supabase
    .from('opportunities')
    .insert({ company_id: companyId, pipeline_id: pipelineId, ...values });
  if (error) throw error;
}

/** Días sin actividad para considerar que una oportunidad necesita atención en Mi día [S]. */
export const NO_ACTIVITY_DAYS = 7;

export function myQuietOpportunitiesQuery(companyId: string, userId: string) {
  return queryOptions({
    queryKey: [...opportunityKeys.company(companyId), 'quiet', userId] as const,
    queryFn: async () => {
      const limit = new Date(Date.now() - NO_ACTIVITY_DAYS * 86_400_000).toISOString();
      const { data, error } = await supabase
        .from('opportunities')
        .select('id, name, amount, account_id, last_activity_at, created_at, accounts(name), pipeline_stages(name)')
        .eq('owner_id', userId)
        .eq('status', 'open')
        .is('archived_at', null)
        .or(`last_activity_at.lt.${limit},and(last_activity_at.is.null,created_at.lt.${limit})`)
        .order('last_activity_at', { nullsFirst: true })
        .limit(20);
      if (error) throw error;
      return data;
    },
  });
}
