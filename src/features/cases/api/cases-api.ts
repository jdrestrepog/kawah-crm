import { queryOptions } from '@tanstack/react-query';
import type { CaseStatus } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { OPEN_CASE_STATUSES } from '../case-labels';
import type { CaseFilters, CaseFormValues } from '../schemas/case-schemas';

export const CASES_PAGE_SIZE = 25;

export const caseKeys = {
  all: ['cases'] as const,
  company: (companyId: string) => [...caseKeys.all, companyId] as const,
  list: (companyId: string, userId: string, filters: CaseFilters) =>
    [...caseKeys.company(companyId), 'list', userId, filters] as const,
  detail: (companyId: string, id: string) => [...caseKeys.company(companyId), 'detail', id] as const,
  byAccount: (companyId: string, accountId: string) =>
    [...caseKeys.company(companyId), 'account', accountId] as const,
  mine: (companyId: string, userId: string) => [...caseKeys.company(companyId), 'mine', userId] as const,
};

const PRIORITY_ORDER = 'priority';
const LIST_COLUMNS =
  'id, number, subject, type, priority, status, assigned_to, account_id, source_system, opened_at, last_activity_at, accounts(name)' as const;

export function casesListQuery(companyId: string, userId: string, filters: CaseFilters) {
  return queryOptions({
    queryKey: caseKeys.list(companyId, userId, filters),
    queryFn: async () => {
      const from = (filters.pagina - 1) * CASES_PAGE_SIZE;
      let query = supabase
        .from('cases')
        .select(LIST_COLUMNS, { count: 'exact' })
        .order(PRIORITY_ORDER, { ascending: false })
        .order('opened_at')
        .range(from, from + CASES_PAGE_SIZE - 1);
      if (filters.estado === 'abiertos') query = query.in('status', OPEN_CASE_STATUSES);
      else if (filters.estado !== 'todos') query = query.eq('status', filters.estado);
      if (filters.prioridad) query = query.eq('priority', filters.prioridad);
      if (filters.responsable === 'yo') query = query.eq('assigned_to', userId);
      else if (filters.responsable === 'sin') query = query.is('assigned_to', null);
      else if (filters.responsable) query = query.eq('assigned_to', filters.responsable);
      const q = filters.q?.replace(/[,()*%\\]/g, ' ').trim();
      if (q) {
        const n = /^#?\d+$/.test(q) ? Number(q.replace('#', '')) : null;
        query = n !== null ? query.eq('number', n) : query.ilike('subject', `%${q}%`);
      }
      const { data, error, count } = await query;
      if (error) throw error;
      return { rows: data, total: count ?? 0 };
    },
    placeholderData: (previous) => previous,
  });
}

export type CaseListRow = Awaited<
  ReturnType<NonNullable<ReturnType<typeof casesListQuery>['queryFn']>>
>['rows'][number];

export function caseDetailQuery(companyId: string, id: string) {
  return queryOptions({
    queryKey: caseKeys.detail(companyId, id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cases')
        .select(
          'id, number, subject, description, type, priority, status, account_id, contact_id, assigned_to, source_system, resolution, opened_at, first_response_at, resolved_at, closed_at, accounts(name), contacts(first_name, last_name, phone, email)',
        )
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export type CaseDetail = NonNullable<
  Awaited<ReturnType<NonNullable<ReturnType<typeof caseDetailQuery>['queryFn']>>>
>;

export function accountCasesQuery(companyId: string, accountId: string) {
  return queryOptions({
    queryKey: caseKeys.byAccount(companyId, accountId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cases')
        .select('id, number, subject, priority, status, opened_at')
        .eq('account_id', accountId)
        .order('opened_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      return data;
    },
  });
}

export function myOpenCasesQuery(companyId: string, userId: string) {
  return queryOptions({
    queryKey: caseKeys.mine(companyId, userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cases')
        .select('id, number, subject, priority, status, opened_at, accounts(name)')
        .eq('assigned_to', userId)
        .in('status', OPEN_CASE_STATUSES)
        .order('priority', { ascending: false })
        .order('opened_at')
        .limit(20);
      if (error) throw error;
      return data;
    },
  });
}

export function accountContactsQuery(companyId: string, accountId: string) {
  return queryOptions({
    queryKey: ['contacts', companyId, 'account', accountId] as const,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contacts')
        .select('id, first_name, last_name')
        .eq('account_id', accountId)
        .is('archived_at', null)
        .order('is_primary', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export async function createCase(companyId: string, values: CaseFormValues): Promise<string> {
  const { data, error } = await supabase
    .from('cases')
    // `number` lo asigna el trigger del consecutivo por empresa; 0 es un marcador.
    .insert({ company_id: companyId, number: 0, ...values })
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}

export async function updateCase(id: string, values: Partial<CaseFormValues> & { status?: CaseStatus; resolution?: string | null }) {
  const { error } = await supabase.from('cases').update(values).eq('id', id);
  if (error) throw error;
}
