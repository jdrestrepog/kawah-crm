import { z } from 'zod';
import { downloadCsvFile, toCsv } from '@/lib/csv';
import { normalizeDocument, normalizeEmail, normalizePhone } from '@/lib/normalize';
import { supabase } from '@/lib/supabase';
import type {
  AccountCsvRow,
  ContactCsvRow,
  ImportEntity,
  LeadCsvRow,
} from '../schemas/import-schemas';

export type ExportEntity = 'leads' | 'accounts' | 'contacts' | 'opportunities' | 'cases';

export interface DuplicateMatch {
  match_field: 'document' | 'phone' | 'email';
  normalized_value: string;
  existing_label: string;
}

const duplicateMatchSchema = z.object({
  match_field: z.enum(['document', 'phone', 'email']),
  normalized_value: z.string(),
  existing_label: z.string(),
});

// Helper tipado para RPCs introducidas en migración 06 (antes de regenerar database.types.ts)
async function callRpc(
  fnName: string,
  args?: Record<string, unknown>,
): Promise<unknown> {
  const rpcInvoker = supabase.rpc.bind(supabase) as unknown as (
    fn: string,
    params?: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message: string } | null }>;

  const { data, error } = await rpcInvoker(fnName, args);
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function checkCsvDuplicates(
  entity: ImportEntity,
  rows: { document: string | null; phone: string | null; email: string | null }[],
): Promise<DuplicateMatch[]> {
  const documents = Array.from(
    new Set(rows.map((r) => normalizeDocument(r.document)).filter((v): v is string => Boolean(v))),
  );
  const phones = Array.from(
    new Set(rows.map((r) => normalizePhone(r.phone)).filter((v): v is string => Boolean(v))),
  );
  const emails = Array.from(
    new Set(rows.map((r) => normalizeEmail(r.email)).filter((v): v is string => Boolean(v))),
  );

  if (documents.length === 0 && phones.length === 0 && emails.length === 0) {
    return [];
  }

  const raw = await callRpc('check_csv_duplicates', {
    p_entity: entity,
    p_documents: documents,
    p_phones: phones,
    p_emails: emails,
  });

  return z.array(duplicateMatchSchema).parse(raw ?? []);
}

export async function importLeadsBatch(
  companyId: string,
  ownerId: string,
  rows: LeadCsvRow[],
): Promise<number> {
  if (rows.length === 0) return 0;
  const payload = rows.map((row) => ({
    company_id: companyId,
    owner_id: ownerId,
    first_name: row.first_name,
    last_name: row.last_name,
    business_name: row.business_name,
    document_type: row.document_type,
    document: row.document,
    phone: row.phone,
    email: row.email,
    city: row.city,
    source: row.source,
    interest: row.interest,
  }));

  const { error } = await supabase.from('leads').insert(payload);
  if (error) throw new Error(error.message);
  return payload.length;
}

export async function importAccountsBatch(
  companyId: string,
  ownerId: string,
  rows: AccountCsvRow[],
): Promise<number> {
  if (rows.length === 0) return 0;
  const payload = rows.map((row) => ({
    company_id: companyId,
    owner_id: ownerId,
    name: row.name,
    kind: row.kind,
    document_type: row.document_type,
    document: row.document,
    phone: row.phone,
    email: row.email,
    city: row.city,
    address: row.address,
    industry: row.industry,
  }));

  const { error } = await supabase.from('accounts').insert(payload);
  if (error) throw new Error(error.message);
  return payload.length;
}

export async function importContactsBatch(
  companyId: string,
  rows: ContactCsvRow[],
): Promise<{ inserted: number; skippedMissingAccount: number }> {
  if (rows.length === 0) return { inserted: 0, skippedMissingAccount: 0 };

  const { data: accounts, error: accError } = await supabase
    .from('accounts')
    .select('id, name')
    .is('archived_at', null);

  if (accError) throw new Error(accError.message);

  const accountByName = new Map<string, string>();
  for (const acc of accounts ?? []) {
    accountByName.set(acc.name.trim().toLowerCase(), acc.id);
  }

  const payload = [];
  let skippedMissingAccount = 0;

  for (const row of rows) {
    const accountId = accountByName.get(row.account_name.trim().toLowerCase());
    if (!accountId) {
      skippedMissingAccount += 1;
      continue;
    }
    payload.push({
      company_id: companyId,
      account_id: accountId,
      first_name: row.first_name,
      last_name: row.last_name,
      job_title: row.job_title,
      document_type: row.document_type,
      document: row.document,
      phone: row.phone,
      email: row.email,
    });
  }

  if (payload.length > 0) {
    const { error } = await supabase.from('contacts').insert(payload);
    if (error) throw new Error(error.message);
  }

  return { inserted: payload.length, skippedMissingAccount };
}

const EXPORT_CONFIG: Record<
  ExportEntity,
  { rpc: string; filename: string; columns: { key: string; label: string }[] }
> = {
  leads: {
    rpc: 'export_leads_csv',
    filename: 'kawah-crm-leads.csv',
    columns: [
      { key: 'first_name', label: 'Nombre' },
      { key: 'last_name', label: 'Apellido' },
      { key: 'business_name', label: 'Empresa' },
      { key: 'document_type', label: 'Tipo documento' },
      { key: 'document', label: 'Documento' },
      { key: 'phone', label: 'Teléfono' },
      { key: 'email', label: 'Correo' },
      { key: 'city', label: 'Ciudad' },
      { key: 'source', label: 'Origen' },
      { key: 'interest', label: 'Interés' },
      { key: 'status', label: 'Estado' },
      { key: 'owner_name', label: 'Responsable' },
      { key: 'created_at', label: 'Fecha creación (UTC)' },
    ],
  },
  accounts: {
    rpc: 'export_accounts_csv',
    filename: 'kawah-crm-cuentas.csv',
    columns: [
      { key: 'name', label: 'Nombre' },
      { key: 'kind', label: 'Tipo' },
      { key: 'status', label: 'Estado' },
      { key: 'document_type', label: 'Tipo documento' },
      { key: 'document', label: 'Documento' },
      { key: 'phone', label: 'Teléfono' },
      { key: 'email', label: 'Correo' },
      { key: 'city', label: 'Ciudad' },
      { key: 'address', label: 'Dirección' },
      { key: 'industry', label: 'Sector' },
      { key: 'owner_name', label: 'Responsable' },
      { key: 'created_at', label: 'Fecha creación (UTC)' },
    ],
  },
  contacts: {
    rpc: 'export_contacts_csv',
    filename: 'kawah-crm-contactos.csv',
    columns: [
      { key: 'account_name', label: 'Cuenta' },
      { key: 'first_name', label: 'Nombre' },
      { key: 'last_name', label: 'Apellido' },
      { key: 'job_title', label: 'Cargo' },
      { key: 'document_type', label: 'Tipo documento' },
      { key: 'document', label: 'Documento' },
      { key: 'phone', label: 'Teléfono' },
      { key: 'email', label: 'Correo' },
      { key: 'is_primary', label: 'Principal' },
      { key: 'created_at', label: 'Fecha creación (UTC)' },
    ],
  },
  opportunities: {
    rpc: 'export_opportunities_csv',
    filename: 'kawah-crm-oportunidades.csv',
    columns: [
      { key: 'title', label: 'Título' },
      { key: 'account_name', label: 'Cuenta' },
      { key: 'stage_name', label: 'Etapa' },
      { key: 'status', label: 'Estado' },
      { key: 'amount', label: 'Valor COP' },
      { key: 'expected_close_date', label: 'Cierre estimado' },
      { key: 'owner_name', label: 'Responsable' },
      { key: 'created_at', label: 'Fecha creación (UTC)' },
    ],
  },
  cases: {
    rpc: 'export_cases_csv',
    filename: 'kawah-crm-casos.csv',
    columns: [
      { key: 'subject', label: 'Asunto' },
      { key: 'account_name', label: 'Cuenta' },
      { key: 'case_type', label: 'Tipo' },
      { key: 'priority', label: 'Prioridad' },
      { key: 'status', label: 'Estado' },
      { key: 'source_system', label: 'Sistema origen' },
      { key: 'owner_name', label: 'Responsable' },
      { key: 'created_at', label: 'Fecha creación (UTC)' },
      { key: 'closed_at', label: 'Fecha cierre (UTC)' },
    ],
  },
};

export async function exportEntityToCsv(entity: ExportEntity): Promise<number> {
  const cfg = EXPORT_CONFIG[entity];
  const raw = await callRpc(cfg.rpc);
  const rows = z.array(z.record(z.unknown())).parse(raw ?? []);
  const csv = toCsv(cfg.columns, rows);
  downloadCsvFile(cfg.filename, csv);
  return rows.length;
}

export function downloadTemplateCsv(entity: ImportEntity): void {
  const templates: Record<ImportEntity, { filename: string; columns: { key: string; label: string }[]; sample: Record<string, string> }> = {
    leads: {
      filename: 'plantilla-leads.csv',
      columns: [
        { key: 'nombre', label: 'nombre' },
        { key: 'apellido', label: 'apellido' },
        { key: 'empresa', label: 'empresa' },
        { key: 'tipo_documento', label: 'tipo_documento' },
        { key: 'documento', label: 'documento' },
        { key: 'telefono', label: 'telefono' },
        { key: 'correo', label: 'correo' },
        { key: 'ciudad', label: 'ciudad' },
        { key: 'origen', label: 'origen' },
        { key: 'interes', label: 'interes' },
      ],
      sample: {
        nombre: 'Laura',
        apellido: 'Gómez',
        empresa: 'Café Norte',
        tipo_documento: 'NIT',
        documento: '901234567',
        telefono: '3001234567',
        correo: 'laura@cafenorte.co',
        ciudad: 'Bogotá',
        origen: 'importación',
        interes: 'KawahPOS',
      },
    },
    accounts: {
      filename: 'plantilla-cuentas.csv',
      columns: [
        { key: 'nombre', label: 'nombre' },
        { key: 'tipo', label: 'tipo' },
        { key: 'tipo_documento', label: 'tipo_documento' },
        { key: 'documento', label: 'documento' },
        { key: 'telefono', label: 'telefono' },
        { key: 'correo', label: 'correo' },
        { key: 'ciudad', label: 'ciudad' },
        { key: 'direccion', label: 'direccion' },
        { key: 'sector', label: 'sector' },
      ],
      sample: {
        nombre: 'Restaurante El Sol',
        tipo: 'business',
        tipo_documento: 'NIT',
        documento: '900987654',
        telefono: '3109876543',
        correo: 'contacto@elsol.co',
        ciudad: 'Medellín',
        direccion: 'Cra 43A #10-20',
        sector: 'Restaurantes',
      },
    },
    contacts: {
      filename: 'plantilla-contactos.csv',
      columns: [
        { key: 'cuenta', label: 'cuenta' },
        { key: 'nombre', label: 'nombre' },
        { key: 'apellido', label: 'apellido' },
        { key: 'cargo', label: 'cargo' },
        { key: 'tipo_documento', label: 'tipo_documento' },
        { key: 'documento', label: 'documento' },
        { key: 'telefono', label: 'telefono' },
        { key: 'correo', label: 'correo' },
      ],
      sample: {
        cuenta: 'Restaurante El Sol',
        nombre: 'Carlos',
        apellido: 'Pérez',
        cargo: 'Administrador',
        tipo_documento: 'CC',
        documento: '1020304050',
        telefono: '3112223344',
        correo: 'carlos@elsol.co',
      },
    },
  };

  const tpl = templates[entity];
  downloadCsvFile(tpl.filename, toCsv(tpl.columns, [tpl.sample]));
}
