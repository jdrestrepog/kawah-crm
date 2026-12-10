import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

type Role = 'admin' | 'manager' | 'sales' | 'support';

/** Hoy en Bogotá (yyyy-mm-dd). */
function todayBogota(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
}

describe.skipIf(!hasEnv)('Entrega 5 — Reportes estándar', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  const createdUserIds: string[] = [];
  const users: Record<string, { id: string; client: SupabaseClient }> = {};
  const suffix = Date.now().toString();
  const today = todayBogota();
  let stages: { id: string; name: string; kind: string }[] = [];

  async function createUser(key: string, companyId: string, role: Role) {
    const email = `${key}-${suffix}@test.local`;
    const password = 'TestPass123!';
    const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw new Error(error?.message);
    createdUserIds.push(data.user.id);
    await service.from('user_profiles').insert({ id: data.user.id, company_id: companyId, full_name: key, email, role });
    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    await client.auth.signInWithPassword({ email, password });
    users[key] = { id: data.user.id, client };
  }

  async function convertedOpportunity(ownerKey: string, name: string, amount: number) {
    const client = users[ownerKey].client;
    const { data: lead } = await client
      .from('leads')
      .insert({ company_id: companyAId, owner_id: users[ownerKey].id, first_name: name, is_inbound: true })
      .select('id')
      .single();
    const { data } = await client.rpc('convert_lead', { p_lead_id: lead!.id, p_amount: amount });
    return { leadId: lead!.id as string, ...(data as { opportunity_id: string; account_id: string }) };
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: a } = await service.from('companies').insert({ name: `Rep A ${suffix}` }).select('id').single();
    const { data: b } = await service.from('companies').insert({ name: `Rep B ${suffix}` }).select('id').single();
    companyAId = a!.id;
    companyBId = b!.id;
    await createUser('sales-1', companyAId, 'sales');
    await createUser('sales-2', companyAId, 'sales');
    await createUser('manager', companyAId, 'manager');
    await createUser('support', companyAId, 'support');
    await createUser('admin-b', companyBId, 'admin');

    const { data } = await service
      .from('pipeline_stages')
      .select('id, name, kind')
      .eq('company_id', companyAId);
    stages = data!;
    const demo = stages.find((s) => s.name === 'Demostración realizada')!.id;
    const won = stages.find((s) => s.kind === 'won')!.id;
    const lost = stages.find((s) => s.kind === 'lost')!.id;
    const { data: reason } = await service
      .from('loss_reasons')
      .select('id')
      .eq('company_id', companyAId)
      .eq('name', 'Precio')
      .single();

    const o1 = await convertedOpportunity('sales-1', 'Uno', 1_000_000);
    const o2 = await convertedOpportunity('sales-1', 'Dos', 2_000_000);
    await convertedOpportunity('sales-2', 'Tres', 5_000_000);

    const c1 = users['sales-1'].client;
    await c1.from('opportunities').update({ stage_id: demo }).eq('id', o1.opportunity_id);
    await c1.from('opportunities').update({ stage_id: won }).eq('id', o1.opportunity_id);
    await c1.from('opportunities').update({ stage_id: lost, loss_reason_id: reason!.id }).eq('id', o2.opportunity_id);
  });

  afterAll(async () => {
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
  });

  it('Embudo: el gerente ve toda la empresa; el vendedor solo lo suyo', async () => {
    const { data: mgr } = await users['manager'].client.rpc('report_funnel');
    const { data: s1 } = await users['sales-1'].client.rpc('report_funnel');
    const total = (rows: { amount: number }[] | null) => (rows ?? []).reduce((s, r) => s + Number(r.amount), 0);
    expect(total(mgr)).toBe(5_000_000); // solo queda abierta la de sales-2
    expect(total(s1)).toBe(0);
  });

  it('Ganadas y perdidas del periodo con motivo', async () => {
    const { data } = await users['manager'].client.rpc('report_won_lost', { p_from: today, p_to: today });
    const rows = data as { status: string; reason: string | null; opportunities: number; amount: number }[];
    expect(rows.find((r) => r.status === 'won')).toMatchObject({ opportunities: 1, amount: 1_000_000 });
    expect(rows.find((r) => r.status === 'lost')).toMatchObject({ reason: 'Precio', opportunities: 1 });
  });

  it('Prospectos y demos por vendedor en la semana', async () => {
    const { data } = await users['manager'].client.rpc('report_weekly_by_seller', { p_from: today, p_to: today });
    const rows = data as { owner_name: string; new_leads: number; demos: number }[];
    expect(rows.find((r) => r.owner_name === 'sales-1')).toMatchObject({ new_leads: 2, demos: 1 });
    expect(rows.find((r) => r.owner_name === 'sales-2')).toMatchObject({ new_leads: 1, demos: 0 });
  });

  it('Primer contacto: los entrantes convertidos de inmediato cumplen la hora hábil', async () => {
    const { data } = await users['manager'].client.rpc('report_first_contact', { p_from: today, p_to: today });
    const rows = data as { owner_name: string; inbound_leads: number; contacted: number; within_one_hour: number }[];
    const s1 = rows.find((r) => r.owner_name === 'sales-1')!;
    expect(s1.inbound_leads).toBe(2);
    expect(s1.contacted).toBe(2);
    expect(s1.within_one_hour).toBe(2);
  });

  it('Soporte no ve datos comerciales en los reportes', async () => {
    const { data: funnel } = await users['support'].client.rpc('report_funnel');
    const { data: weekly } = await users['support'].client.rpc('report_weekly_by_seller', { p_from: today, p_to: today });
    expect((funnel as { opportunities: number }[]).every((r) => Number(r.opportunities) === 0)).toBe(true);
    expect(weekly).toHaveLength(0);
  });

  it('Otra empresa no ve nada de la Empresa A', async () => {
    const client = users['admin-b'].client;
    const { data: wl } = await client.rpc('report_won_lost', { p_from: today, p_to: today });
    const { data: weekly } = await client.rpc('report_weekly_by_seller', { p_from: today, p_to: today });
    const { data: fc } = await client.rpc('report_first_contact', { p_from: today, p_to: today });
    expect(wl).toHaveLength(0);
    expect(weekly).toHaveLength(0);
    expect(fc).toHaveLength(0);
  });
});
