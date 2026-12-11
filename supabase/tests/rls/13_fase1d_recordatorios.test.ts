import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

type Role = 'admin' | 'manager' | 'sales' | 'assistant';

/** Fecha de hoy y de mañana en America/Bogota (YYYY-MM-DD). */
function bogotaDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(d);
}

describe.skipIf(!hasEnv)('Entrega 1D — Recordatorios en Hoy (RLS)', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  const createdUserIds: string[] = [];
  const users: Record<string, { userId: string; client: SupabaseClient }> = {};
  let birthdayLeadId: string;

  async function createUser(key: string, companyId: string, role: Role, suffix: string) {
    const email = `f1d-${key}-${suffix}@test.local`;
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

  async function insertLead(firstName: string, ownerId: string, birthday: string | null) {
    const [, month, day] = birthday ? birthday.split('-').map(Number) : [0, null, null];
    const { data, error } = await service
      .from('leads')
      .insert({
        company_id: companyAId,
        owner_id: ownerId,
        first_name: firstName,
        phone: '3001234567',
        birth_month: month,
        birth_day: day,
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
      .insert({ name: `1D A ${suffix}` })
      .select('id')
      .single();
    const { data: compB } = await service
      .from('companies')
      .insert({ name: `1D B ${suffix}` })
      .select('id')
      .single();
    companyAId = compA!.id;
    companyBId = compB!.id;

    await createUser('adminA', companyAId, 'admin', suffix);
    await createUser('salesA', companyAId, 'sales', suffix);
    await createUser('sales2A', companyAId, 'sales', suffix);
    await createUser('assistantA', companyAId, 'assistant', suffix);
    await createUser('adminB', companyBId, 'admin', suffix);

    await service.from('company_branding').insert({
      company_id: companyAId,
      trade_name: 'Empresa A',
      whatsapp: '3001112233',
      privacy_policy_url: 'https://example.com/privacidad',
    });

    const today = bogotaDate(0);
    birthdayLeadId = await insertLead('Cumpleañera', users.salesA.userId, today);
    const noConsentLeadId = await insertLead('SinPermiso', users.salesA.userId, today);
    await insertLead('OtroDia', users.salesA.userId, bogotaDate(40));
    await service.from('communication_consents').insert({
      company_id: companyAId,
      subject_type: 'lead',
      subject_id: birthdayLeadId,
      channel: 'whatsapp',
      status: 'granted',
      source: 'test',
    });
    expect(noConsentLeadId).toBeTruthy();

    await service.from('tasks').insert([
      {
        company_id: companyAId,
        title: 'Demo con Cumpleañera',
        task_type: 'demo',
        due_date: bogotaDate(1),
        due_time: '10:00',
        assigned_to: users.sales2A.userId,
        lead_id: birthdayLeadId,
      },
      {
        company_id: companyAId,
        title: 'Llamada, no es cita',
        task_type: 'call',
        due_date: bogotaDate(1),
        assigned_to: users.sales2A.userId,
        lead_id: birthdayLeadId,
      },
    ]);
  });

  afterAll(async () => {
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
  });

  it('Cada empresa nueva trae plantillas de ejemplo y recordatorios encendidos', async () => {
    const { data } = await users.adminA.client
      .from('automations')
      .select('kind, enabled, template_id')
      .in('kind', ['birthday', 'appointment_reminder'])
      .order('kind');
    expect(data).toHaveLength(2);
    expect(data?.every((a) => a.enabled && a.template_id)).toBe(true);
  });

  it('Una empresa nueva nace con los 7 recordatorios, sin importar el orden de los disparadores', async () => {
    const { data } = await users.adminA.client.from('automations').select('kind');
    expect((data ?? []).map((a) => a.kind).sort()).toEqual([
      'appointment_reminder',
      'birthday',
      'lead_no_contact',
      'quote_no_reply',
      'recommendation',
      'repurchase',
      'welcome',
    ]);
  });

  it('Cumpleaños: solo con autorización y solo del dueño en "mine"', async () => {
    const { data: mine, error } = await users.salesA.client.rpc('today_reminders', {
      p_scope: 'mine',
    });
    expect(error).toBeNull();
    const birthdays = (mine ?? []).filter((r: { kind: string }) => r.kind === 'birthday');
    expect(birthdays).toHaveLength(1);
    expect(birthdays[0]).toMatchObject({
      lead_id: birthdayLeadId,
      sent_today: false,
      block_reason: null,
    });

    const { data: other } = await users.sales2A.client.rpc('today_reminders', { p_scope: 'mine' });
    expect((other ?? []).filter((r: { kind: string }) => r.kind === 'birthday')).toHaveLength(0);
  });

  it('Citas de mañana: solo reuniones y demostraciones del responsable', async () => {
    const { data } = await users.sales2A.client.rpc('today_reminders', { p_scope: 'mine' });
    const appointments = (data ?? []).filter(
      (r: { kind: string }) => r.kind === 'appointment_reminder',
    );
    expect(appointments).toHaveLength(1);
    // La columna se llama "detail" desde la migración 15. El lead es de otro
    // vendedor: por RLS llega sin nombre ni teléfono, pero con la cita.
    expect(appointments[0]).toMatchObject({ detail: 'Demo con Cumpleañera', first_name: null });
  });

  it('Equipo: el asistente ve todo; un vendedor con "team" solo ve lo suyo', async () => {
    const { data: team } = await users.assistantA.client.rpc('today_reminders', {
      p_scope: 'team',
    });
    expect(team).toHaveLength(2);

    const { data: salesTeam } = await users.salesA.client.rpc('today_reminders', {
      p_scope: 'team',
    });
    expect(salesTeam).toHaveLength(1);
  });

  it('Felicitar lo marca como enviado hoy y aplica el tope semanal', async () => {
    const { error } = await users.salesA.client.rpc('register_whatsapp_send', {
      p_body: '¡Feliz cumpleaños!',
      p_is_marketing: true,
      p_lead_id: birthdayLeadId,
    });
    expect(error).toBeNull();
    const { data } = await users.salesA.client.rpc('today_reminders', { p_scope: 'mine' });
    expect(data?.[0]).toMatchObject({ sent_today: true, block_reason: 'weekly_cap' });
  });

  it('Apagar un recordatorio lo oculta; el vendedor no puede cambiar la configuración', async () => {
    const { data: salesUpdate } = await users.salesA.client
      .from('automations')
      .update({ enabled: false })
      .eq('kind', 'birthday')
      .select('kind');
    expect(salesUpdate ?? []).toHaveLength(0);

    const { error } = await users.adminA.client
      .from('automations')
      .update({ enabled: false })
      .eq('kind', 'birthday');
    expect(error).toBeNull();
    const { data } = await users.assistantA.client.rpc('today_reminders', { p_scope: 'team' });
    expect((data ?? []).filter((r: { kind: string }) => r.kind === 'birthday')).toHaveLength(0);
  });

  it('Aislamiento: la empresa B no ve recordatorios ni configuración de A', async () => {
    const b = users.adminB.client;
    const { data: reminders } = await b.rpc('today_reminders', { p_scope: 'team' });
    expect(reminders).toHaveLength(0);
    const { data: config } = await b.from('automations').select('company_id');
    expect(config?.every((a) => a.company_id === companyBId)).toBe(true);
    const { data: updated } = await b
      .from('automations')
      .update({ enabled: false })
      .eq('company_id', companyAId)
      .select('kind');
    expect(updated ?? []).toHaveLength(0);
  });
});
