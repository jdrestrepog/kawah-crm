import { queryOptions } from '@tanstack/react-query';
import type { Enums, Tables } from '@/lib/db';
import { supabase } from '@/lib/supabase';

export type AutomationKind = Enums<'automation_kind'>;
export type Automation = Pick<Tables<'automations'>, 'kind' | 'enabled' | 'template_id'>;

export const automationKeys = {
  all: (companyId: string) => ['automations', companyId] as const,
};

export function automationsQuery(companyId: string) {
  return queryOptions({
    queryKey: automationKeys.all(companyId),
    queryFn: async (): Promise<Automation[]> => {
      const { data, error } = await supabase
        .from('automations')
        .select('kind, enabled, template_id')
        .order('kind');
      if (error) throw error;
      return data;
    },
  });
}

export async function saveAutomation(
  companyId: string,
  kind: AutomationKind,
  values: { enabled: boolean; template_id: string | null },
): Promise<void> {
  const { error } = await supabase
    .from('automations')
    .upsert({ company_id: companyId, kind, ...values }, { onConflict: 'company_id,kind' });
  if (error) throw new Error(error.message);
}
