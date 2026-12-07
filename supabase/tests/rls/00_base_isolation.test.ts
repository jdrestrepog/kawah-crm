import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

describe.skipIf(!hasEnv)('Entrega 1 — Aislamiento multiempresa y RLS base', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  let teamAId: string;
  let teamBId: string;
  const createdUserIds: string[] = [];

  let adminAClient: SupabaseClient;
  let salesAClient: SupabaseClient;
  let adminBClient: SupabaseClient;

  async function createTestUser(
    email: string,
    password: string,
    companyId: string,
    role: 'admin' | 'manager' | 'sales' | 'support',
    fullName: string,
  ) {
    const { data: authData, error: authError } = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (authError || !authData.user) {
      throw new Error(`Error creando usuario ${email}: ${authError?.message}`);
    }
    createdUserIds.push(authData.user.id);

    const { error: profileError } = await service.from('user_profiles').insert({
      id: authData.user.id,
      company_id: companyId,
      full_name: fullName,
      email,
      role,
    });
    if (profileError) {
      throw new Error(`Error creando perfil ${email}: ${profileError.message}`);
    }

    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: signInError } = await client.auth.signInWithPassword({ email, password });
    if (signInError) {
      throw new Error(`Error autenticando ${email}: ${signInError.message}`);
    }

    return { userId: authData.user.id, client };
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const suffix = Date.now().toString();

    const { data: compA, error: errA } = await service
      .from('companies')
      .insert({ name: `Empresa A ${suffix}`, nit: `9001${suffix.slice(-5)}` })
      .select('id')
      .single();
    if (errA || !compA) throw errA;
    companyAId = compA.id;

    const { data: compB, error: errB } = await service
      .from('companies')
      .insert({ name: `Empresa B ${suffix}`, nit: `9002${suffix.slice(-5)}` })
      .select('id')
      .single();
    if (errB || !compB) throw errB;
    companyBId = compB.id;

    const adminA = await createTestUser(
      `admin-a-${suffix}@test.local`,
      'TestPass123!',
      companyAId,
      'admin',
      'Admin A',
    );
    adminAClient = adminA.client;

    const salesA = await createTestUser(
      `sales-a-${suffix}@test.local`,
      'TestPass123!',
      companyAId,
      'sales',
      'Vendedor A',
    );
    salesAClient = salesA.client;

    const adminB = await createTestUser(
      `admin-b-${suffix}@test.local`,
      'TestPass123!',
      companyBId,
      'admin',
      'Admin B',
    );
    adminBClient = adminB.client;

    const { data: tA } = await service
      .from('teams')
      .insert({ company_id: companyAId, name: 'Equipo Comercial A' })
      .select('id')
      .single();
    teamAId = tA!.id;

    const { data: tB } = await service
      .from('teams')
      .insert({ company_id: companyBId, name: 'Equipo Comercial B' })
      .select('id')
      .single();
    teamBId = tB!.id;
  });

  afterAll(async () => {
    for (const userId of createdUserIds) {
      await service.auth.admin.deleteUser(userId);
    }
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
  });

  it('Admin A solo ve su propia empresa y nunca la Empresa B', async () => {
    const { data, error } = await adminAClient.from('companies').select('id, name');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data?.[0].id).toBe(companyAId);
  });

  it('Admin A solo ve perfiles de Empresa A y nunca los de Empresa B', async () => {
    const { data, error } = await adminAClient.from('user_profiles').select('id, company_id');
    expect(error).toBeNull();
    expect(data?.every((row) => row.company_id === companyAId)).toBe(true);
    expect(data?.length).toBeGreaterThanOrEqual(2);
  });

  it('Admin B solo ve equipos de Empresa B y nunca los de Empresa A', async () => {
    const { data, error } = await adminBClient.from('teams').select('id, company_id');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data?.[0].id).toBe(teamBId);
  });

  it('Admin A no puede crear un equipo en Empresa B', async () => {
    const { error } = await adminAClient
      .from('teams')
      .insert({ company_id: companyBId, name: 'Intruso' });
    expect(error).not.toBeNull();
  });

  it('Vendedor A puede leer equipos de su empresa pero no puede crear equipos', async () => {
    const { data: readData, error: readError } = await salesAClient.from('teams').select('id');
    expect(readError).toBeNull();
    expect(readData?.map((t) => t.id)).toContain(teamAId);

    const { error: insertError } = await salesAClient
      .from('teams')
      .insert({ company_id: companyAId, name: 'No autorizado' });
    expect(insertError).not.toBeNull();
  });

  it('No permite agregar un usuario de Empresa A a un equipo de Empresa B', async () => {
    const { data: profilesA } = await service
      .from('user_profiles')
      .select('id')
      .eq('company_id', companyAId)
      .limit(1);

    const { error } = await service.from('team_members').insert({
      company_id: companyBId,
      team_id: teamBId,
      user_id: profilesA![0].id,
    });
    expect(error).not.toBeNull();
  });
});
