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
