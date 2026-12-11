import { queryOptions } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { CreateCompanyValues } from '../schemas/company-schema';

export const platformKeys = {
  all: ['platform'] as const,
  companies: () => [...platformKeys.all, 'companies'] as const,
};

export function companiesDirectoryQuery() {
  return queryOptions({
    queryKey: platformKeys.companies(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('companies')
        .select('id, name, nit, status, is_internal, created_at')
        .order('is_internal', { ascending: false })
        .order('name');
      if (error) throw error;
      return data;
    },
  });
}

export async function createCompany(values: CreateCompanyValues) {
  const { data, error } = await supabase.rpc('platform_create_company', {
    p_name: values.name,
    p_nit: values.nit ?? '',
    p_admin_email: values.admin_email,
    p_admin_full_name: values.admin_full_name,
  });
  if (error) throw error;
  return data as {
    company_id: string;
    invitation_id: string;
    admin_linked: boolean;
    /** Enlace de invitación del administrador (migración 22); null si ya quedó vinculado. */
    token?: string | null;
  };
}

export async function setCompanyStatus(companyId: string, status: 'active' | 'suspended') {
  const { error } = await supabase.rpc('platform_set_company_status', {
    p_company_id: companyId,
    p_status: status,
  });
  if (error) throw error;
}
