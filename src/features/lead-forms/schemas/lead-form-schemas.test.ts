import { describe, expect, it } from 'vitest';
import {
  EMPTY_PUBLIC_FORM,
  leadFormConfigSchema,
  publicFormUrl,
  publicLeadFormSchema,
} from './lead-form-schemas';

describe('formulario público', () => {
  const valid = {
    ...EMPTY_PUBLIC_FORM,
    first_name: 'Ana',
    phone: '3001234567',
    accept_data_policy: true,
  };

  it('acepta nombre, un medio de contacto y la autorización', () => {
    expect(publicLeadFormSchema.safeParse(valid).success).toBe(true);
  });

  it('exige teléfono o correo', () => {
    const result = publicLeadFormSchema.safeParse({ ...valid, phone: '' });
    expect(result.success).toBe(false);
  });

  it('exige autorizar el tratamiento de datos (Ley 1581)', () => {
    const result = publicLeadFormSchema.safeParse({ ...valid, accept_data_policy: false });
    expect(result.success).toBe(false);
  });

  it('valida el correo solo si se escribe', () => {
    expect(publicLeadFormSchema.safeParse({ ...valid, email: 'no-es-correo' }).success).toBe(false);
    expect(publicLeadFormSchema.safeParse({ ...valid, email: 'ana@example.com' }).success).toBe(
      true,
    );
  });
});

describe('configuración del formulario', () => {
  it('convierte textos vacíos en null y exige responsable', () => {
    const parsed = leadFormConfigSchema.parse({
      name: 'Instagram',
      title: 'Pide tu demo',
      intro: '',
      thanks_message: '',
      interest: '',
      assigned_to: '7f1c4a52-1111-4c1a-9a1b-1a2b3c4d5e6f',
    });
    expect(parsed).toMatchObject({ intro: null, thanks_message: null, interest: null });
    expect(
      leadFormConfigSchema.safeParse({
        name: 'x',
        title: 'y',
        intro: '',
        thanks_message: '',
        interest: '',
        assigned_to: '',
      }).success,
    ).toBe(false);
  });

  it('arma el enlace público', () => {
    expect(publicFormUrl('abc123', 'https://crm.kawah.co')).toBe('https://crm.kawah.co/f/abc123');
  });
});
