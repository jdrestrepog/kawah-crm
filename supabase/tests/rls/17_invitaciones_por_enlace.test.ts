import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

type Role = 'admin' | 'sales';

function anonClient() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

describe.skipIf(!hasEnv)('Invitaciones por enlace (RLS, migración 22)', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  const createdUserIds: string[] = [];
  const users: Record<string, { userId: string; client: SupabaseClient }> = {};
  const suffix = Date.now().toString();
  const invitedEmail = `f22-invitado-${suffix}@test.local`;
  let token = '';

  async function createUser(key: string, companyId: string | null, role: Role) {
    const email = `f22-${key}-${suffix}@test.local`;
    const password = 'TestPass123!';
    const { data, error } = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) throw error;
    createdUserIds.push(data.user.id);
    if (companyId) {
      const { error: profileError } = await service.from('user_profiles').insert({
        id: data.user.id,
        company_id: companyId,
        full_name: key,
        email,
        role,
      });
      if (profileError) throw profileError;
    }
    const client = anonClient();
    await client.auth.signInWithPassword({ email, password });
    users[key] = { userId: data.user.id, client };
    return email;
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: compA } = await service
      .from('companies')
      .insert({ name: `Inv A ${suffix}` })
      .select('id')
      .single();
    const { data: compB } = await service
      .from('companies')
      .insert({ name: `Inv B ${suffix}` })
      .select('id')
      .single();
    companyAId = compA!.id;
    companyBId = compB!.id;
    await createUser('adminA', companyAId, 'admin');
    await createUser('salesA', companyAId, 'sales');
    await createUser('adminB', companyBId, 'admin');
  });

  afterAll(async () => {
    const { data } = await service
      .from('user_profiles')
      .select('id')
      .eq('email', invitedEmail);
    for (const row of data ?? []) createdUserIds.push(row.id);
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
  });

  it('Solo el administrador crea invitaciones; se guarda la huella, no el enlace', async () => {
    const { error: salesError } = await users.salesA.client.rpc('create_company_invitation', {
      p_email: invitedEmail,
      p_full_name: 'Invitado',
      p_role: 'sales',
    });
    expect(salesError).not.toBeNull();

    const { data, error } = await users.adminA.client.rpc('create_company_invitation', {
      p_email: invitedEmail.toUpperCase(),
      p_full_name: 'Invitado Uno',
      p_role: 'sales',
    });
    expect(error).toBeNull();
    token = (data as { token: string }).token;
    expect(token).toMatch(/^[0-9a-f]{48}$/);

    const { data: rows } = await service
      .from('company_invitations')
      .select('email, token_hash')
      .eq('company_id', companyAId)
      .eq('email_normalized', invitedEmail);
    expect(rows).toHaveLength(1);
    expect(rows![0].token_hash).not.toBe(token);
  });

  it('No invita a un correo que ya tiene usuario', async () => {
    const { error } = await users.adminA.client.rpc('create_company_invitation', {
      p_email: `f22-salesA-${suffix}@test.local`,
      p_full_name: 'Repetido',
      p_role: 'sales',
    });
    expect(error?.message).toMatch(/ya tiene usuario/);
  });

  it('Un visitante sin sesión ve la invitación solo con el enlace', async () => {
    const anon = anonClient();
    const { data } = await anon.rpc('invitation_preview', { p_token: token });
    expect(data?.[0]).toMatchObject({ email: invitedEmail, role: 'sales', status: 'valid' });

    const { data: wrong } = await anon.rpc('invitation_preview', { p_token: 'f'.repeat(48) });
    expect(wrong ?? []).toHaveLength(0);

    const { data: table } = await anon.from('company_invitations').select('id');
    expect(table ?? []).toHaveLength(0);
  });

  it('Nuevo enlace invalida el anterior', async () => {
    const { data: inv } = await service
      .from('company_invitations')
      .select('id')
      .eq('email_normalized', invitedEmail)
      .single();
    const { data, error } = await users.adminA.client.rpc('renew_company_invitation', {
      p_invitation_id: inv!.id,
    });
    expect(error).toBeNull();
    const old = token;
    token = (data as { token: string }).token;
    const { data: oldPreview } = await anonClient().rpc('invitation_preview', { p_token: old });
    expect(oldPreview ?? []).toHaveLength(0);

    // Otra empresa no puede renovar ni revocar
    const { error: bError } = await users.adminB.client.rpc('renew_company_invitation', {
      p_invitation_id: inv!.id,
    });
    expect(bError).not.toBeNull();
  });

  it('accept_invitation_for_user es solo para la llave de servicio', async () => {
    const { error } = await users.adminA.client.rpc('accept_invitation_for_user', {
      p_token: token,
      p_user_id: users.adminA.userId,
    });
    expect(error).not.toBeNull();
  });

  it('Un usuario sin empresa acepta con su sesión solo si el correo coincide', async () => {
    // Usuario existente con OTRO correo y sin empresa
    await createUser('sinEmpresa', null, 'sales');
    const { error: mismatch } = await users.sinEmpresa.client.rpc('accept_company_invitation', {
      p_token: token,
    });
    expect(mismatch?.message).toMatch(/otro correo/);

    // Cuenta creada como lo hace la Edge Function: confirmada y con el correo invitado
    const { data: created } = await service.auth.admin.createUser({
      email: invitedEmail,
      password: 'TestPass123!',
      email_confirm: true,
    });
    const { data: company, error } = await service.rpc('accept_invitation_for_user', {
      p_token: token,
      p_user_id: created.user!.id,
    });
    expect(error).toBeNull();
    expect(company).toBe(companyAId);

    const { data: profile } = await service
      .from('user_profiles')
      .select('company_id, role')
      .eq('id', created.user!.id)
      .single();
    expect(profile).toMatchObject({ company_id: companyAId, role: 'sales' });

    // El enlace quedó quemado
    const { data: used } = await anonClient().rpc('invitation_preview', { p_token: token });
    expect(used ?? []).toHaveLength(0);
  });

  it('Una invitación revocada no se acepta ni por enlace ni por correo', async () => {
    const email = `f22-revocada-${suffix}@test.local`;
    const { data } = await users.adminA.client.rpc('create_company_invitation', {
      p_email: email,
      p_full_name: 'Revocada',
      p_role: 'sales',
    });
    const { data: inv } = await service
      .from('company_invitations')
      .select('id')
      .eq('email_normalized', email)
      .single();
    const { error } = await users.adminA.client.rpc('revoke_company_invitation', {
      p_invitation_id: inv!.id,
    });
    expect(error).toBeNull();
    const { data: preview } = await anonClient().rpc('invitation_preview', {
      p_token: (data as { token: string }).token,
    });
    expect(preview ?? []).toHaveLength(0);

    // Registrarse con ese correo ya no lo mete en la empresa (disparador de Auth)
    const { data: created } = await service.auth.admin.createUser({
      email,
      password: 'TestPass123!',
      email_confirm: true,
    });
    createdUserIds.push(created.user!.id);
    const { data: profile } = await service
      .from('user_profiles')
      .select('id')
      .eq('id', created.user!.id);
    expect(profile ?? []).toHaveLength(0);
  });

  it('Aislamiento: la empresa B no ve las invitaciones de A', async () => {
    const { data } = await users.adminB.client
      .from('company_invitations')
      .select('company_id');
    expect((data ?? []).every((i) => i.company_id === companyBId)).toBe(true);
  });
});
