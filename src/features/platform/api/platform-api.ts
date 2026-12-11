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

export interface PendingAdminInvitation {
  id: string;
  company_id: string;
  email: string;
  full_name: string;
  expires_at: string;
}

/** Administradores iniciales que todavía no han entrado (el superadmin lee todas). */
export function pendingAdminInvitationsQuery() {
  return queryOptions({
    queryKey: [...platformKeys.all, 'pending-admins'] as const,
    queryFn: async (): Promise<PendingAdminInvitation[]> => {
      const { data, error } = await supabase
        .from('company_invitations')
        .select('id, company_id, email, full_name, expires_at')
        .eq('role', 'admin')
        .is('accepted_at', null)
        .is('revoked_at', null);
      if (error) throw error;
      return data;
    },
  });
}

/** Enlace nuevo para el administrador inicial (el anterior deja de servir). */
export async function renewAdminInvitation(id: string): Promise<string> {
  const { data, error } = await supabase.rpc('renew_company_invitation', { p_invitation_id: id });
  if (error) throw new Error(error.message);
  const token = (data as { token?: unknown } | null)?.token;
  if (typeof token !== 'string') throw new Error('Respuesta inesperada del servidor.');
  return token;
}
