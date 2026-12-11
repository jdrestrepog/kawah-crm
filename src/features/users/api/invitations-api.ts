import { queryOptions } from '@tanstack/react-query';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Tables, UserRole } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import type { InviteValues } from '../schemas/invitation-schemas';

export const invitationKeys = {
  all: ['invitations'] as const,
  pending: (companyId: string) => [...invitationKeys.all, companyId, 'pending'] as const,
  preview: (token: string) => [...invitationKeys.all, 'preview', token] as const,
};

export type PendingInvitation = Pick<
  Tables<'company_invitations'>,
  | 'id'
  | 'email'
  | 'full_name'
  | 'role'
  | 'expires_at'
  | 'last_sent_at'
  | 'revoked_at'
  | 'created_at'
>;

export function pendingInvitationsQuery(companyId: string) {
  return queryOptions({
    queryKey: invitationKeys.pending(companyId),
    queryFn: async (): Promise<PendingInvitation[]> => {
      const { data, error } = await supabase
        .from('company_invitations')
        .select('id, email, full_name, role, expires_at, last_sent_at, revoked_at, created_at')
        .eq('company_id', companyId)
        .is('accepted_at', null)
        .is('revoked_at', null)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

const tokenResultSchema = z.object({ invitation_id: z.string(), token: z.string() });

export async function createInvitation(values: InviteValues): Promise<string> {
  const { data, error } = await supabase.rpc('create_company_invitation', {
    p_email: values.email,
    p_full_name: values.full_name,
    p_role: values.role,
    p_can_export: values.can_export,
  });
  if (error) throw new Error(error.message);
  return tokenResultSchema.parse(data).token;
}

export async function renewInvitation(id: string): Promise<string> {
  const { data, error } = await supabase.rpc('renew_company_invitation', { p_invitation_id: id });
  if (error) throw new Error(error.message);
  return tokenResultSchema.parse(data).token;
}

export async function revokeInvitation(id: string): Promise<void> {
  const { error } = await supabase.rpc('revoke_company_invitation', { p_invitation_id: id });
  if (error) throw new Error(error.message);
}

export type InvitationStatus = 'valid' | 'used' | 'revoked' | 'expired' | 'company_suspended';

export interface InvitationPreview {
  company_name: string;
  full_name: string;
  email: string;
  role: UserRole;
  status: InvitationStatus;
}

export function invitationPreviewQuery(token: string) {
  return queryOptions({
    queryKey: invitationKeys.preview(token),
    queryFn: async (): Promise<InvitationPreview | null> => {
      const { data, error } = await supabase.rpc('invitation_preview', { p_token: token });
      if (error) throw error;
      const row = data[0];
      return row ? { ...row, status: row.status as InvitationStatus } : null;
    },
    retry: false,
  });
}

/** Quien ya tiene usuario (inició sesión) acepta con su cuenta. */
export async function acceptInvitationAsUser(token: string): Promise<void> {
  const { error } = await supabase.rpc('accept_company_invitation', { p_token: token });
  if (error) throw new Error(error.message);
}

export class InvitationAcceptError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

/** Crea la cuenta con la contraseña elegida (Edge Function invitation-accept). */
export async function acceptInvitationWithPassword(
  token: string,
  password: string,
): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ ok: boolean; email: string }>(
    'invitation-accept',
    { body: { token, password } },
  );
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const body: unknown = await error.context.json().catch(() => null);
      const parsed = z.object({ code: z.string(), message: z.string() }).safeParse(body);
      if (parsed.success) throw new InvitationAcceptError(parsed.data.message, parsed.data.code);
    }
    throw new InvitationAcceptError(
      'No pudimos completar la invitación. Intenta de nuevo.',
      'server',
    );
  }
  if (!data?.email) throw new InvitationAcceptError('Respuesta inesperada del servidor.', 'server');
  return data.email;
}
