import { queryOptions } from '@tanstack/react-query';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';

export type PasswordResetStatus = 'valid' | 'used' | 'expired' | 'inactive';

export interface PasswordResetPreview {
  full_name: string;
  email: string;
  company_name: string;
  status: PasswordResetStatus;
}

/** El administrador genera el enlace para alguien de su equipo. */
export async function createPasswordResetLink(userId: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_password_reset_link', { p_user_id: userId });
  if (error) throw new Error(error.message);
  return z.object({ token: z.string() }).parse(data).token;
}

export function passwordResetPreviewQuery(token: string) {
  return queryOptions({
    queryKey: ['password_reset', token] as const,
    queryFn: async (): Promise<PasswordResetPreview | null> => {
      const { data, error } = await supabase.rpc('password_reset_preview', { p_token: token });
      if (error) throw error;
      const row = data[0];
      return row ? { ...row, status: row.status as PasswordResetStatus } : null;
    },
    retry: false,
  });
}

/** Cambia la contraseña con el enlace (Edge Function password-reset). Devuelve el correo. */
export async function resetPasswordWithLink(token: string, password: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ ok: boolean; email: string }>(
    'password-reset',
    { body: { token, password } },
  );
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const body: unknown = await error.context.json().catch(() => null);
      const parsed = z.object({ message: z.string() }).safeParse(body);
      if (parsed.success) throw new Error(parsed.data.message);
    }
    throw new Error('No pudimos cambiar la contraseña. Intenta de nuevo.');
  }
  if (!data?.email) throw new Error('Respuesta inesperada del servidor.');
  return data.email;
}

/** Con la sesión abierta, cada persona cambia su propia contraseña. */
export async function changeOwnPassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error(error.message);
}
