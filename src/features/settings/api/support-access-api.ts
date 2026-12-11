import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';

export const supportAccessLogSchema = z.object({
  id: z.string(),
  company_id: z.string(),
  actor_user_id: z.string(),
  authorized_by_user_id: z.string().nullable(),
  reason: z.string(),
  scope: z.string(),
  access_mode: z.enum(['read_only', 'read_write']),
  is_emergency: z.boolean(),
  status: z.enum(['pending', 'approved', 'rejected', 'revoked', 'expired']),
  starts_at: z.string(),
  expires_at: z.string(),
  notified_at: z.string().nullable(),
  revoked_at: z.string().nullable(),
  created_at: z.string(),
});

export type SupportAccessLog = z.infer<typeof supportAccessLogSchema>;

export const supportAccessKeys = {
  company: (companyId: string) => ['support_access_logs', 'company', companyId] as const,
  platform: ['support_access_logs', 'platform'] as const,
};

export function companySupportAccessQuery(companyId: string) {
  return queryOptions({
    queryKey: supportAccessKeys.company(companyId),
    queryFn: async (): Promise<SupportAccessLog[]> => {
      const { data, error } = await supabase
        .from('platform_support_access_logs')
        .select(
          'id, company_id, actor_user_id, authorized_by_user_id, reason, scope, access_mode, is_emergency, status, starts_at, expires_at, notified_at, revoked_at, created_at',
        )
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message);
      return z.array(supportAccessLogSchema).parse(data ?? []);
    },
  });
}

export function platformSupportAccessQuery() {
  return queryOptions({
    queryKey: supportAccessKeys.platform,
    queryFn: async (): Promise<SupportAccessLog[]> => {
      const { data, error } = await supabase
        .from('platform_support_access_logs')
        .select(
          'id, company_id, actor_user_id, authorized_by_user_id, reason, scope, access_mode, is_emergency, status, starts_at, expires_at, notified_at, revoked_at, created_at',
        )
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message);
      return z.array(supportAccessLogSchema).parse(data ?? []);
    },
  });
}

async function callSupportRpc(fnName: string, args: Record<string, unknown>): Promise<unknown> {
  const rpcInvoker = supabase.rpc.bind(supabase) as unknown as (
    fn: string,
    params: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message: string } | null }>;

  const { data, error } = await rpcInvoker(fnName, args);
  if (error) throw new Error(error.message);
  return data;
}

export async function decideSupportAccess(
  logId: string,
  decision: 'approved' | 'rejected' | 'revoked',
): Promise<void> {
  await callSupportRpc('decide_support_access', {
    p_log_id: logId,
    p_decision: decision,
  });
}

export async function requestSupportAccess(params: {
  companyId: string;
  reason: string;
  scope: string;
  durationMinutes: number;
  accessMode: 'read_only' | 'read_write';
  isEmergency: boolean;
}): Promise<void> {
  await callSupportRpc('request_support_access', {
    p_company_id: params.companyId,
    p_reason: params.reason,
    p_scope: params.scope,
    p_duration_minutes: params.durationMinutes,
    p_access_mode: params.accessMode,
    p_is_emergency: params.isEmergency,
  });
}
