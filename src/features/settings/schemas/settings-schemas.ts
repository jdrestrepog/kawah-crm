import { z } from 'zod';

export const createTeamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'El nombre del equipo debe tener al menos 2 caracteres')
    .max(80, 'El nombre del equipo es demasiado largo'),
});

export type CreateTeamInput = z.infer<typeof createTeamSchema>;

export const createStageSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'El nombre de la etapa debe tener al menos 2 caracteres')
    .max(80, 'El nombre de la etapa es demasiado largo'),
  kind: z.enum(['open', 'won', 'lost']),
  probability: z.coerce
    .number()
    .int('Debe ser un entero')
    .min(0, 'Mínimo 0 %')
    .max(100, 'Máximo 100 %'),
});

export type CreateStageInput = z.infer<typeof createStageSchema>;
