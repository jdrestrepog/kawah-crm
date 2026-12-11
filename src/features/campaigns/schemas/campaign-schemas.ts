import { z } from 'zod';

/**
 * Filtros de un segmento (RF-36). Lista cerrada: es la misma que entiende
 * private.segment_candidates en la base de datos.
 */
export const segmentFiltersSchema = z.object({
  lead_statuses: z.array(z.string()).optional(),
  sources: z.array(z.string()).optional(),
  account_statuses: z.array(z.string()).optional(),
  owner_ids: z.array(z.string().uuid()).optional(),
  cities: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  inactive_days: z.number().int().positive().optional(),
  birthday_month: z.number().int().min(1).max(12).optional(),
});
export type SegmentFilters = z.infer<typeof segmentFiltersSchema>;

export const segmentEntitySchema = z.enum(['lead', 'contact']);
export type SegmentEntity = z.infer<typeof segmentEntitySchema>;

const optionalWholeNumber = (max: number, message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= max), message);

export const segmentFormSchema = z.object({
  name: z.string().trim().min(1, 'Escribe un nombre').max(120, 'Máximo 120 caracteres'),
  entity: segmentEntitySchema,
  lead_statuses: z.array(z.string()),
  sources: z.array(z.string()),
  account_statuses: z.array(z.string()),
  owner_id: z.string(),
  cities: z.string().trim().max(300, 'Máximo 300 caracteres'),
  tags: z.array(z.string()),
  inactive_days: optionalWholeNumber(3650, 'Escribe un número de días entre 1 y 3650'),
  birthday_month: z.string(),
});
export type SegmentFormValues = z.infer<typeof segmentFormSchema>;

export const EMPTY_SEGMENT_FORM: SegmentFormValues = {
  name: '',
  entity: 'lead',
  lead_statuses: [],
  sources: [],
  account_statuses: [],
  owner_id: '',
  cities: '',
  tags: [],
  inactive_days: '',
  birthday_month: '',
};

/** Convierte el formulario en los filtros que guarda y evalúa la base de datos. */
export function toSegmentFilters(values: SegmentFormValues): SegmentFilters {
  const filters: SegmentFilters = {};
  if (values.entity === 'lead') {
    if (values.lead_statuses.length) filters.lead_statuses = values.lead_statuses;
    if (values.sources.length) filters.sources = values.sources;
  } else if (values.account_statuses.length) {
    filters.account_statuses = values.account_statuses;
  }
  if (values.owner_id) filters.owner_ids = [values.owner_id];
  const cities = values.cities
    .split(',')
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
  if (cities.length) filters.cities = cities;
  if (values.tags.length) filters.tags = values.tags;
  if (values.inactive_days.trim()) filters.inactive_days = Number(values.inactive_days);
  if (values.birthday_month) filters.birthday_month = Number(values.birthday_month);
  return filters;
}

export const campaignFormSchema = z
  .object({
    name: z.string().trim().min(1, 'Escribe un nombre').max(120, 'Máximo 120 caracteres'),
    goal: z
      .string()
      .trim()
      .max(500, 'Máximo 500 caracteres')
      .transform((v) => (v === '' ? null : v)),
    template_id: z.string().uuid('Elige una plantilla de WhatsApp'),
    segment_id: z.string().uuid('Elige un segmento'),
    assigned_to: z.string().uuid('Elige un responsable'),
    starts_on: z.string().transform((v) => (v === '' ? null : v)),
    ends_on: z.string().transform((v) => (v === '' ? null : v)),
    target_count: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || (/^\d+$/.test(v) && Number(v) > 0),
        'Escribe un número mayor que 0',
      )
      .transform((v) => (v === '' ? null : Number(v))),
  })
  .refine((v) => !v.starts_on || !v.ends_on || v.ends_on >= v.starts_on, {
    message: 'La fecha de fin no puede ser anterior a la de inicio',
    path: ['ends_on'],
  });
export type CampaignFormInput = z.input<typeof campaignFormSchema>;
export type CampaignFormValues = z.output<typeof campaignFormSchema>;
