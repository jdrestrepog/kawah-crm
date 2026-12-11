import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import type { SourceSystem } from '@/lib/db';
import { supabase } from '@/lib/supabase';

export const posConnectionSchema = z.object({
  id: z.string(),
  source_system: z.enum(['kawahpos', 'kawahtech']),
  label: z.string(),
  status: z.enum(['pending', 'connected', 'revoked']),
  last_synced_at: z.string().nullable(),
  created_at: z.string(),
});

export type PosConnection = z.infer<typeof posConnectionSchema>;

export const posPurchaseSchema = z.object({
  id: z.string(),
  source_system: z.enum(['kawahpos', 'kawahtech']),
  sale_number: z.string(),
  purchased_at: z.string(),
  total_cop: z.number(),
  status: z.string(),
  is_voided: z.boolean(),
  branch_name: z.string().nullable(),
});

export type PosPurchase = z.infer<typeof posPurchaseSchema>;

export const posCustomerLinkSchema = z.object({
  id: z.string(),
  source_system: z.enum(['kawahpos', 'kawahtech']),
  external_customer_id: z.string(),
  external_name: z.string(),
  external_document: z.string().nullable(),
  external_phone: z.string().nullable(),
  external_email: z.string().nullable(),
  link_status: z.enum(['suggested', 'linked', 'ignored']),
});

export type PosCustomerLink = z.infer<typeof posCustomerLinkSchema>;

export const posKeys = {
  connections: (companyId: string) => ['pos_connections', companyId] as const,
  purchases: (companyId: string, accountId: string, page: number) =>
    ['pos_purchases', companyId, accountId, page] as const,
  suggestions: (companyId: string, accountId: string) =>
    ['pos_suggestions', companyId, accountId] as const,
};

async function invokePosRpc(fnName: string, args: Record<string, unknown>): Promise<unknown> {
  const invoker = supabase.rpc.bind(supabase) as unknown as (
    fn: string,
    params: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message: string } | null }>;
  const { data, error } = await invoker(fnName, args);
  if (error) throw new Error(error.message);
  return data;
}

export function posConnectionsQuery(companyId: string) {
  return queryOptions({
    queryKey: posKeys.connections(companyId),
    queryFn: async (): Promise<PosConnection[]> => {
      const fromFn = supabase.from.bind(supabase) as unknown as (table: string) => {
        select: (cols: string) => {
          order: (col: string, opts: { ascending: boolean }) => Promise<{
            data: unknown;
            error: { message: string } | null;
          }>;
        };
      };
      const { data, error } = await fromFn('pos_connections')
        .select('id, source_system, label, status, last_synced_at, created_at')
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return z.array(posConnectionSchema).parse(data ?? []);
    },
  });
}

export async function createPosConnection(
  sourceSystem: SourceSystem,
  label: string,
): Promise<{ connection_id: string; signing_secret: string }> {
  const raw = await invokePosRpc('create_pos_connection', {
    p_source_system: sourceSystem,
    p_label: label.trim(),
  });
  const parsed = z
    .array(z.object({ connection_id: z.string(), signing_secret: z.string() }))
    .min(1)
    .parse(raw);
  return parsed[0];
}

export async function revokePosConnection(connectionId: string): Promise<void> {
  await invokePosRpc('revoke_pos_connection', { p_connection_id: connectionId });
}

export const PURCHASES_PAGE_SIZE = 20;

export function accountPurchasesQuery(companyId: string, accountId: string, page: number) {
  return queryOptions({
    queryKey: posKeys.purchases(companyId, accountId, page),
    queryFn: async (): Promise<PosPurchase[]> => {
      const from = page * PURCHASES_PAGE_SIZE;
      const to = from + PURCHASES_PAGE_SIZE - 1;
      const fromFn = supabase.from.bind(supabase) as unknown as (table: string) => {
        select: (cols: string) => {
          eq: (col: string, val: string) => {
            order: (col: string, opts: { ascending: boolean }) => {
              range: (a: number, b: number) => Promise<{
                data: unknown;
                error: { message: string } | null;
              }>;
            };
          };
        };
      };

      const { data, error } = await fromFn('pos_purchases')
        .select('id, source_system, sale_number, purchased_at, total_cop, status, is_voided, branch_name')
        .eq('account_id', accountId)
        .order('purchased_at', { ascending: false })
        .range(from, to);

      if (error) throw new Error(error.message);
      return z.array(posPurchaseSchema).parse(data ?? []);
    },
  });
}

export function suggestedPosLinksQuery(companyId: string, accountId: string) {
  return queryOptions({
    queryKey: posKeys.suggestions(companyId, accountId),
    queryFn: async (): Promise<PosCustomerLink[]> => {
      const fromFn = supabase.from.bind(supabase) as unknown as (table: string) => {
        select: (cols: string) => {
          eq: (col: string, val: string) => {
            limit: (n: number) => Promise<{
              data: unknown;
              error: { message: string } | null;
            }>;
          };
        };
      };
      const { data, error } = await fromFn('pos_customer_links')
        .select(
          'id, source_system, external_customer_id, external_name, external_document, external_phone, external_email, link_status',
        )
        .eq('link_status', 'suggested')
        .limit(10);

      if (error) throw new Error(error.message);
      return z.array(posCustomerLinkSchema).parse(data ?? []);
    },
  });
}

export async function decidePosLink(
  linkId: string,
  accountId: string,
  decision: 'linked' | 'ignored',
): Promise<void> {
  const fromFn = supabase.from.bind(supabase) as unknown as (table: string) => {
    update: (patch: Record<string, unknown>) => {
      eq: (col: string, val: string) => Promise<{ error: { message: string } | null }>;
    };
  };
  const patch =
    decision === 'linked'
      ? { link_status: 'linked', account_id: accountId, linked_at: new Date().toISOString() }
      : { link_status: 'ignored' };
  const { error } = await fromFn('pos_customer_links').update(patch).eq('id', linkId);
  if (error) throw new Error(error.message);
}
