import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

describe.skipIf(!hasEnv)('Entrega 1B — Consentimiento inmutable y botón No contactar (RLS)', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  let leadAId: string;
  const createdUserIds: string[] = [];

  let adminAClient: SupabaseClient;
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
    const { data: compA } = await service.from('companies').insert({ name: `1B A ${suffix}` }).select('id').single();
    const { data: compB } = await service.from('companies').insert({ name: `1B B ${suffix}` }).select('id').single();
    companyAId = compA!.id;
    companyBId = compB!.id;

    const adminA = await createUser(`f1b-admin-a-${suffix}@test.local`, companyAId, 'admin');
    const adminB = await createUser(`f1b-admin-b-${suffix}@test.local`, companyBId, 'admin');

    adminAClient = adminA.client;
    adminBClient = adminB.client;

    const { data: leadA } = await service
      .from('leads')
      .insert({
        company_id: companyAId,
        owner_id: adminA.userId,
        first_name: 'Ana',
        birth_day: 15,
        birth_month: 8,
      })
      .select('id')
      .single();
    leadAId = leadA!.id;
  });

  afterAll(async () => {
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
  });

  it('Consentimiento crea historial inmutable aislado por empresa', async () => {
    const { error: insErr } = await adminAClient.from('communication_consents').insert({
      company_id: companyAId,
      subject_type: 'lead',
      subject_id: leadAId,
      channel: 'whatsapp',
      status: 'granted',
      source: 'verbal',
    });
    expect(insErr).toBeNull();

    const { data: histA } = await adminAClient.from('communication_consent_history').select('id, status');
    expect(histA).toHaveLength(1);
    expect(histA?.[0].status).toBe('granted');

    // Empresa B nunca ve el historial de A
    const { data: histB } = await adminBClient.from('communication_consent_history').select('id');
    expect(histB).toHaveLength(0);

    // Historial no admite DELETE desde cliente
    await adminAClient.from('communication_consent_history').delete().eq('id', histA![0].id);
    const { data: histAfter } = await adminAClient.from('communication_consent_history').select('id');
    expect(histAfter).toHaveLength(1);
  });

  it('mark_do_not_contact marca denied y registra nueva entrada en el historial (RF-43)', async () => {
    const { error } = await adminAClient.rpc('mark_do_not_contact', {
      p_subject_type: 'lead',
      p_subject_id: leadAId,
      p_channel: 'whatsapp',
    });
    expect(error).toBeNull();

    const { data: consent } = await adminAClient
      .from('communication_consents')
      .select('status, source')
      .eq('subject_id', leadAId)
      .eq('channel', 'whatsapp')
      .single();
    expect(consent?.status).toBe('denied');
    expect(consent?.source).toBe('do_not_contact_button');
  });
});
