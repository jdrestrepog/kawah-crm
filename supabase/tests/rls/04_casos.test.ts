import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

type Role = 'admin' | 'manager' | 'sales' | 'support';

describe.skipIf(!hasEnv)('Entrega 4 — Casos de soporte', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  let accountOwnId: string;
  let accountOtherId: string;
  const createdUserIds: string[] = [];
  const users: Record<string, { id: string; client: SupabaseClient }> = {};
  const suffix = Date.now().toString();

  async function createUser(key: string, companyId: string, role: Role) {
    const email = `${key}-${suffix}@test.local`;
    const password = 'TestPass123!';
    const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw new Error(error?.message);
    createdUserIds.push(data.user.id);
    await service.from('user_profiles').insert({ id: data.user.id, company_id: companyId, full_name: key, email, role });
    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    await client.auth.signInWithPassword({ email, password });
    users[key] = { id: data.user.id, client };
  }

  async function newCase(client: SupabaseClient, accountId: string, subject = 'No imprime factura') {
    return client
      .from('cases')
      .insert({ company_id: companyAId, subject, type: 'incident', account_id: accountId })
      .select('id, number, status')
      .single();
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: a } = await service.from('companies').insert({ name: `Casos A ${suffix}` }).select('id').single();
    const { data: b } = await service.from('companies').insert({ name: `Casos B ${suffix}` }).select('id').single();
    companyAId = a!.id;
    companyBId = b!.id;
    await createUser('support', companyAId, 'support');
    await createUser('sales-1', companyAId, 'sales');
    await createUser('sales-2', companyAId, 'sales');
    await createUser('admin-b', companyBId, 'admin');

    const { data: own } = await service
      .from('accounts')
      .insert({ company_id: companyAId, name: 'Cuenta de sales-1', owner_id: users['sales-1'].id })
      .select('id')
      .single();
    const { data: other } = await service
      .from('accounts')
      .insert({ company_id: companyAId, name: 'Cuenta de sales-2', owner_id: users['sales-2'].id })
      .select('id')
      .single();
    accountOwnId = own!.id;
    accountOtherId = other!.id;
  });

  afterAll(async () => {
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
  });

  it('Soporte crea casos con número consecutivo por empresa', async () => {
    const first = await newCase(users['support'].client, accountOwnId);
    const second = await newCase(users['support'].client, accountOtherId);
    expect(first.error).toBeNull();
    expect(second.data!.number).toBe(first.data!.number + 1);
  });

  it('El vendedor ve los casos de sus cuentas, no los de otras, y no puede crear ni editar', async () => {
    const { data: c } = await newCase(users['support'].client, accountOwnId, 'Caso visible');
    const { data: hidden } = await newCase(users['support'].client, accountOtherId, 'Caso oculto');
    const client = users['sales-1'].client;

    const { data: seen } = await client.from('cases').select('id');
    const ids = seen?.map((r) => r.id) ?? [];
    expect(ids).toContain(c!.id);
    expect(ids).not.toContain(hidden!.id);

    const { error: insertErr } = await newCase(client, accountOwnId);
    expect(insertErr).not.toBeNull();

    const { data: updated } = await client.from('cases').update({ status: 'closed' }).eq('id', c!.id).select('id');
    expect(updated).toHaveLength(0);
  });

  it('Resolver fija la fecha; reabrir la limpia', async () => {
    const client = users['support'].client;
    const { data: c } = await newCase(client, accountOwnId);
    await client.from('cases').update({ status: 'resolved', resolution: 'Se reinstaló el driver' }).eq('id', c!.id);
    const { data: resolved } = await client.from('cases').select('resolved_at, first_response_at').eq('id', c!.id).single();
    expect(resolved?.resolved_at).not.toBeNull();
    expect(resolved?.first_response_at).not.toBeNull();

    await client.from('cases').update({ status: 'in_progress' }).eq('id', c!.id);
    const { data: reopened } = await client.from('cases').select('resolved_at').eq('id', c!.id).single();
    expect(reopened?.resolved_at).toBeNull();
  });

  it('Actividad en el caso: queda en la cuenta, marca primera respuesta; el vendedor no puede registrar', async () => {
    const { data: c } = await newCase(users['support'].client, accountOwnId);
    const { error } = await users['support'].client
      .from('activities')
      .insert({ company_id: companyAId, type: 'call', body: 'Llamé al cliente', case_id: c!.id });
    expect(error).toBeNull();

    const { data: act } = await service.from('activities').select('account_id').eq('case_id', c!.id).single();
    expect(act?.account_id).toBe(accountOwnId);
    const { data: kase } = await service.from('cases').select('first_response_at, last_activity_at').eq('id', c!.id).single();
    expect(kase?.first_response_at).not.toBeNull();
    expect(kase?.last_activity_at).not.toBeNull();

    const { error: salesErr } = await users['sales-1'].client
      .from('activities')
      .insert({ company_id: companyAId, type: 'note', body: 'x', case_id: c!.id });
    expect(salesErr).not.toBeNull();
  });

  it('Otra empresa no ve los casos', async () => {
    const { data } = await users['admin-b'].client.from('cases').select('id');
    expect(data).toHaveLength(0);
    const { error } = await users['admin-b'].client
      .from('cases')
      .insert({ company_id: companyAId, subject: 'x', type: 'question', account_id: accountOwnId });
    expect(error).not.toBeNull();
  });
});
