import { z } from 'zod';

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null));

const optionalEmail = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || z.string().email().safeParse(v).success, {
    message: 'Correo electrónico inválido',
  })
  .transform((v) => (v && v.length > 0 ? v : null));

const optionalInt = (min: number, max: number) =>
  z
    .string()
    .trim()
    .optional()
    .transform((v) => {
      if (!v) return null;
      const n = Number(v);
      return Number.isInteger(n) && n >= min && n <= max ? n : null;
    });

const optionalConsent = z
  .string()
  .trim()
  .toLowerCase()
  .optional()
  .transform((v) => {
    if (v === 'granted' || v === 'si' || v === 'sí' || v === 'autorizado') return 'granted' as const;
    if (v === 'denied' || v === 'no' || v === 'no_autorizado') return 'denied' as const;
    return 'unknown' as const;
  });

export const leadCsvRowSchema = z.object({
  first_name: z.string().trim().min(1, 'El nombre es obligatorio'),
  last_name: optionalText,
  business_name: optionalText,
  document_type: optionalText,
  document: optionalText,
  phone: optionalText,
  email: optionalEmail,
  city: optionalText,
  source: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : 'importación')),
  interest: optionalText,
  birth_day: optionalInt(1, 31),
  birth_month: optionalInt(1, 12),
  birth_year: optionalInt(1900, 2100),
  consent_whatsapp: optionalConsent,
  consent_email: optionalConsent,
});

export type LeadCsvRow = z.infer<typeof leadCsvRowSchema>;

export const accountCsvRowSchema = z.object({
  name: z.string().trim().min(1, 'El nombre de la cuenta es obligatorio'),
  kind: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .transform((v) => (v === 'person' || v === 'persona' ? 'person' : 'business'))
    .pipe(z.enum(['business', 'person'])),
  document_type: optionalText,
  document: optionalText,
  phone: optionalText,
  email: optionalEmail,
  city: optionalText,
  address: optionalText,
  industry: optionalText,
});

export type AccountCsvRow = z.infer<typeof accountCsvRowSchema>;

export const contactCsvRowSchema = z.object({
  account_name: z.string().trim().min(1, 'El nombre de la cuenta es obligatorio'),
  first_name: z.string().trim().min(1, 'El nombre del contacto es obligatorio'),
  last_name: optionalText,
  job_title: optionalText,
  document_type: optionalText,
  document: optionalText,
  phone: optionalText,
  email: optionalEmail,
});

export type ContactCsvRow = z.infer<typeof contactCsvRowSchema>;

export type ImportEntity = 'leads' | 'accounts' | 'contacts';

/** Mapea alias en español o inglés de encabezados CSV a las claves internas. */
export function mapCsvRowAliases(
  entity: ImportEntity,
  raw: Record<string, string>,
): Record<string, string> {
  const pick = (...keys: string[]) => {
    for (const k of keys) {
      if (raw[k] !== undefined && raw[k] !== '') return raw[k];
    }
    return '';
  };

  if (entity === 'leads') {
    return {
      first_name: pick('first_name', 'nombre', 'nombres'),
      last_name: pick('last_name', 'apellido', 'apellidos'),
      business_name: pick('business_name', 'empresa', 'negocio', 'razon_social'),
      document_type: pick('document_type', 'tipo_documento'),
      document: pick('document', 'documento', 'nit', 'cedula'),
      phone: pick('phone', 'telefono', 'celular', 'whatsapp'),
      email: pick('email', 'correo', 'correo_electronico'),
      city: pick('city', 'ciudad'),
      source: pick('source', 'origen', 'fuente'),
      interest: pick('interest', 'interes', 'producto'),
      birth_day: pick('birth_day', 'dia_nacimiento', 'cumpleanos_dia'),
      birth_month: pick('birth_month', 'mes_nacimiento', 'cumpleanos_mes'),
      birth_year: pick('birth_year', 'ano_nacimiento', 'cumpleanos_ano'),
      consent_whatsapp: pick('consent_whatsapp', 'consentimiento_whatsapp'),
      consent_email: pick('consent_email', 'consentimiento_correo'),
    };
  }

  if (entity === 'accounts') {
    return {
      name: pick('name', 'nombre', 'razon_social', 'empresa'),
      kind: pick('kind', 'tipo'),
      document_type: pick('document_type', 'tipo_documento'),
      document: pick('document', 'documento', 'nit'),
      phone: pick('phone', 'telefono', 'celular'),
      email: pick('email', 'correo', 'correo_electronico'),
      city: pick('city', 'ciudad'),
      address: pick('address', 'direccion'),
      industry: pick('industry', 'sector', 'industria'),
    };
  }

  return {
    account_name: pick('account_name', 'cuenta', 'empresa'),
    first_name: pick('first_name', 'nombre', 'nombres'),
    last_name: pick('last_name', 'apellido', 'apellidos'),
    job_title: pick('job_title', 'cargo'),
    document_type: pick('document_type', 'tipo_documento'),
    document: pick('document', 'documento', 'cedula'),
    phone: pick('phone', 'telefono', 'celular'),
    email: pick('email', 'correo', 'correo_electronico'),
  };
}
