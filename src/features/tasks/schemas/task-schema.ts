import { z } from 'zod';

export const taskFormSchema = z.object({
  title: z.string().trim().min(1, 'Escribe la tarea').max(200, 'Máximo 200 caracteres'),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige una fecha'),
  due_time: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .refine((v) => v === null || /^\d{2}:\d{2}$/.test(v), 'Hora no válida'),
  assigned_to: z.string().uuid('Elige un responsable'),
  notes: z
    .string()
    .trim()
    .max(2000, 'Máximo 2000 caracteres')
    .transform((v) => (v === '' ? null : v))
    .nullable(),
});
export type TaskFormInput = z.input<typeof taskFormSchema>;
export type TaskFormValues = z.output<typeof taskFormSchema>;
