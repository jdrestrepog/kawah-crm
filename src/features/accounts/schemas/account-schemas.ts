import { z } from 'zod';
import { tagsSchema } from '@/features/tags';

const optionalText = (max = 200) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((v) => (v === '' ? null : v))
    .nullable();

const optionalEmail = z
  .string()
  .trim()
  .transform((v) => (v === '' ? null : v.toLowerCase()))
  .nullable()
  .refine((v) => v === null || z.string().email().safeParse(v).success, 'Correo no válido');

export const accountFormSchema = z.object({
  name: z.string().trim().min(1, 'Escribe el nombre').max(160, 'Máximo 160 caracteres'),
  kind: z.enum(['business', 'person']),
  status: z.enum(['prospect', 'customer', 'former_customer']),
  document_type: optionalText(10),
  document: optionalText(30),
  phone: optionalText(40),
  email: optionalEmail,
  city: optionalText(80),
  address: optionalText(200),
  industry: optionalText(80),
  owner_id: z.string().uuid('Elige un responsable'),
  notes: optionalText(2000),
  tags: tagsSchema.default([]),
});
export type AccountFormInput = z.input<typeof accountFormSchema>;
export type AccountFormValues = z.output<typeof accountFormSchema>;

export const contactFormSchema = z.object({
  first_name: z.string().trim().min(1, 'Escribe el nombre').max(120, 'Máximo 120 caracteres'),
  last_name: optionalText(120),
  job_title: optionalText(80),
  phone: optionalText(40),
  email: optionalEmail,
  is_primary: z.boolean(),
  notes: optionalText(1000),
  tags: tagsSchema.default([]),
});
export type ContactFormInput = z.input<typeof contactFormSchema>;
export type ContactFormValues = z.output<typeof contactFormSchema>;

export const accountFiltersSchema = z.object({
  estado: z.enum(['todos', 'prospect', 'customer', 'former_customer']).catch('todos'),
  q: z.string().trim().max(100).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).catch(1),
});
export type AccountFilters = z.infer<typeof accountFiltersSchema>;

export const accountIdSchema = z.string().uuid();
