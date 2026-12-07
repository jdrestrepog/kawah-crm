import { queryOptions } from '@tanstack/react-query';
import type { Tables } from '@/lib/db';
import { bogotaLocalToIso } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import type { ActivityFormValues } from '../schemas/activity-schema';

/** Registro al que se liga la actividad. La cuenta se completa sola desde la oportunidad o el contacto. */
export type ActivityParent =
  | { kind: 'lead'; id: string }
  | { kind: 'account'; id: string }
  | { kind: 'opportunity'; id: string }
  | { kind: 'case'; id: string };

const PARENT_COLUMN = {
  lead: 'lead_id',
  account: 'account_id',
  opportunity: 'opportunity_id',
  case: 'case_id',
} as const;

export const activityKeys = {
  all: ['activities'] as const,
  company: (companyId: string) => [...activityKeys.all, companyId] as const,
  byParent: (companyId: string, parent: ActivityParent) =>
    [...activityKeys.company(companyId), parent.kind, parent.id] as const,
};

export type ActivityRow = Pick<Tables<'activities'>, 'id' | 'type' | 'body' | 'occurred_at' | 'owner_id'>;

export function activitiesQuery(companyId: string, parent: ActivityParent) {
  return queryOptions({
    queryKey: activityKeys.byParent(companyId, parent),
    queryFn: async (): Promise<ActivityRow[]> => {
      const { data, error } = await supabase
        .from('activities')
        .select('id, type, body, occurred_at, owner_id')
        .eq(PARENT_COLUMN[parent.kind], parent.id)
        .order('occurred_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });
}

export async function createActivity(
  companyId: string,
  parent: ActivityParent,
  values: ActivityFormValues,
): Promise<void> {
  const { error } = await supabase.from('activities').insert({
    company_id: companyId,
    type: values.type,
    body: values.body,
    occurred_at: bogotaLocalToIso(values.occurred_at),
    lead_id: parent.kind === 'lead' ? parent.id : null,
    account_id: parent.kind === 'account' ? parent.id : null,
    opportunity_id: parent.kind === 'opportunity' ? parent.id : null,
    case_id: parent.kind === 'case' ? parent.id : null,
  });
  if (error) throw error;
}
