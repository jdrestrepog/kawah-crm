import { describe, expect, it } from 'vitest';
import { createCompanySchema } from './company-schema';

const valid = {
  name: 'Restaurante La 70',
  nit: '900.123.456-7',
  admin_full_name: 'Ana Pérez',
  admin_email: 'Ana@La70.co',
};

describe('createCompanySchema', () => {
  it('acepta una empresa válida y normaliza el correo', () => {
    const r = createCompanySchema.parse(valid);
    expect(r.admin_email).toBe('ana@la70.co');
  });

  it('NIT opcional', () => {
    expect(createCompanySchema.parse({ ...valid, nit: '' }).nit).toBeNull();
  });

  it('rechaza NIT con letras y correo inválido', () => {
    expect(createCompanySchema.safeParse({ ...valid, nit: 'ABC' }).success).toBe(false);
    expect(createCompanySchema.safeParse({ ...valid, admin_email: 'x' }).success).toBe(false);
  });
});
