import { describe, expect, it } from 'vitest';
import { activityFormSchema } from './activity-schema';

describe('activityFormSchema', () => {
  it('acepta un WhatsApp registrado a mano (RF-15)', () => {
    expect(activityFormSchema.safeParse({ type: 'whatsapp', body: 'Pidió demo', occurred_at: '2026-12-07T10:30' }).success).toBe(true);
  });
  it('exige describir qué pasó', () => {
    const r = activityFormSchema.safeParse({ type: 'call', body: '  ', occurred_at: '2026-12-07T10:30' });
    expect(r.error?.issues[0].message).toBe('Escribe qué pasó');
  });
});
