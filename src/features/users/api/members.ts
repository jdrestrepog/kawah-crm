import { queryOptions } from '@tanstack/react-query';
import type { UserRole } from '@/lib/db';
import { supabase } from '@/lib/supabase';

export const memberKeys = {
  all: ['members'] as const,
  list: (companyId: string) => [...memberKeys.all, companyId] as const,
};

export interface Member {
  id: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
}

export function membersQuery(companyId: string) {
  return queryOptions({
    queryKey: memberKeys.list(companyId),
    queryFn: async (): Promise<Member[]> => {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('id, full_name, role, is_active')
        .order('full_name');
      if (error) throw error;
      return data;
    },
    staleTime: 5 * 60_000,
  });
}
