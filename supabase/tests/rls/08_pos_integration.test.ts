import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

describe.skipIf(!hasEnv)('Entrega 8 — Integración POS (conexiones, vínculos y compras) y RLS', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  let accountAId: string;
  const createdUserIds: string[] = [];

  let adminAClient: SupabaseClient;
  let salesAClient: SupabaseClient;
  let adminBClient: SupabaseClient;

  async function createUser(email: string, companyId: string, role: 'admin' | 'sales') {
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
    const { data: compA } = await service.from('companies').insert({ name: `POS A ${suffix}` }).select('id').single();
    const { data: compB } = await service.from('companies').insert({ name: `POS B ${suffix}` }).select('id').single();
    companyAId = compA!.id;
    companyBId = compB!.id;

    const adminA = await createUser(`pos-admin-a-${suffix}@test.local`, companyAId, 'admin');
    const salesA = await createUser(`pos-sales-a-${suffix}@test.local`, companyAId, 'sales');
    const adminB = await createUser(`pos-admin-b-${suffix}@test.local`, companyBId, 'admin');

    adminAClient = adminA.client;
    salesAClient = salesA.client;
    adminBClient = adminB.client;

    const { data: accA } = await service
      .from('accounts')
      .insert({ company_id: companyAId, owner_id: adminA.userId, name: 'Cliente POS A' })
      .select('id')
      .single();
    accountAId = accA!.id;

    await service.from('pos_purchases').insert({
      company_id: companyAId,
      account_id: accountAId,
      source_system: 'kawahpos',
      external_sale_id: `sale-${suffix}`,
      sale_number: 'FV-1',
      purchased_at: new Date().toISOString(),
      total_cop: 120000,
      status: 'confirmed',
    });
  });

  afterAll(async () => {
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
  });

  it('Admin A crea conexión POS y solo Empresa A la ve; Vendedor A no puede crear', async () => {
    const { data, error } = await adminAClient.rpc('create_pos_connection', {
      p_source_system: 'kawahpos',
      p_label: 'KawahPOS Principal',
    });
    expect(error).toBeNull();
    expect(data?.[0].signing_secret).toMatch(/^kwh_/);

    const { data: connsB } = await adminBClient.from('pos_connections').select('id');
    expect(connsB).toHaveLength(0);

    const { error: salesErr } = await salesAClient.rpc('create_pos_connection', {
      p_source_system: 'kawahpos',
      p_label: 'No autorizado',
    });
    expect(salesErr).not.toBeNull();
  });

  it('Compras POS están estrictamente aisladas por empresa', async () => {
    const { data: purchasesA } = await adminAClient.from('pos_purchases').select('id, total_cop');
    expect(purchasesA).toHaveLength(1);
    expect(purchasesA?.[0].total_cop).toBe(120000);

    const { data: purchasesB } = await adminBClient.from('pos_purchases').select('id');
    expect(purchasesB).toHaveLength(0);
  });
});
