import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

type Role = 'admin' | 'sales';

describe.skipIf(!hasEnv)('Entrega 1E — Formulario web de leads (RLS)', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  const createdUserIds: string[] = [];
  const users: Record<string, { userId: string; client: SupabaseClient }> = {};
  let slug: string;

  /** Visitante sin sesión, con una IP propia para el límite por IP. */
  function visitor(ip: string) {
    return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { 'x-forwarded-for': ip } },
    });
  }

  function submission(overrides: Record<string, unknown> = {}) {
    return {
      p_slug: slug,
      p_first_name: 'Visitante',
      p_last_name: 'Web',
      p_phone: '3001234567',
      p_email: 'visitante@example.com',
      p_city: 'Medellín',
      p_message: 'Quiero una demo',
      p_accept_data_policy: true,
      p_accept_marketing_whatsapp: true,
      ...overrides,
    };
  }

  async function createUser(key: string, companyId: string, role: Role, suffix: string) {
    const email = `f1e-form-${key}-${suffix}@test.local`;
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
    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    await client.auth.signInWithPassword({ email, password });
    users[key] = { userId: data.user.id, client };
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const suffix = Date.now().toString();
    const { data: compA } = await service
      .from('companies')
      .insert({ name: `Form A ${suffix}` })
      .select('id')
      .single();
    const { data: compB } = await service
      .from('companies')
      .insert({ name: `Form B ${suffix}` })
      .select('id')
      .single();
    companyAId = compA!.id;
    companyBId = compB!.id;
    await createUser('adminA', companyAId, 'admin', suffix);
    await createUser('salesA', companyAId, 'sales', suffix);
    await createUser('adminB', companyBId, 'admin', suffix);
  });

  afterAll(async () => {
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
  });

  it('Solo admin y gerente crean formularios; el enlace es aleatorio', async () => {
    const { error: salesError } = await users.salesA.client.from('lead_forms').insert({
      company_id: companyAId,
      name: 'Del vendedor',
      title: 'Hola',
      assigned_to: users.salesA.userId,
    });
    expect(salesError).not.toBeNull();

    const { data, error } = await users.adminA.client
      .from('lead_forms')
      .insert({
        company_id: companyAId,
        name: 'Instagram',
        title: 'Pide tu demo',
        assigned_to: users.salesA.userId,
      })
      .select('slug')
      .single();
    expect(error).toBeNull();
    expect(data?.slug).toMatch(/^[0-9a-f]{18}$/);
    slug = data!.slug;
  });

  it('Un visitante sin sesión ve el formulario pero no las tablas', async () => {
    const anon = visitor('203.0.113.1');
    const { data, error } = await anon.rpc('public_lead_form', { p_slug: slug });
    expect(error).toBeNull();
    expect(data?.[0]).toMatchObject({ title: 'Pide tu demo' });

    const { data: forms } = await anon.from('lead_forms').select('id');
    expect(forms ?? []).toHaveLength(0);
    const { error: rpcError } = await anon.rpc('today_reminders', { p_scope: 'team' });
    expect(rpcError).not.toBeNull();
  });

  it('El envío crea un lead entrante del responsable con su autorización', async () => {
    const { data, error } = await visitor('203.0.113.2').rpc('submit_lead_form', submission());
    expect(error).toBeNull();
    expect(data).toBe('ok');

    const { data: leads } = await users.salesA.client
      .from('leads')
      .select('id, source, is_inbound, owner_id, notes')
      .eq('first_name', 'Visitante');
    expect(leads).toHaveLength(1);
    expect(leads?.[0]).toMatchObject({
      source: 'web',
      is_inbound: true,
      owner_id: users.salesA.userId,
      notes: 'Quiero una demo',
    });

    const { data: consent } = await users.salesA.client
      .from('communication_consents')
      .select('status, source')
      .eq('subject_id', leads![0].id)
      .single();
    expect(consent).toMatchObject({ status: 'granted', source: 'web_form' });
  });

  it('Sin autorización de datos no guarda nada; el campo oculto descarta robots', async () => {
    const anon = visitor('203.0.113.3');
    const { error } = await anon.rpc(
      'submit_lead_form',
      submission({ p_first_name: 'SinAutorizar', p_accept_data_policy: false }),
    );
    expect(error).not.toBeNull();

    const { data: bot } = await anon.rpc(
      'submit_lead_form',
      submission({ p_first_name: 'Robot', p_website: 'http://spam.example' }),
    );
    expect(bot).toBe('ok');

    const { data } = await service
      .from('leads')
      .select('id')
      .eq('company_id', companyAId)
      .in('first_name', ['SinAutorizar', 'Robot']);
    expect(data).toHaveLength(0);
  });

  it('Límite: máximo 5 envíos por hora desde la misma IP', async () => {
    const anon = visitor('203.0.113.4');
    for (let i = 0; i < 5; i++) {
      const { error } = await anon.rpc('submit_lead_form', submission({ p_first_name: `Ip${i}` }));
      expect(error).toBeNull();
    }
    const { error } = await anon.rpc('submit_lead_form', submission({ p_first_name: 'Ip6' }));
    expect(error?.message).toMatch(/demasiados envíos/);
  });

  it('Un formulario inactivo no se muestra ni recibe envíos', async () => {
    await users.adminA.client.from('lead_forms').update({ active: false }).eq('slug', slug);
    const anon = visitor('203.0.113.5');
    const { data } = await anon.rpc('public_lead_form', { p_slug: slug });
    expect(data ?? []).toHaveLength(0);
    const { error } = await anon.rpc('submit_lead_form', submission());
    expect(error).not.toBeNull();
  });

  it('Aislamiento: la empresa B no ve formularios ni envíos de A', async () => {
    const b = users.adminB.client;
    const { data: forms } = await b.from('lead_forms').select('id');
    const { data: subs } = await b.from('lead_form_submissions').select('id');
    const { data: stats } = await b.rpc('lead_form_stats');
    expect(forms).toHaveLength(0);
    expect(subs).toHaveLength(0);
    expect(stats).toHaveLength(0);
  });
});
