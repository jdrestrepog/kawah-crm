import { describe, expect, it } from 'vitest';
import { sanitizeSearch } from '../api/leads-api';
import {
  convertLeadSchema,
  discardLeadSchema,
  leadFiltersSchema,
  leadFormSchema,
} from './lead-schemas';

const OWNER = '11111111-1111-4111-8111-111111111111';
const base = {
  first_name: 'Carlos',
  last_name: '',
  business_name: '',
  phone: '300 123 4567',
  email: '',
  document: '',
  city: '',
  source: 'manual',
  is_inbound: false,
  interest: '',
  owner_id: OWNER,
  notes: '',
};

describe('leadFormSchema', () => {
  it('acepta nombre + teléfono y convierte textos vacíos en null', () => {
    const r = leadFormSchema.parse(base);
    expect(r.last_name).toBeNull();
    expect(r.email).toBeNull();
    expect(r.phone).toBe('300 123 4567');
  });

  it('exige teléfono o correo', () => {
    const r = leadFormSchema.safeParse({ ...base, phone: '' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe('Agrega al menos un teléfono o un correo');
  });

  it('valida el correo y lo pasa a minúsculas', () => {
    expect(leadFormSchema.safeParse({ ...base, email: 'no-es-correo' }).success).toBe(false);
    expect(leadFormSchema.parse({ ...base, email: 'Ana@Cafe.CO' }).email).toBe('ana@cafe.co');
  });

  it('exige nombre', () => {
    const r = leadFormSchema.safeParse({ ...base, first_name: '  ' });
    expect(r.error?.issues[0].message).toBe('Escribe el nombre');
  });
});

describe('discardLeadSchema', () => {
  it('exige motivo', () => {
    const r = discardLeadSchema.safeParse({ discard_reason_id: '', discard_notes: '' });
    expect(r.error?.issues[0].message).toBe('Elige un motivo');
  });
});

describe('convertLeadSchema', () => {
  it('limpia el monto en pesos ($1.250.000 → 1250000)', () => {
    const r = convertLeadSchema.parse({
      create_opportunity: true,
      opportunity_name: 'Café Central',
      amount: '$1.250.000',
      expected_close_date: '',
    });
    expect(r.amount).toBe(1250000);
    expect(r.expected_close_date).toBeNull();
  });

  it('exige nombre solo si se crea oportunidad', () => {
    const withOpp = { create_opportunity: true, opportunity_name: '', amount: '', expected_close_date: '' };
    expect(convertLeadSchema.safeParse(withOpp).success).toBe(false);
    expect(convertLeadSchema.safeParse({ ...withOpp, create_opportunity: false }).success).toBe(true);
  });
});

describe('leadFiltersSchema (URL)', () => {
  it('usa valores por defecto ante parámetros inválidos', () => {
    expect(leadFiltersSchema.parse({ estado: 'xx', pagina: '-3', responsable: 'nope' })).toEqual({
      estado: 'abiertos',
      pagina: 1,
      responsable: undefined,
    });
  });
});

describe('sanitizeSearch', () => {
  it('quita caracteres que rompen el filtro de PostgREST', () => {
    expect(sanitizeSearch('café, (central)*')).toBe('café   central');
  });
});
