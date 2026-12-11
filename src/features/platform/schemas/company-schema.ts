import { z } from 'zod';

export const createCompanySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Escribe el nombre de la empresa')
    .max(160, 'Máximo 160 caracteres'),
  nit: z
    .string()
    .trim()
    .max(20, 'Máximo 20 caracteres')
    .refine((v) => v === '' || /^[\d.\-\s]+$/.test(v), 'El NIT solo lleva números, puntos y guion')
    .transform((v) => (v === '' ? null : v)),
  admin_full_name: z.string().trim().min(2, 'Escribe el nombre del administrador').max(120),
  admin_email: z.string().trim().toLowerCase().email('Correo no válido'),
});

export type CreateCompanyInput = z.input<typeof createCompanySchema>;
export type CreateCompanyValues = z.output<typeof createCompanySchema>;
