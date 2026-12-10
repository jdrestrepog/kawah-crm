import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

describe.skipIf(!hasEnv)('Entrega 6 — Importación/Exportación CSV y aislamiento RLS', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  const createdUserIds: string[] = [];

  let adminAClient: SupabaseClient;
  let managerNoExportClient: SupabaseClient;
  let managerWithExportClient: SupabaseClient;
  let salesAClient: SupabaseClient;
  let supportAClient: SupabaseClient;
  let adminBClient: SupabaseClient;

  async function createTestUser(
    email: string,
    companyId: string,
    role: 'admin' | 'manager' | 'sales' | 'support',
    fullName: string,
    canExport = false,
  ) {
    const password = 'TestPass123!';
    const { data: authData, error: authError } = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (authError || !authData.user) throw authError;
    createdUserIds.push(authData.user.id);

    const { error: profileError } = await service.from('user_profiles').insert({
      id: authData.user.id,
      company_id: companyId,
      full_name: fullName,
      email,
      role,
      can_export: canExport,
    });
    if (profileError) throw profileError;

    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: signInError } = await client.auth.signInWithPassword({ email, password });
    if (signInError) throw signInError;

    return { userId: authData.user.id, client };
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const suffix = Date.now().toString();
    const { data: compA } = await service
      .from('companies')
      .insert({ name: `CSV A ${suffix}` })
      .select('id')
      .single();
    const { data: compB } = await service
      .from('companies')
      .insert({ name: `CSV B ${suffix}` })
      .select('id')
      .single();

    companyAId = compA!.id;
    companyBId = compB!.id;

    const adminA = await createTestUser(`csv-admin-a-${suffix}@test.local`, companyAId, 'admin', 'Admin A');
    const mgrNo = await createTestUser(`csv-mgr-no-${suffix}@test.local`, companyAId, 'manager', 'Mgr No', false);
    const mgrYes = await createTestUser(`csv-mgr-yes-${suffix}@test.local`, companyAId, 'manager', 'Mgr Yes', true);
    const salesA = await createTestUser(`csv-sales-a-${suffix}@test.local`, companyAId, 'sales', 'Sales A');
    const supportA = await createTestUser(`csv-support-a-${suffix}@test.local`, companyAId, 'support', 'Support A');
    const adminB = await createTestUser(`csv-admin-b-${suffix}@test.local`, companyBId, 'admin', 'Admin B');

    adminAClient = adminA.client;
    managerNoExportClient = mgrNo.client;
    managerWithExportClient = mgrYes.client;
    salesAClient = salesA.client;
    supportAClient = supportA.client;
    adminBClient = adminB.client;

    await service.from('leads').insert([
      {
        company_id: companyAId,
        owner_id: adminA.userId,
        first_name: 'LeadEmpresaA',
        email: `leada-${suffix}@mail.com`,
        document: '900111222',
      },
      {
        company_id: companyBId,
        owner_id: adminB.userId,
        first_name: 'LeadEmpresaB',
        email: `leadb-${suffix}@mail.com`,
        document: '900333444',
      },
    ]);
  });

  afterAll(async () => {
    for (const id of createdUserIds) {
      await service.auth.admin.deleteUser(id);
    }
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
  });

  it('Admin A exporta solo leads de Empresa A', async () => {
    const { data, error } = await adminAClient.rpc('export_leads_csv');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data?.[0].first_name).toBe('LeadEmpresaA');
  });

  it('Gerente sin permiso can_export es rechazado al exportar', async () => {
    const { error } = await managerNoExportClient.rpc('export_leads_csv');
    expect(error).not.toBeNull();
  });

  it('Gerente con permiso can_export puede exportar solo su empresa', async () => {
    const { data, error } = await managerWithExportClient.rpc('export_leads_csv');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data?.[0].first_name).toBe('LeadEmpresaA');
  });

  it('Vendedor y soporte son rechazados al exportar', async () => {
    const salesRes = await salesAClient.rpc('export_leads_csv');
    expect(salesRes.error).not.toBeNull();

    const supportRes = await supportAClient.rpc('export_leads_csv');
    expect(supportRes.error).not.toBeNull();
  });

  it('check_csv_duplicates nunca filtra duplicados de otra empresa', async () => {
    const { data, error } = await adminAClient.rpc('check_csv_duplicates', {
      p_entity: 'leads',
      p_documents: ['900111222', '900333444'],
      p_phones: [],
      p_emails: [],
    });
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data?.[0].normalized_value).toBe('900111222');

    const { data: dataB } = await adminBClient.rpc('check_csv_duplicates', {
      p_entity: 'leads',
      p_documents: ['900111222', '900333444'],
      p_phones: [],
      p_emails: [],
    });
    expect(dataB).toHaveLength(1);
    expect(dataB?.[0].normalized_value).toBe('900333444');
  });
});
