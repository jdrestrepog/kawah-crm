import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

type Role = 'admin' | 'sales';
type Reminder = {
  kind: string;
  task_id: string | null;
  detail: string | null;
  block_reason: string | null;
};

function bogotaDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(d);
}

describe.skipIf(!hasEnv)('Entrega 1F manual — Recompras y recomendaciones (RLS)', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  const createdUserIds: string[] = [];
  const users: Record<string, { userId: string; client: SupabaseClient }> = {};
  let accountId: string;
  let contactOkId: string;
  let contactNoConsentId: string;

  async function createUser(key: string, companyId: string, role: Role, suffix: string) {
    const email = `f1f-${key}-${suffix}@test.local`;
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

  async function followup(contactId: string, dueOffset: number, repeat: number | null) {
    const { data, error } = await users.salesA.client
      .from('tasks')
      .insert({
        company_id: companyAId,
        title: 'Recompra: tóner',
        task_type: 'repurchase',
        due_date: bogotaDate(dueOffset),
        assigned_to: users.salesA.userId,
        account_id: accountId,
        contact_id: contactId,
        offer: 'Recarga de tóner',
        repeat_every_days: repeat,
      })
      .select('id')
      .single();
    if (error) throw error;
    return data.id as string;
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const suffix = Date.now().toString();
    const { data: compA } = await service
      .from('companies')
      .insert({ name: `1F A ${suffix}` })
      .select('id')
      .single();
    const { data: compB } = await service
      .from('companies')
      .insert({ name: `1F B ${suffix}` })
      .select('id')
      .single();
    companyAId = compA!.id;
    companyBId = compB!.id;
    await createUser('salesA', companyAId, 'sales', suffix);
    await createUser('adminB', companyBId, 'admin', suffix);

    await service.from('company_branding').insert({
      company_id: companyAId,
      trade_name: 'Empresa A',
      whatsapp: '3001112233',
      privacy_policy_url: 'https://example.com/privacidad',
    });

    const { data: account } = await service
      .from('accounts')
      .insert({ company_id: companyAId, name: 'Cliente A', owner_id: users.salesA.userId })
      .select('id')
      .single();
    accountId = account!.id;
    const { data: contacts } = await service
      .from('contacts')
      .insert([
        {
          company_id: companyAId,
          account_id: accountId,
          first_name: 'ConPermiso',
          phone: '3001234567',
        },
        {
          company_id: companyAId,
          account_id: accountId,
          first_name: 'SinPermiso',
          phone: '3007654321',
        },
      ])
      .select('id, first_name');
    contactOkId = contacts!.find((c) => c.first_name === 'ConPermiso')!.id;
    contactNoConsentId = contacts!.find((c) => c.first_name === 'SinPermiso')!.id;
    await service.from('communication_consents').insert({
      company_id: companyAId,
      subject_type: 'contact',
      subject_id: contactOkId,
      channel: 'whatsapp',
      status: 'granted',
      source: 'test',
    });
  });

  afterAll(async () => {
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
  });

  it('Cada empresa trae plantillas de recompra y recomendación', async () => {
    const { data } = await users.salesA.client
      .from('automations')
      .select('kind, template_id')
      .in('kind', ['repurchase', 'recommendation']);
    expect(data).toHaveLength(2);
    expect(data?.every((a) => a.template_id)).toBe(true);
  });

  it('Aparece en "Hoy" el día programado (y vencida), no antes', async () => {
    const dueToday = await followup(contactOkId, 0, 30);
    const overdue = await followup(contactOkId, -3, null);
    const future = await followup(contactOkId, 5, null);

    const { data } = await users.salesA.client.rpc('today_reminders', { p_scope: 'mine' });
    const ids = ((data ?? []) as Reminder[])
      .filter((r) => r.kind === 'repurchase')
      .map((r) => r.task_id);
    expect(ids).toEqual(expect.arrayContaining([dueToday, overdue]));
    expect(ids).not.toContain(future);
  });

  it('Enviar registra WhatsApp publicitario, cierra la tarea y programa la siguiente', async () => {
    const { data: rows } = await users.salesA.client
      .from('tasks')
      .select('id')
      .eq('repeat_every_days', 30)
      .eq('status', 'open');
    const taskId = rows![0].id;

    const { error } = await users.salesA.client.rpc('send_followup', {
      p_task_id: taskId,
      p_body: 'Hola, ya se acerca tu recarga de tóner',
    });
    expect(error).toBeNull();

    const { data: done } = await users.salesA.client
      .from('tasks')
      .select('status')
      .eq('id', taskId)
      .single();
    expect(done?.status).toBe('done');

    const { data: next } = await users.salesA.client
      .from('tasks')
      .select('due_date, offer, contact_id')
      .eq('repeat_every_days', 30)
      .eq('status', 'open')
      .single();
    expect(next).toMatchObject({
      due_date: bogotaDate(30),
      offer: 'Recarga de tóner',
      contact_id: contactOkId,
    });

    const { data: acts } = await users.salesA.client
      .from('activities')
      .select('is_marketing')
      .eq('contact_id', contactOkId);
    expect(acts).toEqual([{ is_marketing: true }]);

    // Mismo contacto, misma semana: el tope publicitario lo bloquea
    const { data: reminders } = await users.salesA.client.rpc('today_reminders', {
      p_scope: 'mine',
    });
    const pending = ((reminders ?? []) as Reminder[]).find((r) => r.kind === 'repurchase');
    expect(pending?.block_reason).toBe('weekly_cap');
  });

  it('Sin autorización de WhatsApp publicitario no se envía', async () => {
    const taskId = await followup(contactNoConsentId, 0, null);
    const { error } = await users.salesA.client.rpc('send_followup', {
      p_task_id: taskId,
      p_body: 'Hola',
    });
    expect(error?.details).toBe('no_consent');
  });

  it('La repetición solo se permite en recompras y recomendaciones', async () => {
    const { error } = await users.salesA.client.from('tasks').insert({
      company_id: companyAId,
      title: 'Llamada',
      task_type: 'call',
      due_date: bogotaDate(1),
      assigned_to: users.salesA.userId,
      account_id: accountId,
      repeat_every_days: 30,
    });
    expect(error).not.toBeNull();
  });

  it('Aislamiento: la empresa B no ve ni envía recompras de A', async () => {
    const b = users.adminB.client;
    const { data: reminders } = await b.rpc('today_reminders', { p_scope: 'team' });
    expect(reminders).toHaveLength(0);
    const { data: taskA } = await service
      .from('tasks')
      .select('id')
      .eq('company_id', companyAId)
      .eq('status', 'open')
      .eq('task_type', 'repurchase')
      .limit(1)
      .single();
    const { error } = await b.rpc('send_followup', { p_task_id: taskA!.id, p_body: 'x' });
    expect(error).not.toBeNull();
  });
});
