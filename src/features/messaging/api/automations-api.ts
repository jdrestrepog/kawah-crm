import { queryOptions } from '@tanstack/react-query';
import type { Enums, Tables } from '@/lib/db';
import { supabase } from '@/lib/supabase';

export type AutomationKind = Enums<'automation_kind'>;
export type Automation = Pick<Tables<'automations'>, 'kind' | 'enabled' | 'template_id' | 'params'>;

export const automationKeys = {
  all: (companyId: string) => ['automations', companyId] as const,
};

export function automationsQuery(companyId: string) {
  return queryOptions({
    queryKey: automationKeys.all(companyId),
    queryFn: async (): Promise<Automation[]> => {
      const { data, error } = await supabase
        .from('automations')
        .select('kind, enabled, template_id, params')
        .order('kind');
      if (error) throw error;
      return data;
    },
  });
}

export async function saveAutomation(
  companyId: string,
  kind: AutomationKind,
  values: {
    enabled: boolean;
    template_id: string | null;
    params: Record<string, string | number | null>;
  },
): Promise<void> {
  const { error } = await supabase
    .from('automations')
    .upsert({ company_id: companyId, kind, ...values }, { onConflict: 'company_id,kind' });
  if (error) throw new Error(error.message);
}

/** Etapas abiertas del pipeline por defecto, para elegir la etapa de propuesta. */
export function openStagesQuery(companyId: string) {
  return queryOptions({
    queryKey: ['automations', companyId, 'open_stages'] as const,
    queryFn: async (): Promise<{ id: string; name: string }[]> => {
      const { data, error } = await supabase
        .from('pipeline_stages')
        .select('id, name, pipelines!inner(is_default)')
        .eq('kind', 'open')
        .eq('is_active', true)
        .eq('pipelines.is_default', true)
        .order('position');
      if (error) throw error;
      return data.map(({ id, name }) => ({ id, name }));
    },
  });
}

/** Lee un parámetro numérico de la configuración con su valor por defecto. */
export function numberParam(params: unknown, key: string, fallback: number): number {
  if (params && typeof params === 'object' && key in params) {
    const value = (params as Record<string, unknown>)[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return fallback;
}

export function stringParam(params: unknown, key: string): string | null {
  if (params && typeof params === 'object' && key in params) {
    const value = (params as Record<string, unknown>)[key];
    if (typeof value === 'string') return value;
  }
  return null;
}
