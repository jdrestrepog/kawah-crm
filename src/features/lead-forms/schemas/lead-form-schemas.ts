import { z } from 'zod';

const optionalText = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres`);

/** Formulario público que llena el visitante (RF-48). */
export const publicLeadFormSchema = z
  .object({
    first_name: z.string().trim().min(1, 'Escribe tu nombre').max(120, 'Máximo 120 caracteres'),
    last_name: optionalText(120),
    phone: optionalText(40),
    email: z
      .string()
      .trim()
      .max(160, 'Máximo 160 caracteres')
      .refine((v) => v === '' || z.string().email().safeParse(v).success, 'Correo no válido'),
    city: optionalText(80),
    message: optionalText(1000),
    accept_data_policy: z
      .boolean()
      .refine((v) => v, 'Debes autorizar el tratamiento de tus datos para enviar el formulario'),
    accept_marketing_whatsapp: z.boolean(),
    // Campo oculto contra robots: una persona lo deja vacío.
    website: z.string(),
  })
  .refine((v) => v.phone !== '' || v.email !== '', {
    message: 'Escribe un teléfono o un correo para contactarte',
    path: ['phone'],
  });
export type PublicLeadFormValues = z.infer<typeof publicLeadFormSchema>;

export const EMPTY_PUBLIC_FORM: PublicLeadFormValues = {
  first_name: '',
  last_name: '',
  phone: '',
  email: '',
  city: '',
  message: '',
  accept_data_policy: false,
  accept_marketing_whatsapp: false,
  website: '',
};

/** Configuración de un formulario en Configuración → Formularios. */
export const leadFormConfigSchema = z.object({
  name: z.string().trim().min(1, 'Escribe un nombre interno').max(120, 'Máximo 120 caracteres'),
  title: z
    .string()
    .trim()
    .min(1, 'Escribe el título que verá el visitante')
    .max(120, 'Máximo 120 caracteres'),
  intro: z
    .string()
    .trim()
    .max(500, 'Máximo 500 caracteres')
    .transform((v) => (v === '' ? null : v)),
  thanks_message: z
    .string()
    .trim()
    .max(300, 'Máximo 300 caracteres')
    .transform((v) => (v === '' ? null : v)),
  interest: z
    .string()
    .trim()
    .max(120, 'Máximo 120 caracteres')
    .transform((v) => (v === '' ? null : v)),
  assigned_to: z.string().uuid('Elige el responsable de los leads'),
});
export type LeadFormConfigInput = z.input<typeof leadFormConfigSchema>;
export type LeadFormConfigValues = z.output<typeof leadFormConfigSchema>;

/** Enlace público del formulario. */
export function publicFormUrl(slug: string, origin: string): string {
  return `${origin}/f/${slug}`;
}
