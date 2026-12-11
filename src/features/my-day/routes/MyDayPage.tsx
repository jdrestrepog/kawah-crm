import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Phone, Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState, LoadingState, PageHeader } from '@/components/ui/States';
import { Tabs } from '@/components/ui/Tabs';
import { useAuth } from '@/features/auth/AuthProvider';
import { PendingCampaignsCard } from '@/features/campaigns';
import {
  CASE_PRIORITY_LABELS,
  CASE_PRIORITY_TONES,
  CASE_STATUS_LABELS,
  myOpenCasesQuery,
} from '@/features/cases';
import { myLeadsToContactQuery } from '@/features/leads';
import { WhatsAppAssistButton } from '@/features/messaging';
import { myQuietOpportunitiesQuery, NO_ACTIVITY_DAYS } from '@/features/opportunities';
import { myTasksQuery, TaskFormDialog, TaskItem, type TaskRow } from '@/features/tasks';
import { todayInBogota, timeAgo } from '@/lib/dates';
import { formatBogotaDate, formatCOP } from '@/lib/format';
import { seesWholeCompany } from '@/lib/permissions';
import { RemindersSection } from '../components/RemindersSection';
import { TeamAgendaPanel } from '../components/TeamAgendaPanel';

function Section({
  title,
  count,
  action,
  children,
}: {
  title: string;
  count?: number;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="p-5 md:p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[20px] font-semibold text-foreground">
          {title}
          {count !== undefined && (
            <span className="ml-2 text-sm font-medium text-muted-foreground tabular-nums">
              {count}
            </span>
          )}
        </h2>
        {action}
      </div>
      {children}
    </Card>
  );
}

function TaskGroup({ label, tasks }: { label: string; tasks: TaskRow[] }) {
  if (tasks.length === 0) return null;
  return (
    <div className="mt-4 first:mt-0">
      <p className="mb-1 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <ul className="divide-y divide-border">
        {tasks.map((t) => (
          <TaskItem key={t.id} task={t} />
        ))}
      </ul>
    </div>
  );
}

function greeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat('es-CO', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone: 'America/Bogota',
    }).format(new Date()),
  );
  return hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
}

export function MyDayPage() {
  const { company, profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const companyId = company?.id ?? '';
  const userId = profile?.id ?? '';
  const today = todayInBogota();
  const isSupport = profile?.role === 'support';
  const canSeeTeam = profile ? seesWholeCompany(profile.role) : false;
  const activeTab = canSeeTeam && searchParams.get('tab') === 'equipo' ? 'equipo' : 'mio';
  const enabled = Boolean(companyId && userId);
  const [creating, setCreating] = useState(false);

  const tasks = useQuery({ ...myTasksQuery(companyId, userId, today), enabled });
  const leads = useQuery({
    ...myLeadsToContactQuery(companyId, userId),
    enabled: enabled && !isSupport,
  });
  const cases = useQuery({ ...myOpenCasesQuery(companyId, userId), enabled });
  const quiet = useQuery({
    ...myQuietOpportunitiesQuery(companyId, userId),
    enabled: enabled && !isSupport,
  });

  const overdue = tasks.data?.filter((t) => t.due_date < today) ?? [];
  const dueToday = tasks.data?.filter((t) => t.due_date === today) ?? [];
  const upcoming = tasks.data?.filter((t) => t.due_date > today) ?? [];

  return (
    <div>
      <PageHeader
        title="Hoy"
        description={`${greeting()}, ${profile?.full_name.split(' ')[0] ?? ''}. ${formatBogotaDate(new Date().toISOString(), "EEEE d 'de' MMMM")}.`}
      />

      {canSeeTeam && (
        <Tabs
          label="Vista de Hoy"
          tabs={[
            { value: 'mio', label: 'Mío' },
            { value: 'equipo', label: 'Equipo' },
          ]}
          active={activeTab}
          onChange={(tab) => setSearchParams({ tab })}
        />
      )}

      {activeTab === 'equipo' ? (
        <div className="space-y-4">
          <RemindersSection scope="team" />
          <TeamAgendaPanel companyId={companyId} />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <Section
              title="Tareas"
              count={overdue.length + dueToday.length}
              action={
                <Button size="sm" variant="secondary" onClick={() => setCreating(true)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Nueva
                </Button>
              }
            >
              {tasks.isPending ? (
                <LoadingState />
              ) : tasks.isError ? (
                <ErrorState error={tasks.error} onRetry={() => tasks.refetch()} />
              ) : tasks.data.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nada pendiente. Agenda el siguiente paso con tus clientes.
                </p>
              ) : (
                <>
                  <TaskGroup label="Vencidas" tasks={overdue} />
                  <TaskGroup label="Hoy" tasks={dueToday} />
                  <TaskGroup label="Próximos 7 días" tasks={upcoming} />
                </>
              )}
            </Section>
          </div>

          <div className="space-y-4 lg:col-span-2">
            <RemindersSection scope="mine" />
            <PendingCampaignsCard />
            {!isSupport && (
              <Section title="Leads por contactar" count={leads.data?.length}>
                {leads.isPending ? (
                  <LoadingState />
                ) : leads.isError ? (
                  <ErrorState error={leads.error} onRetry={() => leads.refetch()} />
                ) : leads.data.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Todos tus leads nuevos ya tienen primer contacto.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {leads.data.map((l) => (
                      <li
                        key={l.id}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <Link
                            to={`/leads?q=${encodeURIComponent(l.first_name)}`}
                            className="block truncate font-medium text-foreground hover:text-brand"
                          >
                            {l.business_name || `${l.first_name} ${l.last_name ?? ''}`.trim()}
                          </Link>
                          <div className="mt-1">
                            <WhatsAppAssistButton
                              target={{
                                firstName: l.first_name,
                                lastName: l.last_name,
                                phone: l.phone,
                                parent: { kind: 'lead', id: l.id },
                              }}
                            />
                          </div>
                          <p className="flex items-center gap-2 text-xs text-muted-foreground">
                            {l.is_inbound && <Badge tone="risk">Entrante</Badge>}
                            {timeAgo(l.created_at)}
                          </p>
                        </div>
                        {l.phone && (
                          <a
                            href={`tel:${l.phone}`}
                            aria-label={`Llamar a ${l.first_name}`}
                            className="rounded-control p-2 text-muted-foreground hover:bg-accent hover:text-brand"
                          >
                            <Phone className="h-4 w-4" />
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            )}

            {!isSupport && (
              <Section title="Oportunidades sin actividad" count={quiet.data?.length}>
                {quiet.isPending ? (
                  <LoadingState />
                ) : quiet.isError ? (
                  <ErrorState error={quiet.error} onRetry={() => quiet.refetch()} />
                ) : quiet.data.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Todas tus oportunidades tuvieron actividad en los últimos {NO_ACTIVITY_DAYS}{' '}
                    días.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {quiet.data.map((o) => (
                      <li key={o.id} className="py-2.5 first:pt-0 last:pb-0">
                        <Link
                          to={`/cuentas/${o.account_id}`}
                          className="flex items-center justify-between gap-3 hover:text-brand"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">{o.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {o.pipeline_stages?.name} ·{' '}
                              {o.last_activity_at
                                ? `última actividad ${timeAgo(o.last_activity_at)}`
                                : 'sin actividad'}
                            </p>
                          </div>
                          <span className="flex items-center gap-1 text-sm font-semibold text-foreground tabular-nums">
                            {formatCOP(o.amount)}
                            <ChevronRight
                              className="h-4 w-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            )}

            {(isSupport || (cases.data?.length ?? 0) > 0) && (
              <Section title="Casos asignados" count={cases.data?.length}>
                {cases.isPending ? (
                  <LoadingState />
                ) : cases.isError ? (
                  <ErrorState error={cases.error} onRetry={() => cases.refetch()} />
                ) : cases.data.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No tienes casos abiertos.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {cases.data.map((k) => (
                      <li key={k.id} className="py-2.5 first:pt-0 last:pb-0">
                        <Link
                          to={`/casos/${k.id}`}
                          className="flex items-center justify-between gap-3 hover:text-brand"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">
                              <span className="mr-1.5 font-mono text-xs text-muted-foreground">
                                #{k.number}
                              </span>
                              {k.subject}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {k.accounts?.name} · {CASE_STATUS_LABELS[k.status]} ·{' '}
                              {timeAgo(k.opened_at)}
                            </p>
                          </div>
                          {k.priority !== 'normal' && (
                            <Badge tone={CASE_PRIORITY_TONES[k.priority]}>
                              {CASE_PRIORITY_LABELS[k.priority]}
                            </Badge>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            )}
          </div>
        </div>
      )}

      <TaskFormDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
