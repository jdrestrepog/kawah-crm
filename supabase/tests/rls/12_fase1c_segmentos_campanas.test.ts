import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

type Role = 'admin' | 'manager' | 'sales' | 'support' | 'assistant';

describe.skipIf(!hasEnv)('Entrega 1C — Segmentos, campañas y cola uno a uno (RLS)', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  const createdUserIds: string[] = [];

  const users: Record<string, { userId: string; client: SupabaseClient }> = {};

  let templateId: string;
  let segmentId: string;
  let campaignId: string;
  let leadOkId: string;
  let leadNoConsentId: string;
  let leadDeniedId: string;
  let leadNoPhoneId: string;
  let opportunityId: string;

  async function createUser(key: string, companyId: string, role: Role, suffix: string) {
    const email = `f1c-${key}-${suffix}@test.local`;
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

  async function insertLead(firstName: string, phone: string | null) {
    const { data, error } = await service
      .from('leads')
      .insert({
        company_id: companyAId,
        owner_id: users.salesA.userId,
        first_name: firstName,
        phone,
        city: 'Medellín',
      })
      .select('id')
      .single();
    if (error) throw error;
    return data.id as string;
  }

  async function setConsent(leadId: string, status: 'granted' | 'denied') {
    const { error } = await service.from('communication_consents').insert({
      company_id: companyAId,
      subject_type: 'lead',
      subject_id: leadId,
      channel: 'whatsapp',
      status,
      source: 'test',
    });
    if (error) throw error;
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const suffix = Date.now().toString();
    const { data: compA } = await service
      .from('companies')
      .insert({ name: `1C A ${suffix}` })
      .select('id')
      .single();
    const { data: compB } = await service
      .from('companies')
      .insert({ name: `1C B ${suffix}` })
      .select('id')
      .single();
    companyAId = compA!.id;
    companyBId = compB!.id;

    await createUser('adminA', companyAId, 'admin', suffix);
    await createUser('managerA', companyAId, 'manager', suffix);
    await createUser('salesA', companyAId, 'sales', suffix);
    await createUser('sales2A', companyAId, 'sales', suffix);
    await createUser('assistantA', companyAId, 'assistant', suffix);
    await createUser('supportA', companyAId, 'support', suffix);
    await createUser('adminB', companyBId, 'admin', suffix);

    await service.from('company_branding').insert({
      company_id: companyAId,
      trade_name: 'Empresa A',
      whatsapp: '3001112233',
      privacy_policy_url: 'https://example.com/privacidad',
    });

    const { data: tpl, error: tplError } = await service
      .from('message_templates')
      .insert({
        company_id: companyAId,
        channel: 'whatsapp',
        purpose: 'marketing',
        name: 'Promo',
        body: 'Hola {nombre}',
      })
      .select('id')
      .single();
    if (tplError) throw tplError;
    templateId = tpl.id;

    leadOkId = await insertLead('ConPermiso', '3001234567');
    leadNoConsentId = await insertLead('SinPermiso', '3007654321');
    leadDeniedId = await insertLead('NoContactar', '3009999999');
    leadNoPhoneId = await insertLead('SinTelefono', null);
    await setConsent(leadOkId, 'granted');
    await setConsent(leadDeniedId, 'denied');
    await setConsent(leadNoPhoneId, 'granted');

    // Oportunidad para probar la opción A del asistente
    const { data: account } = await service
      .from('accounts')
      .insert({ company_id: companyAId, name: 'Cuenta A', owner_id: users.salesA.userId })
      .select('id')
      .single();
    const { data: stage } = await service
      .from('pipeline_stages')
      .select('id, pipeline_id')
      .eq('company_id', companyAId)
      .eq('kind', 'open')
      .order('position')
      .limit(1)
      .single();
    const { data: opp, error: oppError } = await service
      .from('opportunities')
      .insert({
        company_id: companyAId,
        account_id: account!.id,
        name: 'Opp A',
        pipeline_id: stage!.pipeline_id,
        stage_id: stage!.id,
        owner_id: users.salesA.userId,
      })
      .select('id')
      .single();
    if (oppError) throw oppError;
    opportunityId = opp.id;
  });

  afterAll(async () => {
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
  });

  it('Opción A: el asistente edita leads pero no oportunidades', async () => {
    const assistant = users.assistantA.client;

    const { data: leadRows, error: leadError } = await assistant
      .from('leads')
      .update({ city: 'Bogotá' })
      .eq('id', leadNoPhoneId)
      .select('id');
    expect(leadError).toBeNull();
    expect(leadRows).toHaveLength(1);

    const { data: oppRows } = await assistant
      .from('opportunities')
      .update({ name: 'Cambiada por asistente' })
      .eq('id', opportunityId)
      .select('id');
    expect(oppRows ?? []).toHaveLength(0);

    const { data: visible } = await assistant.from('opportunities').select('id').eq('id', opportunityId);
    expect(visible).toHaveLength(1);
  });

  it('Solo admin y gerente crean segmentos; el vendedor no los ve', async () => {
    const { error: salesError } = await users.salesA.client.from('segments').insert({
      company_id: companyAId,
      name: 'De vendedor',
      entity: 'lead',
    });
    expect(salesError).not.toBeNull();

    const { error: assistantError } = await users.assistantA.client.from('segments').insert({
      company_id: companyAId,
      name: 'De asistente',
      entity: 'lead',
    });
    expect(assistantError).not.toBeNull();

    const { data: seg, error } = await users.managerA.client
      .from('segments')
      .insert({
        company_id: companyAId,
        name: 'Leads de Medellín',
        entity: 'lead',
        filters: { cities: ['medellín'] },
      })
      .select('id')
      .single();
    expect(error).toBeNull();
    segmentId = seg!.id;

    const { data: salesSees } = await users.salesA.client.from('segments').select('id');
    expect(salesSees).toHaveLength(0);
    const { data: assistantSees } = await users.assistantA.client.from('segments').select('id');
    expect(assistantSees).toHaveLength(1);
  });

  it('La vista previa cuenta elegibles y excluidos por motivo', async () => {
    const { data, error } = await users.adminA.client.rpc('segment_preview', {
      p_entity: 'lead',
      p_filters: { cities: ['medellín'] },
    });
    expect(error).toBeNull();
    const row = Array.isArray(data) ? data[0] : data;
    // La ciudad de leadNoPhoneId cambió a Bogotá en la prueba anterior
    expect(row).toMatchObject({ total: 3, eligible: 1, no_phone: 0, no_consent: 1, do_not_contact: 1 });
  });

  it('Activar congela solo a quienes tienen teléfono y autorización', async () => {
    const { data: camp, error } = await users.adminA.client
      .from('campaigns')
      .insert({
        company_id: companyAId,
        name: 'Campaña diciembre',
        template_id: templateId,
        segment_id: segmentId,
        assigned_to: users.salesA.userId,
      })
      .select('id')
      .single();
    expect(error).toBeNull();
    campaignId = camp!.id;

    const { error: salesActivate } = await users.salesA.client.rpc('activate_campaign', {
      p_campaign_id: campaignId,
    });
    expect(salesActivate).not.toBeNull();

    const { data: result, error: activateError } = await users.adminA.client.rpc(
      'activate_campaign',
      { p_campaign_id: campaignId },
    );
    expect(activateError).toBeNull();
    expect(result).toMatchObject({ recipients: 1, no_consent: 1, do_not_contact: 1 });

    const { error: again } = await users.adminA.client.rpc('activate_campaign', {
      p_campaign_id: campaignId,
    });
    expect(again).not.toBeNull();
  });

  it('La cola la ve el responsable, el asistente y la gerencia; no otro vendedor ni soporte', async () => {
    const { data: own } = await users.salesA.client.from('campaign_recipients').select('lead_id');
    expect(own).toEqual([{ lead_id: leadOkId }]);

    const { data: other } = await users.sales2A.client.from('campaign_recipients').select('id');
    expect(other).toHaveLength(0);

    const { data: support } = await users.supportA.client.from('campaigns').select('id');
    expect(support).toHaveLength(0);

    const { data: assistant } = await users.assistantA.client.from('campaign_recipients').select('id');
    expect(assistant).toHaveLength(1);

    // Nadie escribe directo en la cola
    const { error: insertError } = await users.adminA.client.from('campaign_recipients').insert({
      company_id: companyAId,
      campaign_id: campaignId,
      lead_id: leadNoConsentId,
      first_name: 'Forzado',
      phone: '3007654321',
      assigned_to: users.salesA.userId,
    });
    expect(insertError).not.toBeNull();
  });

  it('Enviar registra una actividad publicitaria de la campaña y aplica el tope semanal', async () => {
    const { data: rec } = await users.salesA.client
      .from('campaign_recipients')
      .select('id')
      .eq('lead_id', leadOkId)
      .single();

    const { data: status, error } = await users.salesA.client.rpc('record_campaign_outcome', {
      p_recipient_id: rec!.id,
      p_outcome: 'sent',
      p_body: 'Hola ConPermiso',
    });
    expect(error).toBeNull();
    expect(status).toBe('sent');

    const { data: acts } = await users.salesA.client
      .from('activities')
      .select('type, is_marketing, campaign_id')
      .eq('lead_id', leadOkId);
    expect(acts).toEqual([{ type: 'whatsapp', is_marketing: true, campaign_id: campaignId }]);

    // Un segundo mensaje publicitario en la misma semana se rechaza
    const { error: capError } = await users.salesA.client.rpc('register_whatsapp_send', {
      p_body: 'Otra promo',
      p_is_marketing: true,
      p_lead_id: leadOkId,
    });
    expect(capError?.details).toBe('weekly_cap');

    // Un mensaje transaccional sí se permite
    const { error: txError } = await users.salesA.client.rpc('register_whatsapp_send', {
      p_body: 'Confirmo la cita de mañana',
      p_is_marketing: false,
      p_lead_id: leadOkId,
    });
    expect(txError).toBeNull();

    // Marcar que respondió después del envío
    const { data: responded } = await users.salesA.client.rpc('record_campaign_outcome', {
      p_recipient_id: rec!.id,
      p_outcome: 'responded',
    });
    expect(responded).toBe('responded');
  });

  it('register_whatsapp_send rechaza publicidad sin autorización', async () => {
    const { error } = await users.salesA.client.rpc('register_whatsapp_send', {
      p_body: 'Promo',
      p_is_marketing: true,
      p_lead_id: leadNoConsentId,
    });
    expect(error?.details).toBe('no_consent');
  });

  it('El reporte lo ve la gerencia y no el vendedor', async () => {
    const { data, error } = await users.managerA.client.rpc('campaign_report', {
      p_campaign_id: campaignId,
    });
    expect(error).toBeNull();
    expect(data).toEqual([
      expect.objectContaining({ assigned_to: users.salesA.userId, total: 1, sent: 1, responded: 1 }),
    ]);

    const { data: salesReport } = await users.salesA.client.rpc('campaign_report', {
      p_campaign_id: campaignId,
    });
    expect(salesReport ?? []).toHaveLength(0);
  });

  it('Aislamiento: la empresa B no ve segmentos, campañas, cola ni reporte de A', async () => {
    const b = users.adminB.client;
    const { data: segs } = await b.from('segments').select('id');
    const { data: camps } = await b.from('campaigns').select('id');
    const { data: recs } = await b.from('campaign_recipients').select('id');
    const { data: report } = await b.rpc('campaign_report', { p_campaign_id: campaignId });
    expect(segs).toHaveLength(0);
    expect(camps).toHaveLength(0);
    expect(recs).toHaveLength(0);
    expect(report ?? []).toHaveLength(0);

    const { error: activateError } = await b.rpc('activate_campaign', { p_campaign_id: campaignId });
    expect(activateError).not.toBeNull();

    const { data: recA } = await service
      .from('campaign_recipients')
      .select('id')
      .eq('campaign_id', campaignId)
      .single();
    const { error: outcomeError } = await b.rpc('record_campaign_outcome', {
      p_recipient_id: recA!.id,
      p_outcome: 'skipped',
    });
    expect(outcomeError).not.toBeNull();
  });
});
