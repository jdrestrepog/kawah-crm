import { queryOptions } from '@tanstack/react-query';
import type { Tables } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import type { LeadFormConfigValues, PublicLeadFormValues } from '../schemas/lead-form-schemas';

export const leadFormKeys = {
  all: ['lead_forms'] as const,
  company: (companyId: string) => [...leadFormKeys.all, companyId] as const,
  stats: (companyId: string) => [...leadFormKeys.all, companyId, 'stats'] as const,
  public: (slug: string) => [...leadFormKeys.all, 'public', slug] as const,
};

export type LeadForm = Pick<
  Tables<'lead_forms'>,
  | 'id'
  | 'slug'
  | 'name'
  | 'title'
  | 'intro'
  | 'thanks_message'
  | 'interest'
  | 'assigned_to'
  | 'active'
  | 'created_at'
>;

export function leadFormsQuery(companyId: string) {
  return queryOptions({
    queryKey: leadFormKeys.company(companyId),
    queryFn: async (): Promise<LeadForm[]> => {
      const { data, error } = await supabase
        .from('lead_forms')
        .select(
          'id, slug, name, title, intro, thanks_message, interest, assigned_to, active, created_at',
        )
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function leadFormStatsQuery(companyId: string) {
  return queryOptions({
    queryKey: leadFormKeys.stats(companyId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('lead_form_stats');
      if (error) throw error;
      return data;
    },
  });
}

export async function createLeadForm(
  companyId: string,
  values: LeadFormConfigValues,
): Promise<void> {
  const { error } = await supabase.from('lead_forms').insert({ company_id: companyId, ...values });
  if (error) throw new Error(error.message);
}

export async function setLeadFormActive(id: string, active: boolean): Promise<void> {
  const { error } = await supabase.from('lead_forms').update({ active }).eq('id', id);
  if (error) throw new Error(error.message);
}

export interface PublicLeadForm {
  title: string;
  intro: string | null;
  trade_name: string;
  privacy_policy_url: string | null;
  thanks_message: string | null;
}

/** Datos públicos del formulario; null si no existe o está inactivo. */
export function publicLeadFormQuery(slug: string) {
  return queryOptions({
    queryKey: leadFormKeys.public(slug),
    queryFn: async (): Promise<PublicLeadForm | null> => {
      const { data, error } = await supabase.rpc('public_lead_form', { p_slug: slug });
      if (error) throw error;
      return data[0] ?? null;
    },
    retry: false,
  });
}

export async function submitPublicLeadForm(slug: string, v: PublicLeadFormValues): Promise<void> {
  const { error } = await supabase.rpc('submit_lead_form', {
    p_slug: slug,
    p_first_name: v.first_name,
    p_last_name: v.last_name,
    p_phone: v.phone,
    p_email: v.email,
    p_city: v.city,
    p_message: v.message,
    p_accept_data_policy: v.accept_data_policy,
    p_accept_marketing_whatsapp: v.accept_marketing_whatsapp,
    p_website: v.website,
  });
  if (error) throw new Error(error.message);
}
