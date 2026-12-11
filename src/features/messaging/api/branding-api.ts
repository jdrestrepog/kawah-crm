import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';

export const companyBrandingSchema = z.object({
  company_id: z.string(),
  trade_name: z.string().nullable(),
  legal_name: z.string().nullable(),
  tax_id: z.string().nullable(),
  phone: z.string().nullable(),
  whatsapp: z.string().nullable(),
  contact_email: z.string().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  website: z.string().nullable(),
  business_hours: z.string().nullable(),
  signature: z.string().nullable(),
  privacy_policy_url: z.string().nullable().optional(),
});

export type CompanyBranding = z.infer<typeof companyBrandingSchema>;

export const brandingKeys = {
  company: (companyId: string) => ['company_branding', companyId] as const,
};

/**
 * RF-56 (spec v0.4): marca mínima para enviar publicidad por WhatsApp:
 * nombre comercial, WhatsApp o teléfono de la empresa, y URL de la política de datos.
 */
export function getMissingMarketingBrandingFields(
  branding: CompanyBranding | null | undefined,
): string[] {
  const missing: string[] = [];
  if (!branding?.trade_name?.trim()) missing.push('nombre comercial');
  if (!branding?.whatsapp?.trim() && !branding?.phone?.trim()) {
    missing.push('WhatsApp o teléfono de la empresa');
  }
  if (!branding?.privacy_policy_url?.trim()) missing.push('política de tratamiento de datos');
  return missing;
}

export function companyBrandingQuery(companyId: string) {
  return queryOptions({
    queryKey: brandingKeys.company(companyId),
    queryFn: async (): Promise<CompanyBranding | null> => {
      const fromFn = supabase.from as unknown as (table: string) => {
        select: (cols: string) => {
          eq: (col: string, val: string) => {
            maybeSingle: () => Promise<{ data: unknown; error: { message: string } | null }>;
          };
        };
      };
      const { data, error } = await fromFn('company_branding')
        .select(
          'company_id, trade_name, legal_name, tax_id, phone, whatsapp, contact_email, address, city, website, business_hours, signature, privacy_policy_url',
        )
        .eq('company_id', companyId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return companyBrandingSchema.parse(data);
    },
  });
}

export async function upsertCompanyBranding(
  companyId: string,
  values: Omit<CompanyBranding, 'company_id'>,
): Promise<void> {
  const fromFn = supabase.from as unknown as (table: string) => {
    upsert: (
      row: Record<string, unknown>,
      opts: { onConflict: string },
    ) => Promise<{ error: { message: string } | null }>;
  };
  const { error } = await fromFn('company_branding').upsert(
    { company_id: companyId, ...values },
    { onConflict: 'company_id' },
  );
  if (error) throw new Error(error.message);
}
