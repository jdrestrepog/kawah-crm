import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);
const PASSWORD = 'TestPass123!';

describe.skipIf(!hasEnv)('Entrega 2b — Plataforma: superadmin, alta de empresas e invitaciones', () => {
  let service: SupabaseClient;
  let superClient: SupabaseClient;
  let tenantAdminClient: SupabaseClient;
  let tenantCompanyId: string;
  const createdUserIds: string[] = [];
  const createdCompanyIds: string[] = [];
  const suffix = Date.now().toString();

  async function signIn(email: string) {
    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error } = await client.auth.signInWithPassword({ email, password: PASSWORD });
    if (error) throw new Error(error.message);
    return client;
  }

  async function createAuthUser(email: string) {
    const { data, error } = await service.auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
    });
    if (error || !data.user) throw new Error(error?.message);
    createdUserIds.push(data.user.id);
    return data.user.id;
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const superEmail = `super-${suffix}@test.local`;
    const superId = await createAuthUser(superEmail);
    await service
      .from('platform_admins')
      .insert({ user_id: superId, full_name: 'Super', email: superEmail });
    superClient = await signIn(superEmail);
  });

  afterAll(async () => {
    for (const id of createdCompanyIds) await service.from('companies').delete().eq('id', id);
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
  });

  it('El superadmin crea una empresa con invitación para su administrador', async () => {
    const adminEmail = `tenant-admin-${suffix}@test.local`;
    const { data, error } = await superClient.rpc('platform_create_company', {
      p_name: `Restaurante ${suffix}`,
      p_nit: '900123456',
      p_admin_email: adminEmail,
      p_admin_full_name: 'Admin Restaurante',
    });
    expect(error).toBeNull();
    const result = data as { company_id: string; admin_linked: boolean };
    tenantCompanyId = result.company_id;
    createdCompanyIds.push(tenantCompanyId);
    expect(result.admin_linked).toBe(false);

    // Al registrarse con el correo invitado, el perfil se crea solo
    const adminId = await createAuthUser(adminEmail);
    const { data: profile } = await service
      .from('user_profiles')
      .select('company_id, role')
      .eq('id', adminId)
      .single();
    expect(profile).toEqual({ company_id: tenantCompanyId, role: 'admin' });

    tenantAdminClient = await signIn(adminEmail);
    const { data: stages } = await tenantAdminClient.from('pipeline_stages').select('id');
    expect(stages?.length).toBe(7);
  });

  it('Puede crear varias empresas y verlas todas en el directorio', async () => {
    const { data } = await superClient.rpc('platform_create_company', {
      p_name: `Tienda ${suffix}`,
      p_nit: null,
      p_admin_email: `tienda-${suffix}@test.local`,
      p_admin_full_name: 'Admin Tienda',
    });
    const second = (data as { company_id: string }).company_id;
    createdCompanyIds.push(second);

    const { data: companies } = await superClient.from('companies').select('id');
    expect(companies?.map((c) => c.id)).toEqual(expect.arrayContaining([tenantCompanyId, second]));
  });

  it('El superadmin no ve los registros comerciales de las empresas', async () => {
    const { data: owner } = await service
      .from('user_profiles')
      .select('id')
      .eq('company_id', tenantCompanyId)
      .single();
    await service
      .from('leads')
      .insert({ company_id: tenantCompanyId, owner_id: owner!.id, first_name: 'Privado' });

    const { data: leads } = await superClient.from('leads').select('id');
    const { data: profiles } = await superClient.from('user_profiles').select('id');
    expect(leads).toHaveLength(0);
    expect(profiles).toHaveLength(0);
  });

  it('Un administrador de empresa no puede crear empresas ni ver el directorio', async () => {
    const { error } = await tenantAdminClient.rpc('platform_create_company', {
      p_name: 'Intrusa',
      p_nit: null,
      p_admin_email: `x-${suffix}@test.local`,
      p_admin_full_name: 'X',
    });
    expect(error).not.toBeNull();

    const { data: companies } = await tenantAdminClient.from('companies').select('id');
    expect(companies?.map((c) => c.id)).toEqual([tenantCompanyId]);
  });

  it('Suspender una empresa corta el acceso de sus usuarios', async () => {
    const { error } = await superClient.rpc('platform_set_company_status', {
      p_company_id: tenantCompanyId,
      p_status: 'suspended',
    });
    expect(error).toBeNull();

    const { data: stages } = await tenantAdminClient.from('pipeline_stages').select('id');
    expect(stages).toHaveLength(0);

    await superClient.rpc('platform_set_company_status', {
      p_company_id: tenantCompanyId,
      p_status: 'active',
    });
  });
});
