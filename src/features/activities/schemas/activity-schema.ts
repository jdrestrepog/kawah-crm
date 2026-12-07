import { z } from 'zod';

export const activityFormSchema = z.object({
  type: z.enum(['call', 'whatsapp', 'visit', 'email', 'meeting', 'note']),
  body: z.string().trim().min(1, 'Escribe qué pasó').max(5000, 'Máximo 5000 caracteres'),
  occurred_at: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Fecha y hora no válidas'),
});
export type ActivityFormValues = z.infer<typeof activityFormSchema>;
