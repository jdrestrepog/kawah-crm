import { queryOptions } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface StartProgress {
  brand: boolean;
  team: boolean;
  templates: boolean;
  clients: boolean;
  form: boolean;
  whatsapp: boolean;
}

/** Una plantilla cuenta como revisada si se editó más de 1 minuto después de crearse. */
export function anyTemplateEdited(rows: { created_at: string; updated_at: string }[]): boolean {
  return rows.some(
    (r) => new Date(r.updated_at).getTime() - new Date(r.created_at).getTime() > 60_000,
  );
}

function countOf(result: { count: number | null; error: unknown }): number {
  if (result.error) throw result.error;
  return result.count ?? 0;
}

/** Avance real de "Empieza en 30 minutos" con los datos de la empresa (H-07). */
export function startProgressQuery(companyId: string) {
  return queryOptions({
    queryKey: ['help', companyId, 'start-progress'] as const,
    queryFn: async (): Promise<StartProgress> => {
      const head = { count: 'exact' as const, head: true };
      const [branding, templates, users, leads, accounts, forms, whatsapp] = await Promise.all([
        supabase
          .from('company_branding')
          .select('trade_name, whatsapp, phone, privacy_policy_url')
          .eq('company_id', companyId)
          .maybeSingle(),
        supabase.from('message_templates').select('created_at, updated_at'),
        supabase.from('user_profiles').select('id', head).eq('is_active', true),
        supabase.from('leads').select('id', head).is('archived_at', null),
        supabase.from('accounts').select('id', head).is('archived_at', null),
        supabase.from('lead_forms').select('id', head).eq('active', true),
        supabase.from('activities').select('id', head).eq('type', 'whatsapp'),
      ]);
      if (branding.error) throw branding.error;
      if (templates.error) throw templates.error;
      const b = branding.data;
      return {
        brand: Boolean(
          b?.trade_name?.trim() &&
          (b.whatsapp?.trim() || b.phone?.trim()) &&
          b.privacy_policy_url?.trim(),
        ),
        team: countOf(users) > 1,
        templates: anyTemplateEdited(templates.data),
        clients: countOf(leads) + countOf(accounts) >= 10,
        form: countOf(forms) > 0,
        whatsapp: countOf(whatsapp) > 0,
      };
    },
  });
}
