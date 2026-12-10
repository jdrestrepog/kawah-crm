import { describe, expect, it } from 'vitest';
import { isAnonymousPosDocument, posEventEnvelopeSchema } from './pos-event-schemas';

describe('pos-event-schemas', () => {
  it('valida un evento sale.upserted v1', () => {
    const res = posEventEnvelopeSchema.safeParse({
      contract_version: '1.0',
      event_id: '11111111-1111-4111-8111-111111111111',
      event_type: 'sale.upserted',
      source_system: 'kawahpos',
      occurred_at: '2026-12-10T15:00:00Z',
      payload: {
        external_sale_id: 'sale-1',
        external_customer_id: 'cust-1',
        sale_number: 'FV-100',
        purchased_at: '2026-12-10T14:59:00Z',
        total_cop: 45000,
        status: 'confirmed',
        items: [
          {
            product_name: 'Almuerzo ejecutivo',
            quantity: 2,
            unit_price_cop: 22500,
            total_cop: 45000,
          },
        ],
      },
    });
    expect(res.success).toBe(true);
  });

  it('detecta documentos anónimos de consumidor final y placeholders offline', () => {
    expect(isAnonymousPosDocument('222222222222')).toBe(true);
    expect(isAnonymousPosDocument('SN-9912')).toBe(true);
    expect(isAnonymousPosDocument('901234567')).toBe(false);
  });
});
