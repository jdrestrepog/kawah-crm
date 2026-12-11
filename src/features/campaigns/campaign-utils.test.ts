import { describe, expect, it } from 'vitest';
import {
  describeSegmentFilters,
  percent,
  recipientName,
  sumReport,
  type CampaignReportRow,
} from './campaign-utils';
import {
  campaignFormSchema,
  EMPTY_SEGMENT_FORM,
  segmentFiltersSchema,
  toSegmentFilters,
} from './schemas/campaign-schemas';

const labels = {
  leadStatus: (v: string) => ({ new: 'Nuevo', contacted: 'Contactado' })[v] ?? v,
  leadSource: (v: string) => ({ web: 'Formulario web' })[v] ?? v,
  accountStatus: (v: string) => ({ customer: 'Cliente' })[v] ?? v,
  member: (id: string) => ({ u1: 'Ana' })[id] ?? id,
};

describe('toSegmentFilters', () => {
  it('sin filtros devuelve un objeto vacío', () => {
    expect(toSegmentFilters({ ...EMPTY_SEGMENT_FORM, name: 'Todos' })).toEqual({});
  });

  it('normaliza ciudades y convierte números', () => {
    const filters = toSegmentFilters({
      ...EMPTY_SEGMENT_FORM,
      name: 'Medellín',
      lead_statuses: ['new'],
      cities: ' Medellín , ,BOGOTÁ ',
      inactive_days: '30',
      birthday_month: '12',
      tags: ['vip'],
    });
    expect(filters).toEqual({
      lead_statuses: ['new'],
      cities: ['medellín', 'bogotá'],
      tags: ['vip'],
      inactive_days: 30,
      birthday_month: 12,
    });
    expect(segmentFiltersSchema.safeParse(filters).success).toBe(true);
  });

  it('en contactos ignora filtros propios de leads', () => {
    const filters = toSegmentFilters({
      ...EMPTY_SEGMENT_FORM,
      name: 'Clientes',
      entity: 'contact',
      lead_statuses: ['new'],
      sources: ['web'],
      account_statuses: ['customer'],
    });
    expect(filters).toEqual({ account_statuses: ['customer'] });
  });
});

describe('describeSegmentFilters', () => {
  it('describe cada filtro en español', () => {
    expect(
      describeSegmentFilters(
        'lead',
        { lead_statuses: ['new'], sources: ['web'], owner_ids: ['u1'], birthday_month: 3 },
        labels,
      ),
    ).toEqual([
      'Leads',
      'Estado: Nuevo',
      'Origen: Formulario web',
      'Responsable: Ana',
      'Cumpleaños en marzo',
    ]);
  });

  it('sin filtros dice "Todos"', () => {
    expect(describeSegmentFilters('contact', {}, labels)).toEqual([
      'Contactos de cuentas',
      'Todos',
    ]);
  });
});

describe('campaignFormSchema', () => {
  const base = {
    name: 'Diciembre',
    goal: '',
    template_id: '7f1c4a52-1111-4c1a-9a1b-1a2b3c4d5e6f',
    segment_id: '7f1c4a52-2222-4c1a-9a1b-1a2b3c4d5e6f',
    assigned_to: '7f1c4a52-3333-4c1a-9a1b-1a2b3c4d5e6f',
    starts_on: '',
    ends_on: '',
    target_count: '',
  };

  it('convierte vacíos en null', () => {
    const parsed = campaignFormSchema.parse(base);
    expect(parsed).toMatchObject({
      goal: null,
      starts_on: null,
      ends_on: null,
      target_count: null,
    });
  });

  it('rechaza fin anterior al inicio', () => {
    const result = campaignFormSchema.safeParse({
      ...base,
      starts_on: '2026-12-20',
      ends_on: '2026-12-10',
    });
    expect(result.success).toBe(false);
  });

  it('exige meta positiva', () => {
    expect(campaignFormSchema.safeParse({ ...base, target_count: '0' }).success).toBe(false);
    expect(campaignFormSchema.parse({ ...base, target_count: '10' }).target_count).toBe(10);
  });
});

describe('reporte', () => {
  const row = (over: Partial<CampaignReportRow>): CampaignReportRow => ({
    assigned_to: 'u',
    full_name: 'U',
    total: 0,
    pending: 0,
    sent: 0,
    responded: 0,
    skipped: 0,
    do_not_contact: 0,
    converted: 0,
    opportunities: 0,
    won: 0,
    won_amount: 0,
    ...over,
  });

  it('suma los totales de todos los responsables', () => {
    const totals = sumReport([
      row({ total: 10, sent: 6, won: 1, won_amount: 1_250_000 }),
      row({ total: 5, sent: 5, won: 2, won_amount: 500_000 }),
    ]);
    expect(totals).toMatchObject({ total: 15, sent: 11, won: 3, won_amount: 1_750_000 });
  });

  it('percent no divide por cero ni pasa de 100', () => {
    expect(percent(3, 0)).toBe(0);
    expect(percent(1, 3)).toBe(33);
    expect(percent(12, 10)).toBe(100);
  });

  it('recipientName une nombre y apellido', () => {
    expect(recipientName({ first_name: 'Ana', last_name: null })).toBe('Ana');
    expect(recipientName({ first_name: 'Ana', last_name: 'Gómez' })).toBe('Ana Gómez');
  });
});
