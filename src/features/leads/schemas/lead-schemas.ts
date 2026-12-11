import { z } from 'zod';
import { tagsSchema } from '@/features/tags';

const optionalText = z
  .string()
  .trim()
  .max(200, 'Máximo 200 caracteres')
  .transform((v) => (v === '' ? null : v))
  .nullable();

export const leadFormSchema = z
  .object({
    first_name: z.string().trim().min(1, 'Escribe el nombre').max(120, 'Máximo 120 caracteres'),
    last_name: optionalText,
    business_name: optionalText,
    phone: optionalText,
    email: z
      .string()
      .trim()
      .transform((v) => (v === '' ? null : v.toLowerCase()))
      .nullable()
      .refine((v) => v === null || z.string().email().safeParse(v).success, 'Correo no válido'),
    document: optionalText,
    city: optionalText,
    source: z.string().min(1, 'Elige el origen'),
    is_inbound: z.boolean(),
    interest: optionalText,
    owner_id: z.string().uuid('Elige un responsable'),
    tags: tagsSchema.default([]),
    notes: z
      .string()
      .trim()
      .max(2000, 'Máximo 2000 caracteres')
      .transform((v) => (v === '' ? null : v))
      .nullable(),
  })
  .refine((v) => v.phone !== null || v.email !== null, {
    message: 'Agrega al menos un teléfono o un correo',
    path: ['phone'],
  });

export type LeadFormInput = z.input<typeof leadFormSchema>;
export type LeadFormValues = z.output<typeof leadFormSchema>;

export const discardLeadSchema = z.object({
  discard_reason_id: z.string().uuid('Elige un motivo'),
  discard_notes: z
    .string()
    .trim()
    .max(500, 'Máximo 500 caracteres')
    .transform((v) => (v === '' ? null : v))
    .nullable(),
});
export type DiscardLeadInput = z.input<typeof discardLeadSchema>;
export type DiscardLeadValues = z.output<typeof discardLeadSchema>;

export const convertLeadSchema = z
  .object({
    create_opportunity: z.boolean(),
    opportunity_name: z.string().trim().max(160, 'Máximo 160 caracteres'),
    amount: z
      .string()
      .trim()
      .transform((v) => v.replace(/[^\d]/g, ''))
      .transform((v) => (v === '' ? 0 : Number(v)))
      .pipe(z.number().int().min(0).max(999_999_999_999, 'Monto demasiado alto')),
    expected_close_date: z
      .string()
      .transform((v) => (v === '' ? null : v))
      .nullable(),
  })
  .refine((v) => !v.create_opportunity || v.opportunity_name.length > 0, {
    message: 'Escribe el nombre de la oportunidad',
    path: ['opportunity_name'],
  });
export type ConvertLeadInput = z.input<typeof convertLeadSchema>;
export type ConvertLeadValues = z.output<typeof convertLeadSchema>;

/** Filtros de la lista, leídos desde la URL (datos externos: se validan). */
export const leadFiltersSchema = z.object({
  estado: z
    .enum(['abiertos', 'new', 'attempting_contact', 'contacted', 'future_followup', 'converted', 'discarded', 'todos'])
    .catch('abiertos'),
  responsable: z.string().uuid().optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).catch(1),
});
export type LeadFilters = z.infer<typeof leadFiltersSchema>;
