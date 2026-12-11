import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

describe.skipIf(!hasEnv)('Entrega 1A — Rol asistente, plantillas y marca básica (RLS)', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  const createdUserIds: string[] = [];

  let adminAClient: SupabaseClient;
  let managerAClient: SupabaseClient;
  let assistantAClient: SupabaseClient;
  let salesAClient: SupabaseClient;
  let adminBClient: SupabaseClient;
  let salesAUserId: string;
  let leadAId: string;

  async function createUser(
    email: string,
    companyId: string,
    role: 'admin' | 'manager' | 'sales' | 'support' | 'assistant',
  ) {
    const password = 'TestPass123!';
    const { data, error } = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) throw error;
    createdUserIds.push(data.user.id);

    await service.from('user_profiles').insert({
      id: data.user.id,
      company_id: companyId,
      full_name: email,
      email,
      role,
    });

    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    await client.auth.signInWithPassword({ email, password });
    return { userId: data.user.id, client };
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const suffix = Date.now().toString();
    const { data: compA } = await service.from('companies').insert({ name: `1A A ${suffix}` }).select('id').single();
    const { data: compB } = await service.from('companies').insert({ name: `1A B ${suffix}` }).select('id').single();
    companyAId = compA!.id;
    companyBId = compB!.id;

    const adminA = await createUser(`f1a-admin-a-${suffix}@test.local`, companyAId, 'admin');
    const managerA = await createUser(`f1a-mgr-a-${suffix}@test.local`, companyAId, 'manager');
    const assistantA = await createUser(`f1a-asst-a-${suffix}@test.local`, companyAId, 'assistant');
    const salesA = await createUser(`f1a-sales-a-${suffix}@test.local`, companyAId, 'sales');
    const adminB = await createUser(`f1a-admin-b-${suffix}@test.local`, companyBId, 'admin');

    adminAClient = adminA.client;
    managerAClient = managerA.client;
    assistantAClient = assistantA.client;
    salesAClient = salesA.client;
    adminBClient = adminB.client;
    salesAUserId = salesA.userId;

    const { data: leadA } = await service
      .from('leads')
      .insert({ company_id: companyAId, owner_id: salesA.userId, first_name: 'Lead Vendedor A' })
      .select('id')
      .single();
    leadAId = leadA!.id;
  });

  afterAll(async () => {
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
  });

  it('Asistente ve leads de otros vendedores de su empresa y crea tareas asignadas a ellos', async () => {
    const { data: leads } = await assistantAClient.from('leads').select('id');
    expect(leads?.map((l) => l.id)).toContain(leadAId);

    const { error: taskErr } = await assistantAClient.from('tasks').insert({
      company_id: companyAId,
      title: 'Llamar lead',
      due_date: '2026-12-12',
      task_type: 'call',
      assigned_to: salesAUserId,
      lead_id: leadAId,
    });
    expect(taskErr).toBeNull();
  });

  it('Asistente NO puede exportar, ni crear plantillas, ni editar marca', async () => {
    const exp = await assistantAClient.rpc('export_leads_csv');
    expect(exp.error).not.toBeNull();

    const tpl = await assistantAClient.from('message_templates').insert({
      company_id: companyAId,
      channel: 'whatsapp',
      purpose: 'transactional',
      name: 'Intento asistente',
      body: 'Hola {nombre}',
    });
    expect(tpl.error).not.toBeNull();

    const brand = await assistantAClient.from('company_branding').insert({
      company_id: companyAId,
      trade_name: 'No autorizado',
    });
    expect(brand.error).not.toBeNull();
  });

  it('Admin y gerente crean plantillas; solo admin edita marca; Empresa B nunca las ve', async () => {
    const mgrTpl = await managerAClient.from('message_templates').insert({
      company_id: companyAId,
      channel: 'whatsapp',
      purpose: 'transactional',
      name: 'Saludo inicial',
      body: 'Hola {nombre}, soy {vendedor} de {empresa}',
    });
    expect(mgrTpl.error).toBeNull();

    // Vendedor y asistente de A leen la plantilla; Admin B no
    const { data: salesTpls } = await salesAClient.from('message_templates').select('id');
    expect(salesTpls?.length).toBeGreaterThanOrEqual(1);
    // Cada empresa nace con sus plantillas de ejemplo (1D a 1F): B solo ve las suyas
    const { data: bTpls } = await adminBClient
      .from('message_templates')
      .select('company_id, name');
    expect(bTpls?.every((t) => t.company_id === companyBId)).toBe(true);
    expect(bTpls?.some((t) => t.name === 'Saludo inicial')).toBe(false);

    // Solo admin edita marca
    const mgrBrand = await managerAClient.from('company_branding').insert({
      company_id: companyAId,
      trade_name: 'No puede gerente',
    });
    expect(mgrBrand.error).not.toBeNull();

    const adminBrand = await adminAClient.from('company_branding').insert({
      company_id: companyAId,
      trade_name: 'Kawah',
    });
    expect(adminBrand.error).toBeNull();

    const { data: bBrand } = await adminBClient.from('company_branding').select('company_id');
    expect(bBrand).toHaveLength(0);
  });
});
