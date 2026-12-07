import { z } from 'zod';

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((v) => (v === '' ? null : v))
    .nullable();

const optionalUuid = z
  .string()
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .refine((v) => v === null || z.string().uuid().safeParse(v).success, 'Valor no válido');

export const caseFormSchema = z.object({
  subject: z.string().trim().min(1, 'Escribe el asunto').max(200, 'Máximo 200 caracteres'),
  description: optional(5000),
  type: z.enum(['support_request', 'question', 'incident']),
  priority: z.enum(['low', 'normal', 'high', 'urgent']),
  account_id: z.string().uuid('Elige una cuenta'),
  contact_id: optionalUuid,
  assigned_to: optionalUuid,
  source_system: z
    .enum(['', 'kawahpos', 'kawahtech'])
    .transform((v) => (v === '' ? null : v)),
});
export type CaseFormInput = z.input<typeof caseFormSchema>;
export type CaseFormValues = z.output<typeof caseFormSchema>;

/** Resolver o cerrar exige contar cómo se resolvió [S]. */
export const resolveCaseSchema = z.object({
  resolution: z.string().trim().min(1, 'Cuenta cómo se resolvió').max(5000, 'Máximo 5000 caracteres'),
});
export type ResolveCaseValues = z.infer<typeof resolveCaseSchema>;

export const caseFiltersSchema = z.object({
  estado: z.enum(['abiertos', 'open', 'in_progress', 'waiting_customer', 'resolved', 'closed', 'todos']).catch('abiertos'),
  prioridad: z.enum(['low', 'normal', 'high', 'urgent']).optional().catch(undefined),
  responsable: z.union([z.literal('yo'), z.literal('sin'), z.string().uuid()]).optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).catch(1),
});
export type CaseFilters = z.infer<typeof caseFiltersSchema>;

export const caseIdSchema = z.string().uuid();
