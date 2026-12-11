import { queryOptions } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { normalizeDocument, normalizeEmail, normalizePhone } from '@/lib/normalize';
import type {
  AccountFilters,
  AccountFormValues,
  ContactFormValues,
} from '../schemas/account-schemas';

export const ACCOUNTS_PAGE_SIZE = 25;

export const accountKeys = {
  all: ['accounts'] as const,
  company: (companyId: string) => [...accountKeys.all, companyId] as const,
  list: (companyId: string, filters: AccountFilters) =>
    [...accountKeys.company(companyId), 'list', filters] as const,
  detail: (companyId: string, id: string) => [...accountKeys.company(companyId), 'detail', id] as const,
  duplicates: (companyId: string, key: string) =>
    [...accountKeys.company(companyId), 'duplicates', key] as const,
};

const ACCOUNT_COLUMNS =
  'id, name, kind, status, document_type, document, phone, email, city, address, industry, owner_id, notes, tags, source_system, source_id, created_at' as const;

function sanitize(q: string) {
  return q.replace(/[,()*%\\]/g, ' ').trim();
}

export function accountsListQuery(companyId: string, filters: AccountFilters) {
  return queryOptions({
    queryKey: accountKeys.list(companyId, filters),
    queryFn: async () => {
      const from = (filters.pagina - 1) * ACCOUNTS_PAGE_SIZE;
      let query = supabase
        .from('accounts')
        .select('id, name, kind, status, document, phone, email, city, owner_id, contacts(count)', {
          count: 'exact',
        })
        .is('archived_at', null)
        .order('name')
        .range(from, from + ACCOUNTS_PAGE_SIZE - 1);
      if (filters.estado !== 'todos') query = query.eq('status', filters.estado);
      const q = filters.q ? sanitize(filters.q) : '';
      if (q) {
        const like = `%${q}%`;
        const digits = q.replace(/\D/g, '');
        query = query.or(
          [
            `name.ilike.${like}`,
            `email.ilike.${like}`,
            digits.length >= 4 ? `phone_normalized.ilike.%${digits}%` : null,
            digits.length >= 4 ? `document_normalized.ilike.%${digits}%` : null,
          ]
            .filter(Boolean)
            .join(','),
        );
      }
      const { data, error, count } = await query;
      if (error) throw error;
      return { rows: data, total: count ?? 0 };
    },
    placeholderData: (previous) => previous,
  });
}

export function accountDetailQuery(companyId: string, id: string) {
  return queryOptions({
    queryKey: accountKeys.detail(companyId, id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('accounts')
        .select(
          `${ACCOUNT_COLUMNS},
           contacts(id, first_name, last_name, job_title, phone, email, is_primary, notes, tags, archived_at),
           opportunities(id, name, amount, status, stage_changed_at, closed_at, pipeline_stages(name))`,
        )
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export type AccountDetail = NonNullable<
  Awaited<ReturnType<NonNullable<ReturnType<typeof accountDetailQuery>['queryFn']>>>
>;

export interface DuplicateCandidate {
  id: string;
  name: string;
  matchedBy: ('documento' | 'teléfono' | 'correo')[];
}

/**
 * Posibles duplicados por documento, teléfono o correo normalizados (RF-03).
 * Solo sugiere: nunca une registros.
 */
export function accountDuplicatesQuery(
  companyId: string,
  input: { document?: string | null; phone?: string | null; email?: string | null; excludeId?: string },
) {
  const doc = normalizeDocument(input.document);
  const phone = normalizePhone(input.phone);
  const email = normalizeEmail(input.email);
  const key = [doc, phone, email, input.excludeId].join('|');

  return queryOptions({
    queryKey: accountKeys.duplicates(companyId, key),
    enabled: Boolean(doc || (phone && phone.length >= 7) || email),
    queryFn: async (): Promise<DuplicateCandidate[]> => {
      const filters = [
        doc ? `document_normalized.eq.${doc}` : null,
        phone && phone.length >= 7 ? `phone_normalized.eq.${phone}` : null,
        email ? `email_normalized.eq.${email.replace(/[,()]/g, '')}` : null,
      ].filter(Boolean);
      let query = supabase
        .from('accounts')
        .select('id, name, document_normalized, phone_normalized, email_normalized')
        .or(filters.join(','))
        .limit(5);
      if (input.excludeId) query = query.neq('id', input.excludeId);
      const { data, error } = await query;
      if (error) throw error;
      return data.map((a) => ({
        id: a.id,
        name: a.name,
        matchedBy: [
          doc && a.document_normalized === doc ? ('documento' as const) : null,
          phone && a.phone_normalized === phone ? ('teléfono' as const) : null,
          email && a.email_normalized === email ? ('correo' as const) : null,
        ].filter((m): m is 'documento' | 'teléfono' | 'correo' => m !== null),
      }));
    },
  });
}

export async function createAccount(companyId: string, values: AccountFormValues): Promise<string> {
  const { data, error } = await supabase
    .from('accounts')
    .insert({ company_id: companyId, ...values })
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}

export async function updateAccount(id: string, values: AccountFormValues): Promise<void> {
  const { error } = await supabase.from('accounts').update(values).eq('id', id);
  if (error) throw error;
}

export async function archiveAccount(id: string): Promise<void> {
  const { error } = await supabase
    .from('accounts')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

/** Si el contacto nuevo es principal, los demás dejan de serlo. */
async function clearPrimary(accountId: string, exceptId?: string) {
  let query = supabase.from('contacts').update({ is_primary: false }).eq('account_id', accountId);
  if (exceptId) query = query.neq('id', exceptId);
  const { error } = await query;
  if (error) throw error;
}

export async function createContact(companyId: string, accountId: string, values: ContactFormValues) {
  if (values.is_primary) await clearPrimary(accountId);
  const { error } = await supabase
    .from('contacts')
    .insert({ company_id: companyId, account_id: accountId, ...values });
  if (error) throw error;
}

export async function updateContact(accountId: string, id: string, values: ContactFormValues) {
  if (values.is_primary) await clearPrimary(accountId, id);
  const { error } = await supabase.from('contacts').update(values).eq('id', id);
  if (error) throw error;
}

/** Opciones para elegir una cuenta en formularios (máx. 20, búsqueda por nombre). */
export function accountPickerQuery(companyId: string, q: string) {
  return queryOptions({
    queryKey: [...accountKeys.company(companyId), 'picker', q] as const,
    queryFn: async () => {
      let query = supabase.from('accounts').select('id, name').is('archived_at', null).order('name').limit(20);
      const term = sanitize(q);
      if (term) query = query.ilike('name', `%${term}%`);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}
