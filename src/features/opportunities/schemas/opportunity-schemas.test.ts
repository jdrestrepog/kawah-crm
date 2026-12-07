import { describe, expect, it } from 'vitest';
import { boardFiltersSchema, lostSchema, opportunityFormSchema } from './opportunity-schemas';

const ID = '11111111-1111-4111-8111-111111111111';

describe('opportunityFormSchema', () => {
  it('acepta montos con formato COP y fecha vacía', () => {
    const r = opportunityFormSchema.parse({
      name: 'Café Central',
      account_id: ID,
      stage_id: ID,
      amount: '$2.500.000',
      expected_close_date: '',
      owner_id: ID,
      notes: '',
    });
    expect(r.amount).toBe(2_500_000);
    expect(r.expected_close_date).toBeNull();
  });

  it('exige cuenta', () => {
    const r = opportunityFormSchema.safeParse({
      name: 'X',
      account_id: '',
      stage_id: ID,
      amount: '',
      expected_close_date: '',
      owner_id: ID,
      notes: '',
    });
    expect(r.error?.issues[0].message).toBe('Elige una cuenta');
  });
});

describe('lostSchema', () => {
  it('exige motivo al perder (RF-05)', () => {
    expect(lostSchema.safeParse({ loss_reason_id: '', loss_notes: '' }).success).toBe(false);
  });
});

describe('boardFiltersSchema', () => {
  it('ignora un responsable inválido en la URL', () => {
    expect(boardFiltersSchema.parse({ responsable: 'abc' })).toEqual({ responsable: undefined });
  });
});
