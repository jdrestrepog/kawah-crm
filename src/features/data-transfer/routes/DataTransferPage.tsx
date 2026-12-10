import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';
import { parseCsv } from '@/lib/csv';
import { normalizeDocument, normalizeEmail, normalizePhone } from '@/lib/normalize';
import { canExportData } from '@/lib/permissions';
import {
  checkCsvDuplicates,
  downloadTemplateCsv,
  exportEntityToCsv,
  importAccountsBatch,
  importContactsBatch,
  importLeadsBatch,
  type DuplicateMatch,
  type ExportEntity,
} from '../api/data-transfer-api';
import {
  accountCsvRowSchema,
  contactCsvRowSchema,
  leadCsvRowSchema,
  mapCsvRowAliases,
  type AccountCsvRow,
  type ContactCsvRow,
  type ImportEntity,
  type LeadCsvRow,
} from '../schemas/import-schemas';

interface ValidatedRow<T> {
  lineNumber: number;
  data: T | null;
  error: string | null;
  duplicateReason: string | null;
}

const IMPORT_LABELS: Record<ImportEntity, string> = {
  leads: 'Leads',
  accounts: 'Cuentas',
  contacts: 'Contactos',
};

const EXPORT_ITEMS: { entity: ExportEntity; label: string; description: string }[] = [
  { entity: 'leads', label: 'Leads', description: 'Prospectos activos de la empresa.' },
  { entity: 'accounts', label: 'Cuentas', description: 'Clientes y prospectos registrados.' },
  { entity: 'contacts', label: 'Contactos', description: 'Personas asociadas a cada cuenta.' },
  { entity: 'opportunities', label: 'Oportunidades', description: 'Embudo, etapa y valor estimado.' },
  { entity: 'cases', label: 'Casos', description: 'Solicitudes de soporte, consultas e incidentes.' },
];

export function DataTransferPage() {
  const { company, profile } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'exportar' ? 'exportar' : 'importar';

  const [entity, setEntity] = useState<ImportEntity>('leads');
  const [rows, setRows] = useState<ValidatedRow<LeadCsvRow | AccountCsvRow | ContactCsvRow>[]>([]);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<string | null>(null);

  const [exportingEntity, setExportingEntity] = useState<ExportEntity | null>(null);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const allowExport = profile ? canExportData(profile.role, profile.can_export) : false;
  const allowImport = profile ? profile.role !== 'support' : false;

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setParsing(true);
    setImportError(null);
    setImportSummary(null);

    try {
      const content = await file.text();
      const parsed = parseCsv(content);

      if (parsed.rows.length === 0) {
        setRows([]);
        setImportError('El archivo CSV no contiene filas de datos.');
        return;
      }

      const validated: ValidatedRow<LeadCsvRow | AccountCsvRow | ContactCsvRow>[] = parsed.rows.map(
        (rawRow, idx) => {
          const mapped = mapCsvRowAliases(entity, rawRow);
          const schema =
            entity === 'leads'
              ? leadCsvRowSchema
              : entity === 'accounts'
                ? accountCsvRowSchema
                : contactCsvRowSchema;
          const result = schema.safeParse(mapped);
          if (!result.success) {
            return {
              lineNumber: idx + 2,
              data: null,
              error: result.error.issues.map((i) => i.message).join(', '),
              duplicateReason: null,
            };
          }
          return {
            lineNumber: idx + 2,
            data: result.data,
            error: null,
            duplicateReason: null,
          };
        },
      );

      const validForDupCheck = validated
        .map((r) => r.data)
        .filter((d): d is LeadCsvRow | AccountCsvRow | ContactCsvRow => d !== null);

      let matches: DuplicateMatch[] = [];
      if (validForDupCheck.length > 0) {
        matches = await checkCsvDuplicates(entity, validForDupCheck);
      }

      const docMap = new Map<string, string>();
      const phoneMap = new Map<string, string>();
      const emailMap = new Map<string, string>();
      for (const m of matches) {
        if (m.match_field === 'document') docMap.set(m.normalized_value, m.existing_label);
        if (m.match_field === 'phone') phoneMap.set(m.normalized_value, m.existing_label);
        if (m.match_field === 'email') emailMap.set(m.normalized_value, m.existing_label);
      }

      const withDuplicates = validated.map((item) => {
        if (!item.data) return item;
        const doc = normalizeDocument(item.data.document);
        const phone = normalizePhone(item.data.phone);
        const email = normalizeEmail(item.data.email);

        if (doc && docMap.has(doc)) {
          return { ...item, duplicateReason: `Documento coincide con ${docMap.get(doc)}` };
        }
        if (phone && phoneMap.has(phone)) {
          return { ...item, duplicateReason: `Teléfono coincide con ${phoneMap.get(phone)}` };
        }
        if (email && emailMap.has(email)) {
          return { ...item, duplicateReason: `Correo coincide con ${emailMap.get(email)}` };
        }
        return item;
      });

      setRows(withDuplicates);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'No pudimos leer el archivo CSV.');
    } finally {
      setParsing(false);
    }
  }

  async function handleConfirmImport() {
    if (!company || !profile) return;
    setImporting(true);
    setImportError(null);
    setImportSummary(null);

    try {
      const toInsert = rows
        .filter((r) => r.data !== null && (!skipDuplicates || !r.duplicateReason))
        .map((r) => r.data!);

      if (toInsert.length === 0) {
        setImportError('No hay filas válidas para importar.');
        return;
      }

      if (entity === 'leads') {
        const count = await importLeadsBatch(company.id, profile.id, toInsert as LeadCsvRow[]);
        setImportSummary(`Se importaron ${count} leads correctamente.`);
        queryClient.invalidateQueries({ queryKey: ['leads'] });
      } else if (entity === 'accounts') {
        const count = await importAccountsBatch(
          company.id,
          profile.id,
          toInsert as AccountCsvRow[],
        );
        setImportSummary(`Se importaron ${count} cuentas correctamente.`);
        queryClient.invalidateQueries({ queryKey: ['accounts'] });
      } else {
        const res = await importContactsBatch(company.id, toInsert as ContactCsvRow[]);
        const skippedMsg =
          res.skippedMissingAccount > 0
            ? ` (${res.skippedMissingAccount} omitidos porque no se encontró la cuenta)`
            : '';
        setImportSummary(`Se importaron ${res.inserted} contactos${skippedMsg}.`);
        queryClient.invalidateQueries({ queryKey: ['accounts'] });
      }

      setRows([]);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Error al importar los registros.');
    } finally {
      setImporting(false);
    }
  }

  async function handleExport(target: ExportEntity) {
    setExportingEntity(target);
    setExportError(null);
    setExportMessage(null);
    try {
      const count = await exportEntityToCsv(target);
      setExportMessage(`Exportación lista (${count} registros descargados).`);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'No pudimos exportar los datos.');
    } finally {
      setExportingEntity(null);
    }
  }

  const validCount = rows.filter((r) => r.data !== null && !r.duplicateReason).length;
  const duplicateCount = rows.filter((r) => r.data !== null && r.duplicateReason !== null).length;
  const errorCount = rows.filter((r) => r.error !== null).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Importar y exportar CSV"
        description="Carga masiva con validación y detección de duplicados, y exportación controlada por rol."
      />

      {/* Pestañas en URL */}
      <div className="flex gap-2 border-b border-border">
        <button
          type="button"
          onClick={() => setSearchParams({ tab: 'importar' })}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
            activeTab === 'importar'
              ? 'border-brand text-brand'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Importar CSV
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ tab: 'exportar' })}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
            activeTab === 'exportar'
              ? 'border-brand text-brand'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Exportar CSV
        </button>
      </div>

      {activeTab === 'importar' ? (
        !allowImport ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">
              El rol Soporte no tiene permiso para importar leads, cuentas ni contactos.
            </p>
          </Card>
        ) : (
          <Card className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-2">
                {(['leads', 'accounts', 'contacts'] as ImportEntity[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setEntity(item);
                      setRows([]);
                      setImportError(null);
                      setImportSummary(null);
                    }}
                    className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                      entity === item
                        ? 'bg-foreground text-background'
                        : 'bg-muted text-foreground hover:bg-muted/80'
                    }`}
                  >
                    {IMPORT_LABELS[item]}
                  </button>
                ))}
              </div>

              <Button
                type="button"
                variant="secondary"
                onClick={() => downloadTemplateCsv(entity)}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Descargar plantilla
              </Button>
            </div>

            <div className="rounded-card border border-dashed border-border p-6 text-center">
              <Upload className="mx-auto h-6 w-6 text-muted-foreground" />
              <p className="mt-2 text-sm text-foreground">
                Selecciona un archivo <span className="font-mono">.csv</span> para{' '}
                <strong>{IMPORT_LABELS[entity]}</strong>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Acepta comas o punto y coma (Excel). Detectamos posibles duplicados sin unirlos
                automáticamente.
              </p>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                disabled={parsing || importing}
                className="mt-4 text-sm text-muted-foreground file:mr-3 file:rounded-control file:border-0 file:bg-foreground file:px-4 file:py-2 file:text-sm file:font-medium file:text-background hover:file:opacity-90 cursor-pointer"
              />
            </div>

            {parsing && (
              <p className="text-sm text-muted-foreground">
                Validando archivo y buscando posibles duplicados...
              </p>
            )}

            {importError && (
              <div className="rounded-control border border-state-lost/30 bg-state-lost/5 px-4 py-3 text-sm text-state-lost">
                {importError}
              </div>
            )}

            {importSummary && (
              <div className="flex items-center gap-2 rounded-control border border-state-won/30 bg-state-won/5 px-4 py-3 text-sm text-state-won">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{importSummary}</span>
              </div>
            )}

            {rows.length > 0 && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-control bg-muted p-3">
                    <p className="text-xs font-semibold uppercase text-muted-foreground">
                      Listas para importar
                    </p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-state-won">
                      {validCount}
                    </p>
                  </div>
                  <div className="rounded-control bg-muted p-3">
                    <p className="text-xs font-semibold uppercase text-muted-foreground">
                      Posibles duplicados
                    </p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-state-risk">
                      {duplicateCount}
                    </p>
                  </div>
                  <div className="rounded-control bg-muted p-3">
                    <p className="text-xs font-semibold uppercase text-muted-foreground">
                      Con errores
                    </p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-state-lost">
                      {errorCount}
                    </p>
                  </div>
                </div>

                {duplicateCount > 0 && (
                  <label className="flex items-center gap-2 text-sm text-foreground">
                    <input
                      type="checkbox"
                      checked={skipDuplicates}
                      onChange={(e) => setSkipDuplicates(e.target.checked)}
                      className="h-4 w-4 accent-brand"
                    />
                    Omitir filas marcadas como posibles duplicados (recomendado; nunca se unen
                    automáticamente)
                  </label>
                )}

                <div className="max-h-64 overflow-y-auto rounded-control border border-border">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-muted text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2">Fila</th>
                        <th className="px-3 py-2">Estado</th>
                        <th className="px-3 py-2">Detalle</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {rows.slice(0, 50).map((r) => (
                        <tr key={r.lineNumber}>
                          <td className="px-3 py-2 font-mono text-xs">{r.lineNumber}</td>
                          <td className="px-3 py-2">
                            {r.error ? (
                              <span className="text-xs font-medium text-state-lost">Error</span>
                            ) : r.duplicateReason ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-state-risk">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Posible duplicado
                              </span>
                            ) : (
                              <span className="text-xs font-medium text-state-won">Válida</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-xs text-muted-foreground">
                            {r.error ?? r.duplicateReason ?? 'Lista para crear'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end">
                  <Button
                    type="button"
                    disabled={importing || (skipDuplicates ? validCount === 0 : validCount + duplicateCount === 0)}
                    onClick={handleConfirmImport}
                  >
                    {importing
                      ? 'Importando...'
                      : `Importar ${skipDuplicates ? validCount : validCount + duplicateCount} registros`}
                  </Button>
                </div>
              </div>
            )}
          </Card>
        )
      ) : !allowExport ? (
        <Card className="p-8 text-center">
          <p className="text-muted-foreground">
            No tienes permiso para exportar datos masivos. Solo los administradores (o gerentes con
            permiso habilitado) pueden exportar CSV.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {exportError && (
            <div className="rounded-control border border-state-lost/30 bg-state-lost/5 px-4 py-3 text-sm text-state-lost">
              {exportError}
            </div>
          )}
          {exportMessage && (
            <div className="flex items-center gap-2 rounded-control border border-state-won/30 bg-state-won/5 px-4 py-3 text-sm text-state-won">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{exportMessage}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {EXPORT_ITEMS.map(({ entity: item, label, description }) => (
              <Card key={item} className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-foreground">{label}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{description}</p>
                </div>
                <Button
                  type="button"
                  disabled={exportingEntity !== null}
                  onClick={() => handleExport(item)}
                >
                  <Download className="h-4 w-4" />
                  {exportingEntity === item ? 'Exportando...' : `Exportar ${label}`}
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
