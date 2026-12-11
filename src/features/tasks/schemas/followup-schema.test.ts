import { describe, expect, it } from 'vitest';
import { followupDueDate, followupFormSchema, followupTitle } from './followup-schema';

const base = {
  task_type: 'repurchase' as const,
  offer: 'Recarga de tóner',
  when: '30',
  due_date: '',
  repeat_every_days: '30',
  template_id: '',
  assigned_to: '7f1c4a52-1111-4c1a-9a1b-1a2b3c4d5e6f',
  contact_id: '',
};

describe('programar recompra o recomendación', () => {
  it('calcula la fecha con el atajo de días', () => {
    expect(followupDueDate({ when: '30', due_date: '' }, '2026-12-12')).toBe('2027-01-11');
    expect(followupDueDate({ when: 'fecha', due_date: '2027-02-01' }, '2026-12-12')).toBe(
      '2027-02-01',
    );
  });

  it('exige producto y, si se elige fecha, la fecha', () => {
    expect(followupFormSchema.safeParse(base).success).toBe(true);
    expect(followupFormSchema.safeParse({ ...base, offer: ' ' }).success).toBe(false);
    expect(followupFormSchema.safeParse({ ...base, when: 'fecha' }).success).toBe(false);
  });

  it('arma el título de la tarea', () => {
    expect(followupTitle('repurchase', ' Recarga de tóner ')).toBe('Recompra: Recarga de tóner');
    expect(followupTitle('recommendation', 'Mantenimiento')).toBe('Recomendación: Mantenimiento');
  });
});
