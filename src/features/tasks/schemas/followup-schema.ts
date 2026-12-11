import { z } from 'zod';
import { addDaysToDate } from '@/lib/dates';

/** Cuándo: atajos en días o una fecha elegida. */
export const FOLLOWUP_WHEN_OPTIONS = [
  { value: '15', label: 'En 15 días' },
  { value: '30', label: 'En 30 días' },
  { value: '60', label: 'En 2 meses' },
  { value: '90', label: 'En 3 meses' },
  { value: '180', label: 'En 6 meses' },
  { value: 'fecha', label: 'Elegir fecha' },
] as const;

export const FOLLOWUP_REPEAT_OPTIONS = [
  { value: '', label: 'No repetir' },
  { value: '15', label: 'Cada 15 días' },
  { value: '30', label: 'Cada mes' },
  { value: '60', label: 'Cada 2 meses' },
  { value: '90', label: 'Cada 3 meses' },
  { value: '180', label: 'Cada 6 meses' },
] as const;

/** Programar una recompra o recomendación manual (entrega 1F manual). */
export const followupFormSchema = z
  .object({
    task_type: z.enum(['repurchase', 'recommendation']),
    offer: z
      .string()
      .trim()
      .min(1, 'Escribe el producto o servicio')
      .max(200, 'Máximo 200 caracteres'),
    when: z.string().min(1),
    due_date: z.string(),
    repeat_every_days: z.string(),
    template_id: z.string(),
    assigned_to: z.string().uuid('Elige un responsable'),
    contact_id: z.string(),
  })
  .refine((v) => v.when !== 'fecha' || /^\d{4}-\d{2}-\d{2}$/.test(v.due_date), {
    message: 'Elige una fecha',
    path: ['due_date'],
  });
export type FollowupFormValues = z.infer<typeof followupFormSchema>;

/** Fecha del seguimiento a partir del atajo elegido (días desde hoy en Bogotá). */
export function followupDueDate(
  values: Pick<FollowupFormValues, 'when' | 'due_date'>,
  today: string,
): string {
  return values.when === 'fecha' ? values.due_date : addDaysToDate(today, Number(values.when));
}

export function followupTitle(type: FollowupFormValues['task_type'], offer: string): string {
  return `${type === 'repurchase' ? 'Recompra' : 'Recomendación'}: ${offer.trim()}`;
}
