import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const hasEnv = Boolean(SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

type Role = 'admin' | 'manager' | 'sales' | 'support';

describe.skipIf(!hasEnv)('Entrega 2 — Núcleo comercial: aislamiento, visibilidad y reglas', () => {
  let service: SupabaseClient;
  let companyAId: string;
  let companyBId: string;
  let teamAId: string;
  const createdUserIds: string[] = [];
  const users: Record<string, { id: string; client: SupabaseClient }> = {};

  async function createUser(key: string, companyId: string, role: Role, suffix: string) {
    const email = `${key}-${suffix}@test.local`;
    const password = 'TestPass123!';
    const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw new Error(`Error creando ${email}: ${error?.message}`);
    createdUserIds.push(data.user.id);
    const { error: pErr } = await service
      .from('user_profiles')
      .insert({ id: data.user.id, company_id: companyId, full_name: key, email, role });
    if (pErr) throw new Error(pErr.message);
    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: sErr } = await client.auth.signInWithPassword({ email, password });
    if (sErr) throw new Error(sErr.message);
    users[key] = { id: data.user.id, client };
  }

  async function insertLead(companyId: string, ownerId: string, firstName: string, teamId?: string) {
    const { data, error } = await service
      .from('leads')
      .insert({ company_id: companyId, owner_id: ownerId, first_name: firstName, team_id: teamId ?? null })
      .select('id')
      .single();
    if (error || !data) throw new Error(error?.message);
    return data.id as string;
  }

  beforeAll(async () => {
    service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const suffix = Date.now().toString();

    const { data: a } = await service.from('companies').insert({ name: `Núcleo A ${suffix}` }).select('id').single();
    const { data: b } = await service.from('companies').insert({ name: `Núcleo B ${suffix}` }).select('id').single();
    companyAId = a!.id;
    companyBId = b!.id;

    await createUser('admin-a', companyAId, 'admin', suffix);
    await createUser('manager-a', companyAId, 'manager', suffix);
    await createUser('sales-a1', companyAId, 'sales', suffix);
    await createUser('sales-a2', companyAId, 'sales', suffix);
    await createUser('sales-a3', companyAId, 'sales', suffix);
    await createUser('support-a', companyAId, 'support', suffix);
    await createUser('admin-b', companyBId, 'admin', suffix);

    // a1 y a2 comparten equipo; a3 queda fuera
    const { data: t } = await service.from('teams').insert({ company_id: companyAId, name: 'Equipo 1' }).select('id').single();
    teamAId = t!.id;
    await service.from('team_members').insert([
      { company_id: companyAId, team_id: teamAId, user_id: users['sales-a1'].id },
      { company_id: companyAId, team_id: teamAId, user_id: users['sales-a2'].id },
    ]);
  });

  afterAll(async () => {
    // Primero las empresas (cascada a registros), luego los usuarios
    if (companyAId) await service.from('companies').delete().eq('id', companyAId);
    if (companyBId) await service.from('companies').delete().eq('id', companyBId);
    for (const id of createdUserIds) await service.auth.admin.deleteUser(id);
  });

  it('Cada empresa nueva recibe el pipeline por defecto y motivos de pérdida', async () => {
    const { data: stages } = await users['admin-a'].client
      .from('pipeline_stages')
      .select('name, kind, position')
      .order('position');
    expect(stages?.map((s) => s.name)).toEqual([
      'Calificado',
      'Demostración agendada',
      'Demostración realizada',
      'Propuesta',
      'Negociación',
      'Ganado',
      'Perdido',
    ]);
    const { data: reasons } = await users['admin-a'].client.from('loss_reasons').select('id');
    expect(reasons?.length).toBeGreaterThan(0);
  });

  it('Admin B no ve leads, cuentas ni etapas de la Empresa A', async () => {
    await insertLead(companyAId, users['admin-a'].id, 'Lead secreto A');
    const client = users['admin-b'].client;
    const { data: leads } = await client.from('leads').select('company_id');
    const { data: stages } = await client.from('pipeline_stages').select('company_id');
    expect(leads?.every((r) => r.company_id === companyBId)).toBe(true);
    expect(stages?.every((r) => r.company_id === companyBId)).toBe(true);
  });

  it('Admin B no puede crear un lead en la Empresa A', async () => {
    const { error } = await users['admin-b'].client
      .from('leads')
      .insert({ company_id: companyAId, owner_id: users['admin-b'].id, first_name: 'Intruso' });
    expect(error).not.toBeNull();
  });

  it('No permite asignar un lead a un usuario de otra empresa', async () => {
    const { error } = await service
      .from('leads')
      .insert({ company_id: companyAId, owner_id: users['admin-b'].id, first_name: 'Cruzado' });
    expect(error).not.toBeNull();
  });

  it('Vendedor ve lo propio y lo de su equipo, no lo de otros', async () => {
    const own = await insertLead(companyAId, users['sales-a1'].id, 'Propio');
    const team = await insertLead(companyAId, users['sales-a2'].id, 'Del equipo', teamAId);
    const other = await insertLead(companyAId, users['sales-a3'].id, 'Ajeno');

    const { data } = await users['sales-a1'].client.from('leads').select('id');
    const ids = data?.map((r) => r.id) ?? [];
    expect(ids).toContain(own);
    expect(ids).toContain(team);
    expect(ids).not.toContain(other);

    const { data: mgr } = await users['manager-a'].client.from('leads').select('id');
    expect(mgr?.map((r) => r.id)).toEqual(expect.arrayContaining([own, team, other]));
  });

  it('Vendedor no puede crear un lead a nombre de otro vendedor fuera de su equipo', async () => {
    const { error } = await users['sales-a1'].client
      .from('leads')
      .insert({ company_id: companyAId, owner_id: users['sales-a3'].id, first_name: 'Asignado ajeno' });
    expect(error).not.toBeNull();
  });

  it('Soporte no ve leads ni oportunidades, pero sí cuentas', async () => {
    await service
      .from('accounts')
      .insert({ company_id: companyAId, owner_id: users['sales-a3'].id, name: 'Cuenta soporte' });
    const client = users['support-a'].client;
    const { data: leads } = await client.from('leads').select('id');
    const { data: opps } = await client.from('opportunities').select('id');
    const { data: accounts } = await client.from('accounts').select('id');
    expect(leads).toHaveLength(0);
    expect(opps).toHaveLength(0);
    expect(accounts?.length).toBeGreaterThan(0);
  });

  it('Marca el primer contacto al salir de Nuevo', async () => {
    const id = await insertLead(companyAId, users['sales-a1'].id, 'Contactar');
    const client = users['sales-a1'].client;
    await client.from('leads').update({ status: 'attempting_contact' }).eq('id', id);
    const { data } = await client.from('leads').select('first_contact_at').eq('id', id).single();
    expect(data?.first_contact_at).not.toBeNull();
  });

  it('Descartar un lead exige motivo', async () => {
    const id = await insertLead(companyAId, users['sales-a1'].id, 'Descartar');
    const { error } = await users['sales-a1'].client.from('leads').update({ status: 'discarded' }).eq('id', id);
    expect(error).not.toBeNull();
  });

  it('Convierte un lead en cuenta, contacto y oportunidad; registra historial y exige motivo al perder', async () => {
    const id = await insertLead(companyAId, users['sales-a1'].id, 'Carlos');
    const client = users['sales-a1'].client;
    await client.from('leads').update({ business_name: 'Café Central', email: 'carlos@cafe.co' }).eq('id', id);

    const { data: result, error } = await client.rpc('convert_lead', { p_lead_id: id, p_amount: 1250000 });
    expect(error).toBeNull();
    const { account_id, contact_id, opportunity_id } = result as Record<string, string>;
    expect(account_id && contact_id && opportunity_id).toBeTruthy();

    const { data: lead } = await client.from('leads').select('status').eq('id', id).single();
    expect(lead?.status).toBe('converted');

    const { data: stages } = await client.from('pipeline_stages').select('id, kind');
    const lost = stages!.find((s) => s.kind === 'lost')!.id;
    const won = stages!.find((s) => s.kind === 'won')!.id;

    const { error: lostErr } = await client.from('opportunities').update({ stage_id: lost }).eq('id', opportunity_id);
    expect(lostErr).not.toBeNull();

    const { error: wonErr } = await client.from('opportunities').update({ stage_id: won }).eq('id', opportunity_id);
    expect(wonErr).toBeNull();

    const { data: opp } = await client.from('opportunities').select('status, closed_at').eq('id', opportunity_id).single();
    expect(opp?.status).toBe('won');
    expect(opp?.closed_at).not.toBeNull();

    const { data: account } = await client.from('accounts').select('status').eq('id', account_id).single();
    expect(account?.status).toBe('customer');

    const { data: history } = await client
      .from('opportunity_stage_history')
      .select('to_stage_id')
      .eq('opportunity_id', opportunity_id);
    expect(history).toHaveLength(2);
  });

  it('Calcula minutos hábiles según el horario de la empresa', async () => {
    // Viernes 17:30 → lunes 08:30 (Bogotá, UTC-5) = 30 + 30 = 60 minutos hábiles
    const { data, error } = await users['admin-a'].client.rpc('business_minutes_between', {
      p_company_id: companyAId,
      p_from: '2026-12-04T22:30:00Z',
      p_to: '2026-12-07T13:30:00Z',
    });
    expect(error).toBeNull();
    expect(data).toBe(60);
  });
});
