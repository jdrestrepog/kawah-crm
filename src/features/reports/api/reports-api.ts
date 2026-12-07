import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';

export const reportFiltersSchema = z.object({
  desde: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
  hasta: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
  responsable: z.string().uuid().optional().catch(undefined),
});
export type ReportFilters = z.infer<typeof reportFiltersSchema>;

export interface ReportParams {
  from: string;
  to: string;
  owner?: string;
}

export const reportKeys = {
  all: ['reports'] as const,
  of: (companyId: string, name: string, params: ReportParams | { owner?: string }) =>
    [...reportKeys.all, companyId, name, params] as const,
};

/** Las cifras llegan como number o string según el tipo SQL; se normalizan a number. */
function numeric<T extends Record<string, unknown>>(rows: T[], keys: (keyof T)[]): T[] {
  return rows.map((r) => {
    const copy = { ...r };
    for (const k of keys) if (copy[k] !== null) copy[k] = Number(copy[k]) as T[keyof T];
    return copy;
  });
}

export function funnelReport(companyId: string, owner?: string) {
  return queryOptions({
    queryKey: reportKeys.of(companyId, 'funnel', { owner }),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('report_funnel', owner ? { p_owner: owner } : {});
      if (error) throw error;
      return numeric(data, ['opportunities', 'amount', 'probability']);
    },
  });
}

export function wonLostReport(companyId: string, p: ReportParams) {
  return queryOptions({
    queryKey: reportKeys.of(companyId, 'won-lost', p),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('report_won_lost', {
        p_from: p.from,
        p_to: p.to,
        ...(p.owner ? { p_owner: p.owner } : {}),
      });
      if (error) throw error;
      return numeric(data, ['opportunities', 'amount']);
    },
  });
}

export function weeklyReport(companyId: string, p: ReportParams) {
  return queryOptions({
    queryKey: reportKeys.of(companyId, 'weekly', p),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('report_weekly_by_seller', {
        p_from: p.from,
        p_to: p.to,
        ...(p.owner ? { p_owner: p.owner } : {}),
      });
      if (error) throw error;
      return numeric(data, ['new_leads', 'demos']);
    },
  });
}

export function firstContactReport(companyId: string, p: ReportParams) {
  return queryOptions({
    queryKey: reportKeys.of(companyId, 'first-contact', p),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('report_first_contact', {
        p_from: p.from,
        p_to: p.to,
        ...(p.owner ? { p_owner: p.owner } : {}),
      });
      if (error) throw error;
      return numeric(data, [
        'inbound_leads',
        'contacted',
        'within_one_hour',
        'avg_business_minutes',
      ]);
    },
  });
}

export function casesReport(companyId: string, p: ReportParams) {
  return queryOptions({
    queryKey: reportKeys.of(companyId, 'cases', { from: p.from, to: p.to }),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('report_cases', { p_from: p.from, p_to: p.to });
      if (error) throw error;
      return numeric(data, [
        'open_now',
        'open_urgent_high',
        'created_in_period',
        'resolved_in_period',
        'avg_resolution_hours',
        'avg_first_response_hours',
      ]);
    },
  });
}
