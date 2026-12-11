import { queryOptions } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export const tagKeys = {
  company: (companyId: string) => ['company_tags', companyId] as const,
};

/** Etiquetas en uso en la empresa, de la más usada a la menos usada. */
export function companyTagsQuery(companyId: string) {
  return queryOptions({
    queryKey: tagKeys.company(companyId),
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase.rpc('company_tags');
      if (error) throw error;
      return data.map((r) => r.tag);
    },
    staleTime: 60_000,
  });
}
