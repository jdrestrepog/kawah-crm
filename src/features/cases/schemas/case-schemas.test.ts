import { describe, expect, it } from 'vitest';
import { caseFiltersSchema, caseFormSchema, resolveCaseSchema } from './case-schemas';

const ACCOUNT = '11111111-1111-4111-8111-111111111111';
const base = {
  subject: 'No imprime factura',
  description: '',
  type: 'incident',
  priority: 'high',
  account_id: ACCOUNT,
  contact_id: '',
  assigned_to: '',
  source_system: 'kawahpos',
} as const;

describe('caseFormSchema', () => {
  it('vacíos opcionales → null y conserva el sistema de origen', () => {
    const r = caseFormSchema.parse(base);
    expect(r).toMatchObject({ contact_id: null, assigned_to: null, description: null, source_system: 'kawahpos' });
  });
  it('exige asunto y cuenta', () => {
    const r = caseFormSchema.safeParse({ ...base, subject: '', account_id: '' });
    expect(r.error?.issues.map((i) => i.message)).toEqual(['Escribe el asunto', 'Elige una cuenta']);
  });
  it('sistema de origen vacío → null', () => {
    expect(caseFormSchema.parse({ ...base, source_system: '' }).source_system).toBeNull();
  });
});

describe('resolveCaseSchema', () => {
  it('exige la resolución', () => {
    expect(resolveCaseSchema.safeParse({ resolution: ' ' }).success).toBe(false);
  });
});

describe('caseFiltersSchema', () => {
  it('acepta "yo" y "sin" como responsable', () => {
    expect(caseFiltersSchema.parse({ responsable: 'yo' }).responsable).toBe('yo');
    expect(caseFiltersSchema.parse({ responsable: 'otro' }).responsable).toBeUndefined();
  });
});
