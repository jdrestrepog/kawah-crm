import { describe, expect, it } from 'vitest';
import {
  acceptInvitationSchema,
  invitationUrl,
  invitationWhatsAppUrl,
  inviteSchema,
} from './invitation-schemas';

describe('invitaciones', () => {
  it('normaliza el correo y exige nombre y rol', () => {
    const parsed = inviteSchema.parse({
      full_name: ' Ana Gómez ',
      email: ' Ana@Cafe.CO ',
      role: 'sales',
      can_export: false,
    });
    expect(parsed).toMatchObject({ full_name: 'Ana Gómez', email: 'ana@cafe.co' });
    expect(
      inviteSchema.safeParse({ full_name: '', email: 'x', role: 'sales', can_export: false })
        .success,
    ).toBe(false);
  });

  it('exige contraseña de 8 caracteres y que coincida', () => {
    expect(acceptInvitationSchema.safeParse({ password: 'corta', confirm: 'corta' }).success).toBe(
      false,
    );
    expect(
      acceptInvitationSchema.safeParse({ password: 'larga123', confirm: 'otra1234' }).success,
    ).toBe(false);
    expect(
      acceptInvitationSchema.safeParse({ password: 'larga123', confirm: 'larga123' }).success,
    ).toBe(true);
  });

  it('arma el enlace y el mensaje de WhatsApp', () => {
    const url = invitationUrl('https://crm.kawah.co/', 'abc');
    expect(url).toBe('https://crm.kawah.co/invitacion/abc');
    const wa = invitationWhatsAppUrl('Ana Gómez', 'Café Demo', url);
    expect(wa.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(wa)).toContain('Hola Ana, te invito a usar Kawah CRM en Café Demo');
    expect(decodeURIComponent(wa)).toContain(url);
  });
});

describe('restablecer contraseña', () => {
  it('arma el enlace y el mensaje de WhatsApp', async () => {
    const { passwordResetUrl, passwordResetWhatsAppUrl } = await import('./invitation-schemas');
    const url = passwordResetUrl('https://crm.kawah.co', 'abc');
    expect(url).toBe('https://crm.kawah.co/restablecer/abc');
    expect(decodeURIComponent(passwordResetWhatsAppUrl('Ana Gómez', url))).toContain(
      'Hola Ana, aquí puedes crear una nueva contraseña',
    );
  });
});
