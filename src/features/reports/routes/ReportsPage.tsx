import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { ErrorState, LoadingState, PageHeader } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';
import { membersQuery } from '@/features/users';
import { formatDueDate, todayInBogota } from '@/lib/dates';
import { formatCOP } from '@/lib/format';
import {
  casesReport,
  firstContactReport,
  funnelReport,
  reportFiltersSchema,
  weeklyReport,
  wonLostReport,
  type ReportParams,
} from '../api/reports-api';
import {
  HBarChart,
  ReportSection,
  SimpleTable,
  StatTile,
  TargetValue,
  Td,
} from '../components/ReportParts';
import { TARGETS, pct, presetRanges, summarizeWonLost, targetState } from '../report-math';

const CASE_TYPE_LABELS: Record<string, string> = {
  support_request: 'Solicitud de soporte',
  question: 'Consulta',
  incident: 'Incidente',
};

function QueryBlock<T>({
  query,
  children,
}: {
  query: { isPending: boolean; isError: boolean; error: unknown; data?: T; refetch: () => unknown };
  children: (data: T) => React.ReactNode;
}) {
  if (query.isPending) return <LoadingState />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  return <>{children(query.data as T)}</>;
}

export function ReportsPage() {
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const role = profile?.role;
  const isSupport = role === 'support';
  const canFilterOwner = role === 'admin' || role === 'manager';
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => reportFiltersSchema.parse(Object.fromEntries(params)), [params]);
  const today = todayInBogota();
  const presets = presetRanges(today);
  const range = { from: filters.desde ?? presets[1].range.from, to: filters.hasta ?? today };
  const p: ReportParams = { ...range, owner: filters.responsable };
  const enabled = Boolean(companyId);
  const commercial = enabled && !isSupport;

  const members = useQuery({ ...membersQuery(companyId), enabled });
  const funnel = useQuery({ ...funnelReport(companyId, filters.responsable), enabled: commercial });
  const wonLost = useQuery({ ...wonLostReport(companyId, p), enabled: commercial });
  const weekly = useQuery({ ...weeklyReport(companyId, p), enabled: commercial });
  const firstContact = useQuery({ ...firstContactReport(companyId, p), enabled: commercial });
  const cases = useQuery({ ...casesReport(companyId, p), enabled });

  function setFilter(next: Record<string, string | undefined>) {
    const merged = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (!v) merged.delete(k);
      else merged.set(k, v);
    }
    setParams(merged, { replace: true });
  }

  const fcTotals = (firstContact.data ?? []).reduce(
    (acc, r) => ({
      inbound: acc.inbound + r.inbound_leads,
      within: acc.within + r.within_one_hour,
    }),
    { inbound: 0, within: 0 },
  );
  const fcPct = pct(fcTotals.within, fcTotals.inbound);
  const wl = summarizeWonLost(wonLost.data ?? []);
  const openCases = (cases.data ?? []).reduce((s, r) => s + r.open_now, 0);
  const urgentCases = (cases.data ?? []).reduce((s, r) => s + r.open_urgent_high, 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reportes"
        description={
          role === 'sales'
            ? 'Tus resultados y los de tu equipo.'
            : isSupport
              ? 'Casos de soporte.'
              : 'Resultados de toda la empresa.'
        }
      />

      {/* Filtros en una fila, sobre todos los reportes; viven en la URL */}
      <div className="flex flex-wrap items-end gap-2">
        {presets.map((preset) => {
          const active = preset.range.from === range.from && preset.range.to === range.to;
          return (
            <Button
              key={preset.key}
              size="sm"
              variant={active ? 'primary' : 'secondary'}
              aria-pressed={active}
              onClick={() => setFilter({ desde: preset.range.from, hasta: preset.range.to })}
            >
              {preset.label}
            </Button>
          );
        })}
        <Input
          type="date"
          aria-label="Desde"
          className="h-8 w-auto text-sm"
          value={range.from}
          max={range.to}
          onChange={(e) => setFilter({ desde: e.target.value })}
        />
        <Input
          type="date"
          aria-label="Hasta"
          className="h-8 w-auto text-sm"
          value={range.to}
          min={range.from}
          max={today}
          onChange={(e) => setFilter({ hasta: e.target.value })}
        />
        {canFilterOwner && (
          <Select
            aria-label="Vendedor"
            className="h-8 w-auto text-sm"
            value={filters.responsable ?? ''}
            onChange={(e) => setFilter({ responsable: e.target.value || undefined })}
          >
            <option value="">Todos los vendedores</option>
            {(members.data ?? [])
              .filter((m) => m.role !== 'support')
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name}
                </option>
              ))}
          </Select>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {!isSupport && (
          <>
            <StatTile
              label="Ganado"
              value={formatCOP(wl.wonAmount)}
              hint={`${wl.wonCount} oportunidades`}
            />
            <StatTile
              label="Tasa de cierre"
              value={wl.winRate === null ? '—' : `${wl.winRate} %`}
              hint={`${wl.wonCount} ganadas · ${wl.lostCount} perdidas`}
            />
            <StatTile
              label="Primer contacto < 1 h hábil"
              value={fcPct === null ? '—' : `${fcPct} %`}
              hint={`Meta ${TARGETS.firstContactPct} % · ${fcTotals.inbound} entrantes`}
              state={targetState(fcPct, TARGETS.firstContactPct)}
            />
          </>
        )}
        <StatTile
          label="Casos abiertos"
          value={String(openCases)}
          hint={`${urgentCases} con prioridad alta o urgente`}
        />
      </div>

      {!isSupport && (
        <div className="grid gap-4 lg:grid-cols-2">
          <ReportSection
            title="Embudo por etapa"
            description="Oportunidades abiertas hoy, por valor."
          >
            <QueryBlock query={funnel}>
              {(rows) =>
                rows.every((r) => r.opportunities === 0) ? (
                  <p className="text-sm text-muted-foreground">No hay oportunidades abiertas.</p>
                ) : (
                  <HBarChart
                    ariaLabel="Valor abierto por etapa"
                    data={rows.map((r) => ({
                      key: r.stage_id,
                      label: r.stage_name,
                      value: r.amount,
                      valueLabel: formatCOP(r.amount),
                      detail: `${r.opportunities} oportunidades · probabilidad ${r.probability} % · ponderado ${formatCOP((r.amount * r.probability) / 100)}`,
                    }))}
                  />
                )
              }
            </QueryBlock>
          </ReportSection>

          <ReportSection
            title="Motivos de pérdida"
            description={`${wl.lostCount} perdidas · ${formatCOP(wl.lostAmount)}`}
          >
            <QueryBlock query={wonLost}>
              {() =>
                wl.lostReasons.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Sin oportunidades perdidas en el periodo.
                  </p>
                ) : (
                  <HBarChart
                    ariaLabel="Oportunidades perdidas por motivo"
                    data={wl.lostReasons.map((r) => ({
                      key: r.reason,
                      label: r.reason,
                      value: r.count,
                      valueLabel: String(r.count),
                      detail: `${pct(r.count, wl.lostCount)} % de las perdidas`,
                    }))}
                  />
                )
              }
            </QueryBlock>
          </ReportSection>
        </div>
      )}

      {!isSupport && (
        <ReportSection
          title="Metas semanales por vendedor"
          description={`Meta: ${TARGETS.newLeadsPerWeek} prospectos y ${TARGETS.demosPerWeek} demostraciones por semana.`}
        >
          <QueryBlock query={weekly}>
            {(rows) =>
              rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Sin prospectos ni demostraciones en el periodo.
                </p>
              ) : (
                <SimpleTable head={['Semana', 'Vendedor', 'Prospectos', 'Demostraciones']}>
                  {rows.map((r) => (
                    <tr key={`${r.week_start}-${r.owner_id}`}>
                      <Td first>Semana del {formatDueDate(r.week_start, '')}</Td>
                      <Td>{r.owner_name ?? '—'}</Td>
                      <Td>
                        <TargetValue
                          value={r.new_leads}
                          target={TARGETS.newLeadsPerWeek}
                          state={targetState(r.new_leads, TARGETS.newLeadsPerWeek)}
                        />
                      </Td>
                      <Td>
                        <TargetValue
                          value={r.demos}
                          target={TARGETS.demosPerWeek}
                          state={targetState(r.demos, TARGETS.demosPerWeek)}
                        />
                      </Td>
                    </tr>
                  ))}
                </SimpleTable>
              )
            }
          </QueryBlock>
          <p className="mt-3 text-xs text-muted-foreground">
            La semana en curso todavía no termina: su cumplimiento es parcial.
          </p>
        </ReportSection>
      )}

      {!isSupport && (
        <ReportSection
          title="Primer contacto de entrantes"
          description={`Meta: ${TARGETS.firstContactPct} % en menos de 1 hora hábil (lunes a viernes, 8:00 a 18:00).`}
        >
          <QueryBlock query={firstContact}>
            {(rows) =>
              rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin leads entrantes en el periodo.</p>
              ) : (
                <SimpleTable
                  head={['Vendedor', 'Entrantes', 'Contactados', 'En < 1 h hábil', 'Promedio']}
                >
                  {rows.map((r) => {
                    const value = pct(r.within_one_hour, r.inbound_leads);
                    return (
                      <tr key={r.owner_id}>
                        <Td first>{r.owner_name ?? '—'}</Td>
                        <Td>{r.inbound_leads}</Td>
                        <Td>{r.contacted}</Td>
                        <Td>
                          <TargetValue
                            value={value}
                            target={TARGETS.firstContactPct}
                            state={targetState(value, TARGETS.firstContactPct)}
                            suffix=" %"
                          />
                        </Td>
                        <Td>
                          {r.avg_business_minutes === null ? '—' : `${r.avg_business_minutes} min`}
                        </Td>
                      </tr>
                    );
                  })}
                </SimpleTable>
              )
            }
          </QueryBlock>
        </ReportSection>
      )}

      <ReportSection title="Casos" description="Abiertos hoy y desempeño del periodo.">
        <QueryBlock query={cases}>
          {(rows) =>
            rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin casos.</p>
            ) : (
              <SimpleTable
                head={[
                  'Tipo',
                  'Abiertos',
                  'Alta/urgente',
                  'Creados',
                  'Resueltos',
                  'Primera respuesta',
                  'Resolución',
                ]}
              >
                {rows.map((r) => (
                  <tr key={r.case_type}>
                    <Td first>{CASE_TYPE_LABELS[r.case_type] ?? r.case_type}</Td>
                    <Td>{r.open_now}</Td>
                    <Td>{r.open_urgent_high}</Td>
                    <Td>{r.created_in_period}</Td>
                    <Td>{r.resolved_in_period}</Td>
                    <Td>
                      {r.avg_first_response_hours === null
                        ? '—'
                        : `${r.avg_first_response_hours} h`}
                    </Td>
                    <Td>{r.avg_resolution_hours === null ? '—' : `${r.avg_resolution_hours} h`}</Td>
                  </tr>
                ))}
              </SimpleTable>
            )
          }
        </QueryBlock>
        <p className="mt-3 text-xs text-muted-foreground">Tiempos promedio en horas calendario.</p>
      </ReportSection>

      {!isSupport && (
        <ReportSection title="Clientes con más compras">
          <p className="text-sm text-muted-foreground">
            Disponible cuando se conecte la sincronización con KawahPOS.
          </p>
        </ReportSection>
      )}
    </div>
  );
}
