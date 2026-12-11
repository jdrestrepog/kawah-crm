import { queryOptions } from '@tanstack/react-query';
import type { LeadStatus, Tables } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { LEAD_OPEN_STATUSES } from '../lead-status';
import type {
  ConvertLeadValues,
  DiscardLeadValues,
  LeadFilters,
  LeadFormValues,
} from '../schemas/lead-schemas';

export const LEADS_PAGE_SIZE = 25;

export const leadKeys = {
  all: ['leads'] as const,
  lists: (companyId: string) => [...leadKeys.all, companyId, 'list'] as const,
  list: (companyId: string, filters: LeadFilters) => [...leadKeys.lists(companyId), filters] as const,
  lossReasons: (companyId: string) => ['loss_reasons', companyId, 'leads'] as const,
};

const LEAD_COLUMNS =
  'id, first_name, last_name, business_name, phone, email, document, city, source, is_inbound, interest, status, owner_id, notes, first_contact_at, created_at, converted_opportunity_id, converted_account_id, tags' as const;

export type LeadRow = Pick<
  Tables<'leads'>,
  | 'id'
  | 'first_name'
  | 'last_name'
  | 'business_name'
  | 'phone'
  | 'email'
  | 'document'
  | 'city'
  | 'source'
  | 'is_inbound'
  | 'interest'
  | 'status'
  | 'owner_id'
  | 'notes'
  | 'first_contact_at'
  | 'created_at'
  | 'converted_opportunity_id'
  | 'converted_account_id'
  | 'tags'
>;

/** Quita caracteres que rompen la sintaxis de filtros de PostgREST. */
export function sanitizeSearch(q: string): string {
  return q.replace(/[,()*%\\]/g, ' ').trim();
}

export function leadsListQuery(companyId: string, filters: LeadFilters) {
  return queryOptions({
    queryKey: leadKeys.list(companyId, filters),
    queryFn: async () => {
      const from = (filters.pagina - 1) * LEADS_PAGE_SIZE;
      let query = supabase
        .from('leads')
        .select(LEAD_COLUMNS, { count: 'exact' })
        .is('archived_at', null)
        .order('created_at', { ascending: false })
        .range(from, from + LEADS_PAGE_SIZE - 1);

      if (filters.estado === 'abiertos') query = query.in('status', LEAD_OPEN_STATUSES);
      else if (filters.estado !== 'todos') query = query.eq('status', filters.estado);
      if (filters.responsable) query = query.eq('owner_id', filters.responsable);

      const q = filters.q ? sanitizeSearch(filters.q) : '';
      if (q) {
        const like = `%${q}%`;
        query = query.or(
          `first_name.ilike.${like},last_name.ilike.${like},business_name.ilike.${like},email.ilike.${like},phone.ilike.${like}`,
        );
      }

      const { data, error, count } = await query;
      if (error) throw error;
      return { rows: data as LeadRow[], total: count ?? 0 };
    },
    placeholderData: (previous) => previous,
  });
}

export function leadLossReasonsQuery(companyId: string) {
  return queryOptions({
    queryKey: leadKeys.lossReasons(companyId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('loss_reasons')
        .select('id, name')
        .eq('applies_to_leads', true)
        .eq('is_active', true)
        .order('position');
      if (error) throw error;
      return data;
    },
    staleTime: 10 * 60_000,
  });
}

export async function createLead(companyId: string, values: LeadFormValues): Promise<void> {
  const { error } = await supabase.from('leads').insert({ company_id: companyId, ...values });
  if (error) throw error;
}

export async function updateLead(id: string, values: LeadFormValues): Promise<void> {
  const { error } = await supabase.from('leads').update(values).eq('id', id);
  if (error) throw error;
}

export async function changeLeadStatus(id: string, status: LeadStatus): Promise<void> {
  const { error } = await supabase.from('leads').update({ status }).eq('id', id);
  if (error) throw error;
}

export async function discardLead(id: string, values: DiscardLeadValues): Promise<void> {
  const { error } = await supabase
    .from('leads')
    .update({ status: 'discarded', ...values })
    .eq('id', id);
  if (error) throw error;
}

export async function convertLead(id: string, values: ConvertLeadValues) {
  const { data, error } = await supabase.rpc('convert_lead', {
    p_lead_id: id,
    p_create_opportunity: values.create_opportunity,
    p_opportunity_name: values.opportunity_name,
    p_amount: values.amount,
    ...(values.expected_close_date ? { p_expected_close_date: values.expected_close_date } : {}),
  });
  if (error) throw error;
  return data;
}

/** Mis leads en Nuevo: los entrantes cuentan para la meta de primer contacto en 1 hora hábil. */
export function myLeadsToContactQuery(companyId: string, userId: string) {
  return queryOptions({
    queryKey: [...leadKeys.all, companyId, 'to-contact', userId] as const,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('leads')
        .select('id, first_name, last_name, business_name, phone, is_inbound, created_at')
        .eq('owner_id', userId)
        .eq('status', 'new')
        .is('archived_at', null)
        .order('is_inbound', { ascending: false })
        .order('created_at')
        .limit(20);
      if (error) throw error;
      return data;
    },
  });
}
