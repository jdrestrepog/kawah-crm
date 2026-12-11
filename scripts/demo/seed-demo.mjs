#!/usr/bin/env node
/**
 * Empresa de demostración "Café Demo" para grabar los videos de ayuda (H-08)
 * y mostrar el CRM. SOLO DEV o local: se niega a correr en otro proyecto.
 *
 * Uso:
 *   SUPABASE_URL=https://<ref>.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=... \
 *   node scripts/demo/seed-demo.mjs
 *
 * - Idempotente: si la empresa ya existe, borra sus datos y los vuelve a crear,
 *   con fechas relativas a hoy (cumpleaños de hoy, cita de mañana, etc.).
 * - La contraseña de los usuarios demo se toma de DEMO_PASSWORD o se genera y
 *   se guarda en .env.demo.local (ignorado por git). Nunca va al repositorio.
 * - Todos los datos son inventados. Correos en example.com (reservado).
 */
import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const ALLOWED_REFS = ['renzycqlupsaohlkedgb']; // kawah-crm-dev
const COMPANY_NAME = 'Café Demo (Kawah)';
const ENV_FILE = '.env.demo.local';

const url = process.env.SUPABASE_URL ?? '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
if (!url || !serviceKey) {
  console.error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}
const isLocal = /^http:\/\/(127\.0\.0\.1|localhost)/.test(url);
const ref = /^https:\/\/([a-z0-9]+)\.supabase\.co/.exec(url)?.[1];
if (!isLocal && !ALLOWED_REFS.includes(ref ?? '')) {
  console.error(`Proyecto no permitido (${ref ?? url}). Este script solo corre en DEV o local.`);
  process.exit(1);
}

function readEnvFile() {
  if (!existsSync(ENV_FILE)) return {};
  return Object.fromEntries(
    readFileSync(ENV_FILE, 'utf8')
      .split('\n')
      .filter((l) => l.includes('='))
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );
}

const saved = readEnvFile();
const password = process.env.DEMO_PASSWORD ?? saved.DEMO_PASSWORD ?? `Demo-${randomBytes(9).toString('base64url')}`;

const USERS = [
  { key: 'admin', email: 'demo.admin@example.com', full_name: 'Laura Gómez (demo)', role: 'admin' },
  { key: 'sales', email: 'demo.vendedor@example.com', full_name: 'Andrés Ríos (demo)', role: 'sales' },
  { key: 'assistant', email: 'demo.asistente@example.com', full_name: 'Camila Paz (demo)', role: 'assistant' },
];

const db = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

function must(result, what) {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data;
}

/** Fecha en Bogotá con desplazamiento de días (YYYY-MM-DD). */
function bogota(offsetDays = 0) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(
    new Date(Date.now() + offsetDays * 86_400_000),
  );
}
const ago = (days, hours = 0) => new Date(Date.now() - days * 86_400_000 - hours * 3_600_000).toISOString();

async function findUserByEmail(email) {
  for (let page = 1; page < 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const found = data.users.find((u) => u.email === email);
    if (found) return found;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function ensureUser(u) {
  const existing = await findUserByEmail(u.email);
  if (existing) {
    must(await db.auth.admin.updateUserById(existing.id, { password, email_confirm: true }), `contraseña ${u.email}`);
    return existing.id;
  }
  const created = must(
    await db.auth.admin.createUser({ email: u.email, password, email_confirm: true, user_metadata: { demo: true } }),
    `crear ${u.email}`,
  );
  return created.user.id;
}

async function resetCompany() {
  const existing = must(await db.from('companies').select('id').eq('name', COMPANY_NAME).maybeSingle(), 'buscar empresa');
  if (existing) {
    // Borra la empresa demo completa (cascada) para empezar limpio.
    must(await db.from('companies').delete().eq('id', existing.id), 'borrar empresa');
  }
  // Al crearla, los disparadores siembran pipeline, plantillas y recordatorios.
  return must(await db.from('companies').insert({ name: COMPANY_NAME }).select('id').single(), 'crear empresa').id;
}

async function main() {
  console.log(`Sembrando "${COMPANY_NAME}" en ${isLocal ? 'local' : `DEV (${ref})`}…`);
  const companyId = await resetCompany();

  const ids = {};
  for (const u of USERS) {
    ids[u.key] = await ensureUser(u);
    must(
      await db.from('user_profiles').insert({
        id: ids[u.key],
        company_id: companyId,
        email: u.email,
        full_name: u.full_name,
        role: u.role,
        can_export: u.role === 'admin',
      }),
      `perfil ${u.email}`,
    );
  }

  must(
    await db.from('company_branding').upsert({
      company_id: companyId,
      trade_name: 'Café Demo',
      legal_name: 'Café Demo S.A.S.',
      tax_id: '900000000-0',
      phone: '6045550000',
      whatsapp: '3005550000',
      contact_email: 'hola@example.com',
      address: 'Cra. 43A #1-50',
      city: 'Medellín',
      website: 'https://example.com',
      business_hours: 'Lunes a sábado, 7 a. m. a 7 p. m.',
      signature: 'Laura, de Café Demo',
      privacy_policy_url: 'https://example.com/privacidad',
    }),
    'marca',
  );

  const today = bogota(0);
  const [, mm, dd] = today.split('-').map(Number);

  // Leads: entrante esperando, cumpleaños de hoy, otros en distintas etapas
  const leads = must(
    await db
      .from('leads')
      .insert([
        { first_name: 'Valentina', last_name: 'Mejía', business_name: 'Panadería La Espiga', phone: '3001110001', city: 'Medellín', source: 'web', is_inbound: true, interest: 'Café para panadería', created_at: ago(0, 3), tags: ['panadería'] },
        { first_name: 'Santiago', last_name: 'Restrepo', phone: '3001110002', city: 'Envigado', source: 'whatsapp', is_inbound: true, birth_day: dd, birth_month: mm, tags: ['vip'] },
        { first_name: 'Mariana', last_name: 'López', business_name: 'Oficinas Nova', phone: '3001110003', city: 'Medellín', source: 'referral', status: 'contacted', tags: ['oficinas'] },
        { first_name: 'Julián', last_name: 'Cardona', phone: '3001110004', city: 'Bello', source: 'event', status: 'attempting_contact', tags: ['feria 2026'] },
        { first_name: 'Daniela', last_name: 'Ospina', phone: '3001110005', city: 'Medellín', source: 'social', status: 'future_followup' },
      ].map((l) => ({ company_id: companyId, owner_id: ids.sales, ...l })), { defaultToNull: false })
      .select('id, first_name'),
    'leads',
  );
  const lead = Object.fromEntries(leads.map((l) => [l.first_name, l.id]));

  // Cuentas y contactos
  const accounts = must(
    await db
      .from('accounts')
      .insert([
        { name: 'Restaurante El Fogón', status: 'customer', phone: '6045551001', city: 'Medellín', industry: 'Restaurante', tags: ['vip', 'restaurante'] },
        { name: 'Hotel Montaña', status: 'customer', phone: '6045551002', city: 'Rionegro', industry: 'Hotel', tags: ['hotel'] },
        { name: 'Coworking Central', status: 'prospect', phone: '6045551003', city: 'Medellín', industry: 'Oficinas', tags: ['oficinas'] },
      ].map((a) => ({ company_id: companyId, owner_id: ids.sales, ...a })), { defaultToNull: false })
      .select('id, name'),
    'cuentas',
  );
  const acc = Object.fromEntries(accounts.map((a) => [a.name, a.id]));
  const contacts = must(
    await db
      .from('contacts')
      .insert([
        { account_id: acc['Restaurante El Fogón'], first_name: 'Carlos', last_name: 'Vélez', job_title: 'Dueño', phone: '3002220001', is_primary: true, birth_day: dd, birth_month: mm },
        { account_id: acc['Hotel Montaña'], first_name: 'Paula', last_name: 'Arango', job_title: 'Compras', phone: '3002220002', is_primary: true },
        { account_id: acc['Coworking Central'], first_name: 'Felipe', last_name: 'Zuluaga', job_title: 'Administrador', phone: '3002220003', is_primary: true },
      ].map((c) => ({ company_id: companyId, ...c })), { defaultToNull: false })
      .select('id, first_name'),
    'contactos',
  );
  const con = Object.fromEntries(contacts.map((c) => [c.first_name, c.id]));

  // Autorizaciones de WhatsApp publicitario
  must(
    await db.from('communication_consents').insert([
      { subject_type: 'lead', subject_id: lead.Santiago, status: 'granted', source: 'verbal' },
      { subject_type: 'lead', subject_id: lead.Mariana, status: 'granted', source: 'whatsapp' },
      { subject_type: 'lead', subject_id: lead.Daniela, status: 'denied', source: 'do_not_contact_button' },
      { subject_type: 'contact', subject_id: con.Carlos, status: 'granted', source: 'verbal' },
      { subject_type: 'contact', subject_id: con.Paula, status: 'granted', source: 'written' },
    ].map((c) => ({ company_id: companyId, channel: 'whatsapp', granted_at: c.status === 'granted' ? ago(10) : null, ...c })), { defaultToNull: false }),
    'autorizaciones',
  );

  // Oportunidades: propuesta sin respuesta, ganada reciente, otras etapas
  const stages = must(
    await db.from('pipeline_stages').select('id, name, kind, pipeline_id').eq('company_id', companyId),
    'etapas',
  );
  const stage = (name) => stages.find((s) => s.name.toLowerCase().startsWith(name));
  const won = stages.find((s) => s.kind === 'won');
  const opps = must(
    await db
      .from('opportunities')
      .insert([
        { account_id: acc['Coworking Central'], contact_id: con.Felipe, name: 'Café para 40 puestos', amount: 1250000, s: stage('propuesta') },
        { account_id: acc['Hotel Montaña'], contact_id: con.Paula, name: 'Café y máquinas para el lobby', amount: 3400000, s: stage('negociación') ?? stage('negociacion') },
        { account_id: acc['Restaurante El Fogón'], contact_id: con.Carlos, name: 'Suministro mensual de café', amount: 890000, s: won },
        { account_id: acc['Coworking Central'], contact_id: con.Felipe, name: 'Demo de máquinas', amount: 600000, s: stage('demostración agendada') ?? stage('demostracion') },
      ].map(({ s, ...o }) => ({ company_id: companyId, owner_id: ids.sales, pipeline_id: s.pipeline_id, stage_id: s.id, ...o })), { defaultToNull: false })
      .select('id, name'),
    'oportunidades',
  );
  const opp = Object.fromEntries(opps.map((o) => [o.name, o.id]));
  // La propuesta lleva 5 días sin moverse
  must(await db.from('opportunities').update({ stage_changed_at: ago(5) }).eq('id', opp['Café para 40 puestos']), 'propuesta quieta');

  // Tareas: cita de mañana, llamada de hoy, recompra de hoy que se repite
  must(
    await db.from('tasks').insert([
      { title: 'Demo de máquinas en Coworking Central', task_type: 'demo', due_date: bogota(1), due_time: '10:00', account_id: acc['Coworking Central'], contact_id: con.Felipe, opportunity_id: opp['Demo de máquinas'] },
      { title: 'Llamar a Julián por la feria', task_type: 'call', due_date: today, due_time: '15:00', lead_id: lead['Julián'] },
      { title: 'Recompra: café de 5 kg', task_type: 'repurchase', due_date: today, account_id: acc['Restaurante El Fogón'], contact_id: con.Carlos, offer: 'café de 5 kg', repeat_every_days: 30 },
      { title: 'Recomendación: mantenimiento de la máquina', task_type: 'recommendation', due_date: bogota(3), account_id: acc['Hotel Montaña'], contact_id: con.Paula, offer: 'mantenimiento de la máquina' },
    ].map((t) => ({ company_id: companyId, assigned_to: ids.sales, ...t })), { defaultToNull: false }),
    'tareas',
  );

  // Segmento, campaña en borrador y formulario web
  const template = must(
    await db.from('message_templates').insert({
      company_id: companyId,
      channel: 'whatsapp',
      purpose: 'marketing',
      name: 'Promo de temporada',
      body: 'Hola {nombre}, en {empresa} tenemos 15 % de descuento en café de origen esta semana. ¿Te separo una bolsa?\n\n{firma}\n\nSi no quieres recibir más mensajes, responde NO.',
    }).select('id').single(),
    'plantilla',
  );
  const segment = must(
    await db.from('segments').insert({ company_id: companyId, name: 'Clientes VIP', entity: 'contact', filters: { tags: ['vip'] } }).select('id').single(),
    'segmento',
  );
  must(
    await db.from('campaigns').insert({
      company_id: companyId,
      name: 'Promo de temporada',
      goal: 'Vender café de origen a clientes VIP',
      template_id: template.id,
      segment_id: segment.id,
      assigned_to: ids.sales,
      target_count: 20,
    }),
    'campaña',
  );
  must(
    await db.from('lead_forms').insert({
      company_id: companyId,
      name: 'Instagram',
      title: 'Pide tu degustación gratis',
      intro: 'Déjanos tus datos y te llevamos café para probar en tu negocio.',
      interest: 'Degustación',
      assigned_to: ids.sales,
    }),
    'formulario',
  );

  writeFileSync(
    ENV_FILE,
    [
      '# Usuarios demo de Café Demo (Kawah). No subir a git.',
      `DEMO_PASSWORD=${password}`,
      ...USERS.map((u) => `DEMO_${u.key.toUpperCase()}_EMAIL=${u.email}`),
      '',
    ].join('\n'),
  );

  console.log('Listo. Usuarios (contraseña en .env.demo.local):');
  for (const u of USERS) console.log(`  ${u.role.padEnd(9)} ${u.email}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
