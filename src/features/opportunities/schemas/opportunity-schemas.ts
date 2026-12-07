import { z } from 'zod';

/** "$1.250.000", "1250000" o "" → pesos enteros. */
export const copAmount = z
  .string()
  .trim()
  .transform((v) => v.replace(/[^\d]/g, ''))
  .transform((v) => (v === '' ? 0 : Number(v)))
  .pipe(z.number().int().min(0).max(999_999_999_999, 'Monto demasiado alto'));

export const opportunityFormSchema = z.object({
  name: z.string().trim().min(1, 'Escribe el nombre').max(160, 'Máximo 160 caracteres'),
  account_id: z.string().uuid('Elige una cuenta'),
  stage_id: z.string().uuid('Elige una etapa'),
  amount: copAmount,
  expected_close_date: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .nullable(),
  owner_id: z.string().uuid('Elige un responsable'),
  notes: z
    .string()
    .trim()
    .max(2000, 'Máximo 2000 caracteres')
    .transform((v) => (v === '' ? null : v))
    .nullable(),
});
export type OpportunityFormInput = z.input<typeof opportunityFormSchema>;
export type OpportunityFormValues = z.output<typeof opportunityFormSchema>;

export const lostSchema = z.object({
  loss_reason_id: z.string().uuid('Elige un motivo'),
  loss_notes: z
    .string()
    .trim()
    .max(500, 'Máximo 500 caracteres')
    .transform((v) => (v === '' ? null : v))
    .nullable(),
});
export type LostInput = z.input<typeof lostSchema>;
export type LostValues = z.output<typeof lostSchema>;

export const boardFiltersSchema = z.object({
  responsable: z.string().uuid().optional().catch(undefined),
});
export type BoardFilters = z.infer<typeof boardFiltersSchema>;
