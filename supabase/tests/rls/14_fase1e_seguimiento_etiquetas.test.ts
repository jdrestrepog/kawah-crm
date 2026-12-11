import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

type Role = 'admin' | 'sales' | 'assistant';
type Reminder = { kind: string; lead_id: string | null; opportunity_id: string | null };

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

describe.skipIf(!hasEnv)('Entrega 1E — Seguimiento en Hoy y etiquetas (RLS)', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  const createdUserIds: string[] = [];
  const users: Record<string, { userId: string; client: SupabaseClient }> = {};
  let waitingLeadId: string;
  let quoteOppId: string;
  let wonOppId: string;

  async function createUser(key: string, companyId: string, role: Role, suffix: string) {
    const email = `f1e-${key}-${suffix}@test.local`;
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

  async function stage(name: string) {
    const { data, error } = await service
      .from('pipeline_stages')
      .select('id, pipeline_id')
      .eq('company_id', companyAId)
      .eq('name', name)
      .single();
    if (error) throw error;
    return data;
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const suffix = Date.now().toString();
    const { data: compA } = await service
      .from('companies')
      .insert({ name: `1E A ${suffix}` })
      .select('id')
      .single();
    const { data: compB } = await service
      .from('companies')
      .insert({ name: `1E B ${suffix}` })
      .select('id')
      .single();
    companyAId = compA!.id;
    companyBId = compB!.id;

    await createUser('adminA', companyAId, 'admin', suffix);
    await createUser('salesA', companyAId, 'sales', suffix);
    await createUser('assistantA', companyAId, 'assistant', suffix);
    await createUser('adminB', companyBId, 'admin', suffix);

    // Lead entrante creado hace 7 días, sin primer contacto
    const { data: lead, error: leadError } = await service
      .from('leads')
      .insert({
        company_id: companyAId,
        owner_id: users.salesA.userId,
        first_name: 'Esperando',
        phone: '3001234567',
        is_inbound: true,
        created_at: daysAgo(7),
      })
      .select('id')
      .single();
    if (leadError) throw leadError;
    waitingLeadId = lead.id;

    const { data: account } = await service
      .from('accounts')
      .insert({
        company_id: companyAId,
        name: 'Cuenta A',
        owner_id: users.salesA.userId,
        phone: '3005556677',
      })
      .select('id')
      .single();

    const proposal = await stage('Propuesta');
    const { data: quote, error: quoteError } = await service
      .from('opportunities')
      .insert({
        company_id: companyAId,
        account_id: account!.id,
        name: 'Propuesta A',
        pipeline_id: proposal.pipeline_id,
        stage_id: proposal.id,
        owner_id: users.salesA.userId,
      })
      .select('id')
      .single();
    if (quoteError) throw quoteError;
    quoteOppId = quote.id;
    await service
      .from('opportunities')
      .update({ stage_changed_at: daysAgo(5) })
      .eq('id', quoteOppId);

    const { data: wonStage } = await service
      .from('pipeline_stages')
      .select('id, pipeline_id')
      .eq('company_id', companyAId)
      .eq('kind', 'won')
      .single();
    const { data: won, error: wonError } = await service
      .from('opportunities')
      .insert({
        company_id: companyAId,
        account_id: account!.id,
        name: 'Ganada A',
        pipeline_id: wonStage!.pipeline_id,
        stage_id: wonStage!.id,
        owner_id: users.salesA.userId,
      })
      .select('id')
      .single();
    if (wonError) throw wonError;
    wonOppId = won.id;
  });

  afterAll(async () => {
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
  });

  it('Cada empresa trae los tres seguimientos con plantilla y la etapa de propuesta', async () => {
    const { data } = await users.adminA.client
      .from('automations')
      .select('kind, enabled, template_id, params')
      .in('kind', ['lead_no_contact', 'quote_no_reply', 'welcome']);
    expect(data).toHaveLength(3);
    expect(data?.every((a) => a.enabled && a.template_id)).toBe(true);
    const quote = data?.find((a) => a.kind === 'quote_no_reply');
    expect((quote?.params as { stage_id?: string }).stage_id).toBe((await stage('Propuesta')).id);
  });

  it('"Hoy" del vendedor muestra lead esperando, propuesta sin respuesta y bienvenida', async () => {
    const { data, error } = await users.salesA.client.rpc('today_reminders', { p_scope: 'mine' });
    expect(error).toBeNull();
    const rows = (data ?? []) as Reminder[];
    expect(rows.find((r) => r.kind === 'lead_no_contact')?.lead_id).toBe(waitingLeadId);
    expect(rows.find((r) => r.kind === 'quote_no_reply')?.opportunity_id).toBe(quoteOppId);
    expect(rows.find((r) => r.kind === 'welcome')?.opportunity_id).toBe(wonOppId);
  });

  it('Escribir por WhatsApp saca la bienvenida y la propuesta de la lista', async () => {
    for (const id of [quoteOppId, wonOppId]) {
      const { error } = await users.salesA.client.rpc('register_whatsapp_send', {
        p_body: 'Hola',
        p_is_marketing: false,
        p_opportunity_id: id,
      });
      expect(error).toBeNull();
    }
    const { data } = await users.salesA.client.rpc('today_reminders', { p_scope: 'mine' });
    const rows = (data ?? []) as Reminder[];
    expect(rows.some((r) => r.kind === 'welcome')).toBe(false);
    // La propuesta tuvo actividad hoy: ya no cumple "N días sin actividad"
    expect(rows.some((r) => r.kind === 'quote_no_reply')).toBe(false);
  });

  it('Las etiquetas se normalizan y filtran segmentos', async () => {
    const { data: lead, error } = await users.salesA.client
      .from('leads')
      .update({ tags: ['  VIP ', 'vip', 'Feria 2026', ''] })
      .eq('id', waitingLeadId)
      .select('tags')
      .single();
    expect(error).toBeNull();
    expect(lead?.tags).toEqual(['feria 2026', 'vip']);

    const { data: tooMany } = await users.salesA.client
      .from('leads')
      .update({ tags: Array.from({ length: 11 }, (_, i) => `t${i}`) })
      .eq('id', waitingLeadId)
      .select('id');
    expect(tooMany ?? []).toHaveLength(0);

    const { data: preview } = await users.adminA.client.rpc('segment_preview', {
      p_entity: 'lead',
      p_filters: { tags: ['VIP'] },
    });
    expect(preview?.[0]).toMatchObject({ total: 1 });

    const { data: tags } = await users.assistantA.client.rpc('company_tags');
    expect(tags).toEqual(
      expect.arrayContaining([expect.objectContaining({ tag: 'vip', uses: 1 })]),
    );
  });

  it('Aislamiento: la empresa B no ve recordatorios ni etiquetas de A', async () => {
    const b = users.adminB.client;
    const { data: reminders } = await b.rpc('today_reminders', { p_scope: 'team' });
    expect(reminders).toHaveLength(0);
    const { data: tags } = await b.rpc('company_tags');
    expect(tags).toHaveLength(0);
    const { data: preview } = await b.rpc('segment_preview', {
      p_entity: 'lead',
      p_filters: { tags: ['vip'] },
    });
    expect(preview?.[0]).toMatchObject({ total: 0 });
  });
});
