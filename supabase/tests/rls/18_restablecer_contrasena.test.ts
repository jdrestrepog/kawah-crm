import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

type Role = 'admin' | 'sales';

function anon() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

describe.skipIf(!hasEnv)('Restablecer contraseña con enlace (RLS, migración 23)', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  const createdUserIds: string[] = [];
  const users: Record<string, { userId: string; client: SupabaseClient }> = {};
  const suffix = Date.now().toString();

  async function createUser(key: string, companyId: string, role: Role) {
    const email = `f23-${key}-${suffix}@test.local`;
    const password = 'TestPass123!';
    const { data, error } = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) throw error;
    createdUserIds.push(data.user.id);
    const { error: profileError } = await service.from('user_profiles').insert({
      id: data.user.id,
      company_id: companyId,
      full_name: key,
      email,
      role,
    });
    if (profileError) throw profileError;
    const client = anon();
    await client.auth.signInWithPassword({ email, password });
    users[key] = { userId: data.user.id, client };
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: compA } = await service
      .from('companies')
      .insert({ name: `Pwd A ${suffix}` })
      .select('id')
      .single();
    const { data: compB } = await service
      .from('companies')
      .insert({ name: `Pwd B ${suffix}` })
      .select('id')
      .single();
    companyAId = compA!.id;
    companyBId = compB!.id;
    await createUser('adminA', companyAId, 'admin');
    await createUser('salesA', companyAId, 'sales');
    await createUser('adminB', companyBId, 'admin');
  });

  afterAll(async () => {
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
  });

  it('Solo el administrador de la empresa genera el enlace, y no para sí mismo', async () => {
    const { error: salesError } = await users.salesA.client.rpc('create_password_reset_link', {
      p_user_id: users.adminA.userId,
    });
    expect(salesError).not.toBeNull();

    const { error: selfError } = await users.adminA.client.rpc('create_password_reset_link', {
      p_user_id: users.adminA.userId,
    });
    expect(selfError).not.toBeNull();

    const { error: otherCompany } = await users.adminB.client.rpc('create_password_reset_link', {
      p_user_id: users.salesA.userId,
    });
    expect(otherCompany).not.toBeNull();
  });

  it('El enlace se ve sin sesión, se usa una vez y uno nuevo anula el anterior', async () => {
    const { data: first } = await users.adminA.client.rpc('create_password_reset_link', {
      p_user_id: users.salesA.userId,
    });
    const { data: second } = await users.adminA.client.rpc('create_password_reset_link', {
      p_user_id: users.salesA.userId,
    });
    const firstToken = (first as { token: string }).token;
    const token = (second as { token: string }).token;

    const { data: old } = await anon().rpc('password_reset_preview', { p_token: firstToken });
    expect(old ?? []).toHaveLength(0);

    const { data: preview } = await anon().rpc('password_reset_preview', { p_token: token });
    expect(preview?.[0]).toMatchObject({ full_name: 'salesA', status: 'valid' });

    // consume_password_reset_link es solo para la llave de servicio
    const { error: clientError } = await users.adminA.client.rpc('consume_password_reset_link', {
      p_token: token,
    });
    expect(clientError).not.toBeNull();

    const { data: userId, error } = await service.rpc('consume_password_reset_link', {
      p_token: token,
    });
    expect(error).toBeNull();
    expect(userId).toBe(users.salesA.userId);

    const { error: reuse } = await service.rpc('consume_password_reset_link', { p_token: token });
    expect(reuse).not.toBeNull();
  });

  it('Aislamiento: la empresa B no ve los enlaces de A', async () => {
    const { data } = await users.adminB.client.from('password_reset_links').select('company_id');
    expect((data ?? []).every((r) => r.company_id === companyBId)).toBe(true);
    const { data: own } = await users.adminA.client.from('password_reset_links').select('id');
    expect((own ?? []).length).toBeGreaterThan(0);
  });
});
