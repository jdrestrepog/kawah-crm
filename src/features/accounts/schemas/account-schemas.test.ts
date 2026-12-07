import { describe, expect, it } from 'vitest';
import { accountFiltersSchema, accountFormSchema, contactFormSchema } from './account-schemas';

const OWNER = '11111111-1111-4111-8111-111111111111';
const account = {
  name: 'Café Central',
  kind: 'business',
  status: 'prospect',
  document_type: 'NIT',
  document: '900.123.456-7',
  phone: '',
  email: 'Hola@CafeCentral.co',
  city: 'Medellín',
  address: '',
  industry: '',
  owner_id: OWNER,
  notes: '',
} as const;

describe('accountFormSchema', () => {
  it('acepta una cuenta válida, vacíos → null y correo en minúscula', () => {
    const r = accountFormSchema.parse(account);
    expect(r.phone).toBeNull();
    expect(r.email).toBe('hola@cafecentral.co');
    expect(r.document).toBe('900.123.456-7');
  });

  it('exige nombre y responsable', () => {
    const r = accountFormSchema.safeParse({ ...account, name: ' ', owner_id: '' });
    expect(r.error?.issues.map((i) => i.message)).toEqual(['Escribe el nombre', 'Elige un responsable']);
  });
});

describe('contactFormSchema', () => {
  it('solo exige el nombre', () => {
    const r = contactFormSchema.parse({
      first_name: 'Ana',
      last_name: '',
      job_title: '',
      phone: '',
      email: '',
      is_primary: true,
      notes: '',
    });
    expect(r).toMatchObject({ first_name: 'Ana', email: null, is_primary: true });
  });
});

describe('accountFiltersSchema', () => {
  it('estado inválido en la URL → todas', () => {
    expect(accountFiltersSchema.parse({ estado: 'x' }).estado).toBe('todos');
  });
});
