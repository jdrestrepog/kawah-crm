import { z } from 'zod';

export const posSourceSystemSchema = z.enum(['kawahpos', 'kawahtech']);

export const customerUpsertedPayloadSchema = z.object({
  external_customer_id: z.string().min(1),
  name: z.string().min(1),
  document_type: z.string().nullable().optional(),
  document: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
});

export const saleItemPayloadSchema = z.object({
  external_product_id: z.string().nullable().optional(),
  product_name: z.string().min(1),
  quantity: z.number().positive(),
  unit_price_cop: z.number().int(),
  total_cop: z.number().int(),
});

export const saleUpsertedPayloadSchema = z.object({
  external_sale_id: z.string().min(1),
  external_customer_id: z.string().nullable().optional(),
  sale_number: z.string().min(1),
  purchased_at: z.string().datetime(),
  total_cop: z.number().int(),
  status: z.string().min(1),
  branch_name: z.string().nullable().optional(),
  items: z.array(saleItemPayloadSchema).default([]),
});

export const saleVoidedPayloadSchema = z.object({
  external_sale_id: z.string().min(1),
  voided_at: z.string().datetime(),
  reason: z.string().nullable().optional(),
});

export const posEventEnvelopeSchema = z.discriminatedUnion('event_type', [
  z.object({
    contract_version: z.literal('1.0'),
    event_id: z.string().uuid(),
    event_type: z.literal('customer.upserted'),
    source_system: posSourceSystemSchema,
    occurred_at: z.string().datetime(),
    payload: customerUpsertedPayloadSchema,
  }),
  z.object({
    contract_version: z.literal('1.0'),
    event_id: z.string().uuid(),
    event_type: z.literal('sale.upserted'),
    source_system: posSourceSystemSchema,
    occurred_at: z.string().datetime(),
    payload: saleUpsertedPayloadSchema,
  }),
  z.object({
    contract_version: z.literal('1.0'),
    event_id: z.string().uuid(),
    event_type: z.literal('sale.voided'),
    source_system: posSourceSystemSchema,
    occurred_at: z.string().datetime(),
    payload: saleVoidedPayloadSchema,
  }),
]);

export type PosEventEnvelope = z.infer<typeof posEventEnvelopeSchema>;

/** Excluye consumidor final DIAN (222222222222) y placeholders offline (SN-*). */
export function isAnonymousPosDocument(doc: string | null | undefined): boolean {
  if (!doc) return true;
  const clean = doc.trim().toUpperCase();
  return clean === '' || clean === '222222222222' || clean.startsWith('SN-');
}
