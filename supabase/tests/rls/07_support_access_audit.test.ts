import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

describe.skipIf(!hasEnv)('Entrega 7 — Acceso temporal y auditado de soporte Kawah (RF-21, RF-22)', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  const createdUserIds: string[] = [];

  let superAdminClient: SupabaseClient;
  let adminAClient: SupabaseClient;
  let salesAClient: SupabaseClient;
  let adminBClient: SupabaseClient;

  async function createAuthUser(email: string) {
    const password = 'TestPass123!';
    const { data, error } = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) throw error;
    createdUserIds.push(data.user.id);

    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: signInErr } = await client.auth.signInWithPassword({ email, password });
    if (signInErr) throw signInErr;
    return { userId: data.user.id, client };
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const suffix = Date.now().toString();
    const { data: compA } = await service
      .from('companies')
      .insert({ name: `Audit A ${suffix}` })
      .select('id')
      .single();
    const { data: compB } = await service
      .from('companies')
      .insert({ name: `Audit B ${suffix}` })
      .select('id')
      .single();
    companyAId = compA!.id;
    companyBId = compB!.id;

    const superAdmin = await createAuthUser(`super-${suffix}@test.local`);
    await service.from('platform_admins').insert({
      user_id: superAdmin.userId,
      full_name: 'Super Kawah',
      email: `super-${suffix}@test.local`,
    });
    superAdminClient = superAdmin.client;

    const adminA = await createAuthUser(`audit-admin-a-${suffix}@test.local`);
    await service.from('user_profiles').insert({
      id: adminA.userId,
      company_id: companyAId,
      full_name: 'Admin A',
      email: `audit-admin-a-${suffix}@test.local`,
      role: 'admin',
    });
    adminAClient = adminA.client;

    const salesA = await createAuthUser(`audit-sales-a-${suffix}@test.local`);
    await service.from('user_profiles').insert({
      id: salesA.userId,
      company_id: companyAId,
      full_name: 'Sales A',
      email: `audit-sales-a-${suffix}@test.local`,
      role: 'sales',
    });
    salesAClient = salesA.client;

    const adminB = await createAuthUser(`audit-admin-b-${suffix}@test.local`);
    await service.from('user_profiles').insert({
      id: adminB.userId,
      company_id: companyBId,
      full_name: 'Admin B',
      email: `audit-admin-b-${suffix}@test.local`,
      role: 'admin',
    });
    adminBClient = adminB.client;
  });

  afterAll(async () => {
    for (const id of createdUserIds) {
      await service.auth.admin.deleteUser(id);
    }
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
  });

  it('Superadmin solicita acceso a Empresa A; solo Admin A la ve y puede autorizar/revocar', async () => {
    const { data: logId, error: reqErr } = await superAdminClient.rpc('request_support_access', {
      p_company_id: companyAId,
      p_reason: 'Revisar configuración de pipeline reportada en ticket #12',
      p_scope: 'solo lectura de configuración',
      p_duration_minutes: 60,
      p_access_mode: 'read_only',
      p_is_emergency: false,
    });
    expect(reqErr).toBeNull();
    expect(logId).toBeTruthy();

    // Admin B no ve la solicitud de Empresa A y no puede decidirla
    const { data: logsB } = await adminBClient.from('platform_support_access_logs').select('id');
    expect(logsB).toHaveLength(0);

    const { error: crossDecisionErr } = await adminBClient.rpc('decide_support_access', {
      p_log_id: logId,
      p_decision: 'approved',
    });
    expect(crossDecisionErr).not.toBeNull();

    // Vendedor A tampoco ve ni decide
    const { data: logsSales } = await salesAClient.from('platform_support_access_logs').select('id');
    expect(logsSales).toHaveLength(0);

    // Admin A aprueba y luego revoca
    const { error: approveErr } = await adminAClient.rpc('decide_support_access', {
      p_log_id: logId,
      p_decision: 'approved',
    });
    expect(approveErr).toBeNull();

    const { error: revokeErr } = await adminAClient.rpc('decide_support_access', {
      p_log_id: logId,
      p_decision: 'revoked',
    });
    expect(revokeErr).toBeNull();
  });

  it('Excepción urgente nace aprobada y con notified_at registrado (RF-22)', async () => {
    const { data: logId, error } = await superAdminClient.rpc('request_support_access', {
      p_company_id: companyAId,
      p_reason: 'Incidente crítico de acceso bloqueado reportado por teléfono',
      p_scope: 'verificación de usuarios',
      p_duration_minutes: 30,
      p_access_mode: 'read_only',
      p_is_emergency: true,
    });
    expect(error).toBeNull();

    const { data: row } = await adminAClient
      .from('platform_support_access_logs')
      .select('status, is_emergency, notified_at')
      .eq('id', logId)
      .single();

    expect(row?.status).toBe('approved');
    expect(row?.is_emergency).toBe(true);
    expect(row?.notified_at).not.toBeNull();
  });
});
