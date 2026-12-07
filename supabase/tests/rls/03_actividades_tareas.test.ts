import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

type Role = 'admin' | 'manager' | 'sales' | 'support';

describe.skipIf(!hasEnv)('Entrega 3 — Actividades y tareas', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  const createdUserIds: string[] = [];
  const users: Record<string, { id: string; client: SupabaseClient }> = {};
  const suffix = Date.now().toString();

  async function createUser(key: string, companyId: string, role: Role) {
    const email = `${key}-${suffix}@test.local`;
    const password = 'TestPass123!';
    const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw new Error(error?.message);
    createdUserIds.push(data.user.id);
    await service
      .from('user_profiles')
      .insert({ id: data.user.id, company_id: companyId, full_name: key, email, role });
    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    await client.auth.signInWithPassword({ email, password });
    users[key] = { id: data.user.id, client };
  }

  async function newLead(ownerKey: string, name = 'Lead') {
    const { data, error } = await service
      .from('leads')
      .insert({ company_id: companyAId, owner_id: users[ownerKey].id, first_name: name })
      .select('id')
      .single();
    if (error) throw new Error(error.message);
    return data.id as string;
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: a } = await service.from('companies').insert({ name: `Act A ${suffix}` }).select('id').single();
    const { data: b } = await service.from('companies').insert({ name: `Act B ${suffix}` }).select('id').single();
    companyAId = a!.id;
    companyBId = b!.id;
    await createUser('sales-1', companyAId, 'sales');
    await createUser('sales-2', companyAId, 'sales');
    await createUser('manager', companyAId, 'manager');
    await createUser('admin-b', companyBId, 'admin');
  });

  afterAll(async () => {
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
  });

  it('Registrar un WhatsApp marca el primer contacto y saca el lead de Nuevo', async () => {
    const leadId = await newLead('sales-1');
    const occurred = '2026-12-07T15:00:00.000Z';
    const { error } = await users['sales-1'].client.from('activities').insert({
      company_id: companyAId,
      type: 'whatsapp',
      body: 'Le escribí por WhatsApp, pidió demo',
      occurred_at: occurred,
      lead_id: leadId,
    });
    expect(error).toBeNull();
    const { data } = await service
      .from('leads')
      .select('status, first_contact_at, last_activity_at')
      .eq('id', leadId)
      .single();
    expect(data?.status).toBe('attempting_contact');
    expect(new Date(data!.first_contact_at!).toISOString()).toBe(occurred);
    expect(data?.last_activity_at).not.toBeNull();
  });

  it('Una nota no cuenta como primer contacto', async () => {
    const leadId = await newLead('sales-1');
    await users['sales-1'].client
      .from('activities')
      .insert({ company_id: companyAId, type: 'note', body: 'Referido por Ana', lead_id: leadId });
    const { data } = await service.from('leads').select('status, first_contact_at').eq('id', leadId).single();
    expect(data).toEqual({ status: 'new', first_contact_at: null });
  });

  it('Un vendedor no puede registrar actividad sobre un lead que no ve, ni verla', async () => {
    const leadId = await newLead('sales-2', 'Ajeno');
    const { error } = await users['sales-1'].client
      .from('activities')
      .insert({ company_id: companyAId, type: 'call', body: 'x', lead_id: leadId });
    expect(error).not.toBeNull();

    await users['sales-2'].client
      .from('activities')
      .insert({ company_id: companyAId, type: 'call', body: 'Llamada', lead_id: leadId });
    const { data: seen } = await users['sales-1'].client.from('activities').select('id').eq('lead_id', leadId);
    const { data: mgr } = await users['manager'].client.from('activities').select('id').eq('lead_id', leadId);
    expect(seen).toHaveLength(0);
    expect(mgr).toHaveLength(1);
  });

  it('No se puede registrar una actividad a nombre de otro usuario', async () => {
    const leadId = await newLead('sales-1');
    const { error } = await users['sales-1'].client.from('activities').insert({
      company_id: companyAId,
      type: 'call',
      body: 'x',
      lead_id: leadId,
      owner_id: users['sales-2'].id,
    });
    expect(error).not.toBeNull();
  });

  it('Al convertir el lead, sus actividades y tareas pasan a la cuenta', async () => {
    const leadId = await newLead('sales-1', 'Para convertir');
    const client = users['sales-1'].client;
    await client.from('activities').insert({ company_id: companyAId, type: 'call', body: 'Llamada 1', lead_id: leadId });
    await client.from('tasks').insert({
      company_id: companyAId,
      title: 'Enviar propuesta',
      due_date: '2026-12-10',
      assigned_to: users['sales-1'].id,
      lead_id: leadId,
    });
    const { data: res, error } = await client.rpc('convert_lead', { p_lead_id: leadId });
    expect(error).toBeNull();
    const { account_id } = res as { account_id: string };

    const { data: acts } = await client.from('activities').select('id').eq('account_id', account_id);
    const { data: tasks } = await client.from('tasks').select('id, opportunity_id').eq('account_id', account_id);
    expect(acts).toHaveLength(1);
    expect(tasks).toHaveLength(1);
    expect(tasks?.[0].opportunity_id).not.toBeNull();
  });

  it('Actividad en una oportunidad queda también en su cuenta', async () => {
    const leadId = await newLead('sales-1', 'Con opp');
    const client = users['sales-1'].client;
    const { data: res } = await client.rpc('convert_lead', { p_lead_id: leadId });
    const { account_id, opportunity_id } = res as { account_id: string; opportunity_id: string };
    await client
      .from('activities')
      .insert({ company_id: companyAId, type: 'meeting', body: 'Demo', opportunity_id });
    const { data } = await client.from('activities').select('account_id').eq('opportunity_id', opportunity_id).single();
    expect(data?.account_id).toBe(account_id);
    const { data: opp } = await client.from('opportunities').select('last_activity_at').eq('id', opportunity_id).single();
    expect(opp?.last_activity_at).not.toBeNull();
  });

  it('Tareas: cada vendedor ve las suyas; completar fija la fecha de cierre', async () => {
    const c1 = users['sales-1'].client;
    const { data: t } = await c1
      .from('tasks')
      .insert({ company_id: companyAId, title: 'Llamar a Ana', due_date: '2026-12-08', assigned_to: users['sales-1'].id })
      .select('id')
      .single();
    const { data: other } = await users['sales-2'].client.from('tasks').select('id').eq('id', t!.id);
    expect(other).toHaveLength(0);

    const { error: assignErr } = await c1
      .from('tasks')
      .insert({ company_id: companyAId, title: 'Ajena', due_date: '2026-12-08', assigned_to: users['sales-2'].id });
    expect(assignErr).not.toBeNull();

    await c1.from('tasks').update({ status: 'done' }).eq('id', t!.id);
    const { data: done } = await c1.from('tasks').select('status, completed_at').eq('id', t!.id).single();
    expect(done?.status).toBe('done');
    expect(done?.completed_at).not.toBeNull();
  });

  it('Otra empresa no ve actividades ni tareas', async () => {
    const client = users['admin-b'].client;
    const { data: acts } = await client.from('activities').select('company_id');
    const { data: tasks } = await client.from('tasks').select('company_id');
    expect(acts?.every((r) => r.company_id === companyBId)).toBe(true);
    expect(tasks?.every((r) => r.company_id === companyBId)).toBe(true);
    expect((acts?.length ?? 0) + (tasks?.length ?? 0)).toBe(0);
  });
});
