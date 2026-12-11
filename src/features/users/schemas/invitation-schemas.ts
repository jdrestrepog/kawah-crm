import { z } from 'zod';

export const inviteSchema = z.object({
  full_name: z.string().trim().min(1, 'Escribe el nombre').max(120, 'Máximo 120 caracteres'),
  email: z.string().trim().toLowerCase().email('Correo no válido'),
  role: z.enum(['admin', 'manager', 'sales', 'assistant', 'support'], {
    errorMap: () => ({ message: 'Elige un rol' }),
  }),
  can_export: z.boolean(),
});
export type InviteInput = z.input<typeof inviteSchema>;
export type InviteValues = z.output<typeof inviteSchema>;

export const acceptInvitationSchema = z
  .object({
    password: z.string().min(8, 'Mínimo 8 caracteres').max(72, 'Máximo 72 caracteres'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    message: 'Las contraseñas no coinciden',
    path: ['confirm'],
  });
export type AcceptInvitationValues = z.infer<typeof acceptInvitationSchema>;

/** Enlace que se envía al invitado. */
export function invitationUrl(origin: string, token: string): string {
  return `${origin.replace(/\/$/, '')}/invitacion/${token}`;
}

/** Mensaje de WhatsApp con el enlace; se abre wa.me para elegir el contacto. */
export function invitationWhatsAppUrl(fullName: string, companyName: string, url: string): string {
  const firstName = fullName.trim().split(/\s+/)[0] ?? '';
  const text = `Hola ${firstName}, te invito a usar Kawah CRM en ${companyName}. Crea tu contraseña aquí (vence en 14 días): ${url}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** Enlace para restablecer la contraseña. */
export function passwordResetUrl(origin: string, token: string): string {
  return `${origin.replace(/\/$/, '')}/restablecer/${token}`;
}

export function passwordResetWhatsAppUrl(fullName: string, url: string): string {
  const firstName = fullName.trim().split(/\s+/)[0] ?? '';
  const text = `Hola ${firstName}, aquí puedes crear una nueva contraseña para Kawah CRM (vence en 24 horas): ${url}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
