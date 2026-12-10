import { queryOptions } from '@tanstack/react-query';
import type { UserRole } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { sanitizeSearchTerm } from '../search-utils';

export interface SearchHit {
  id: string;
  label: string;
  subtitle: string | null;
  to: string;
}

export interface GlobalSearchResults {
  leads: SearchHit[];
  accounts: SearchHit[];
  contacts: SearchHit[];
  opportunities: SearchHit[];
  cases: SearchHit[];
}

export const searchKeys = {
  global: (companyId: string, term: string) => ['global_search', companyId, term] as const,
};

export function globalSearchQuery(companyId: string, rawTerm: string, role: UserRole) {
  const term = sanitizeSearchTerm(rawTerm);
  const pattern = `%${term}%`;

  return queryOptions({
    queryKey: searchKeys.global(companyId, term),
    enabled: Boolean(companyId) && term.length >= 2,
    staleTime: 15_000,
    queryFn: async (): Promise<GlobalSearchResults> => {
      const canSeeSales = role !== 'support';

      const [leadsRes, accountsRes, contactsRes, oppsRes, casesRes] = await Promise.all([
        canSeeSales
          ? supabase
              .from('leads')
              .select('id, first_name, last_name, business_name, email, phone')
              .is('archived_at', null)
              .or(
                `first_name.ilike.${pattern},last_name.ilike.${pattern},business_name.ilike.${pattern},email.ilike.${pattern},phone.ilike.${pattern}`,
              )
              .limit(5)
          : Promise.resolve({ data: [], error: null }),
        supabase
          .from('accounts')
          .select('id, name, document, city')
          .is('archived_at', null)
          .or(`name.ilike.${pattern},document.ilike.${pattern},email.ilike.${pattern},phone.ilike.${pattern}`)
          .limit(5),
        supabase
          .from('contacts')
          .select('id, account_id, first_name, last_name, email, phone')
          .is('archived_at', null)
          .or(`first_name.ilike.${pattern},last_name.ilike.${pattern},email.ilike.${pattern},phone.ilike.${pattern}`)
          .limit(5),
        canSeeSales
          ? supabase
              .from('opportunities')
              .select('id, name, status')
              .is('archived_at', null)
              .ilike('name', pattern)
              .limit(5)
          : Promise.resolve({ data: [], error: null }),
        supabase
          .from('cases')
          .select('id, number, subject, status')
          .ilike('subject', pattern)
          .limit(5),
      ]);

      if (leadsRes.error) throw new Error(leadsRes.error.message);
      if (accountsRes.error) throw new Error(accountsRes.error.message);
      if (contactsRes.error) throw new Error(contactsRes.error.message);
      if (oppsRes.error) throw new Error(oppsRes.error.message);
      if (casesRes.error) throw new Error(casesRes.error.message);

      return {
        leads: (leadsRes.data ?? []).map((l) => ({
          id: l.id,
          label: [l.first_name, l.last_name].filter(Boolean).join(' '),
          subtitle: l.business_name ?? l.email ?? l.phone ?? null,
          to: `/leads?q=${encodeURIComponent(term)}`,
        })),
        accounts: (accountsRes.data ?? []).map((a) => ({
          id: a.id,
          label: a.name,
          subtitle: a.document ?? a.city ?? null,
          to: `/cuentas/${a.id}`,
        })),
        contacts: (contactsRes.data ?? []).map((c) => ({
          id: c.id,
          label: [c.first_name, c.last_name].filter(Boolean).join(' '),
          subtitle: c.email ?? c.phone ?? null,
          to: `/cuentas/${c.account_id}`,
        })),
        opportunities: (oppsRes.data ?? []).map((o) => ({
          id: o.id,
          label: o.name,
          subtitle: o.status,
          to: '/oportunidades',
        })),
        cases: (casesRes.data ?? []).map((cs) => ({
          id: cs.id,
          label: `#${cs.number} · ${cs.subject}`,
          subtitle: cs.status,
          to: `/casos/${cs.id}`,
        })),
      };
    },
  });
}
