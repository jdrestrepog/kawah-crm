import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, format } from 'date-fns';
import { CalendarClock, Check, Phone } from 'lucide-react';
import { useMemo, useState } from 'react';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { DoNotContactButton, WhatsAppAssistButton } from '@/features/messaging';
import { membersQuery } from '@/features/users';
import { timeAgo, todayInBogota } from '@/lib/dates';
import { AGENDA_TASK_TYPES, isFollowupType, TASK_TYPE_LABELS } from '@/features/tasks';
import type { TaskType } from '@/lib/db';
import { supabase } from '@/lib/supabase';


const teamTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  due_date: z.string(),
  due_time: z.string().nullable(),
  status: z.string(),
  task_type: z
    .enum(['call', 'whatsapp', 'meeting', 'demo', 'other', 'repurchase', 'recommendation'])
    .default('other'),
  assigned_to: z.string(),
  team_id: z.string().nullable(),
  lead_id: z.string().nullable(),
  account_id: z.string().nullable(),
  opportunity_id: z.string().nullable(),
  leads: z
    .object({
      first_name: z.string(),
      last_name: z.string().nullable(),
      phone: z.string().nullable(),
    })
    .nullable()
    .optional(),
  accounts: z.object({ name: z.string(), phone: z.string().nullable() }).nullable().optional(),
});

type TeamTask = z.infer<typeof teamTaskSchema>;

const teamLeadSchema = z.object({
  id: z.string(),
  first_name: z.string(),
  last_name: z.string().nullable(),
  business_name: z.string().nullable(),
  phone: z.string().nullable(),
  owner_id: z.string(),
  team_id: z.string().nullable(),
  created_at: z.string(),
});

export function TeamAgendaPanel({ companyId }: { companyId: string }) {
  const queryClient = useQueryClient();
  const today = todayInBogota();

  const [ownerFilter, setOwnerFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<'' | TaskType>('');
  const [teamFilter, setTeamFilter] = useState('');

  const membersQ = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });

  const teamsQ = useQuery({
    queryKey: ['team_agenda_teams', companyId],
    enabled: Boolean(companyId),
    queryFn: async () => {
      const { data, error } = await supabase.from('teams').select('id, name').order('name');
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  const tasksQ = useQuery({
    queryKey: ['team_agenda_tasks', companyId, today],
    enabled: Boolean(companyId),
    queryFn: async (): Promise<TeamTask[]> => {
      const fromFn = supabase.from.bind(supabase) as unknown as (table: string) => {
        select: (cols: string) => {
          lte: (
            col: string,
            val: string,
          ) => {
            order: (
              col: string,
              opts: { ascending: boolean; nullsFirst?: boolean },
            ) => Promise<{
              data: unknown;
              error: { message: string } | null;
            }>;
          };
        };
      };
      const { data, error } = await fromFn('tasks')
        .select(
          'id, title, due_date, due_time, status, task_type, assigned_to, team_id, lead_id, account_id, opportunity_id, leads(first_name, last_name, phone), accounts(name, phone)',
        )
        .lte('due_date', today)
        .order('due_time', { ascending: true, nullsFirst: false });
      if (error) throw new Error(error.message);
      return z.array(teamTaskSchema).parse(data ?? []);
    },
  });

  const leadsQ = useQuery({
    queryKey: ['team_agenda_leads', companyId],
    enabled: Boolean(companyId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('leads')
        .select('id, first_name, last_name, business_name, phone, owner_id, team_id, created_at')
        .eq('status', 'new')
        .is('first_contact_at', null)
        .is('archived_at', null)
        .order('created_at', { ascending: true })
        .limit(30);
      if (error) throw new Error(error.message);
      return z.array(teamLeadSchema).parse(data ?? []);
    },
  });

  const updateTaskMut = useMutation({
    mutationFn: async ({
      taskId,
      patch,
    }: {
      taskId: string;
      patch: { status?: 'done'; completed_at?: string; due_date?: string; assigned_to?: string };
    }) => {
      const { error } = await supabase.from('tasks').update(patch).eq('id', taskId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team_agenda_tasks', companyId, today] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const members = membersQ.data ?? [];
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m.full_name])), [members]);

  const allTasks = tasksQ.data ?? [];
  // Recompras y recomendaciones salen en los recordatorios, no en la agenda
  const openTasks = allTasks.filter((t) => t.status === 'open' && !isFollowupType(t.task_type));
  const doneTodayCount = allTasks.filter((t) => t.status === 'done' && t.due_date === today).length;
  const overdueCount = openTasks.filter((t) => t.due_date < today).length;
  const leadsWithoutContact = leadsQ.data ?? [];

  const filteredTasks = openTasks.filter((t) => {
    if (ownerFilter && t.assigned_to !== ownerFilter) return false;
    if (typeFilter && t.task_type !== typeFilter) return false;
    if (teamFilter && t.team_id !== teamFilter) return false;
    return true;
  });

  const filteredLeads = leadsWithoutContact.filter((l) => {
    if (ownerFilter && l.owner_id !== ownerFilter) return false;
    if (teamFilter && l.team_id !== teamFilter) return false;
    return true;
  });

  // Agrupar por hora (sin hora al final) y luego por responsable
  const groupedTasks = useMemo(() => {
    const groups = new Map<string, TeamTask[]>();
    const sorted = [...filteredTasks].sort((a, b) => {
      const ta = a.due_time ?? '99:99';
      const tb = b.due_time ?? '99:99';
      if (ta !== tb) return ta.localeCompare(tb);
      return (memberMap.get(a.assigned_to) ?? '').localeCompare(memberMap.get(b.assigned_to) ?? '');
    });
    for (const task of sorted) {
      const key = task.due_time ? task.due_time.slice(0, 5) : 'Sin hora';
      const list = groups.get(key) ?? [];
      list.push(task);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [filteredTasks, memberMap]);

  function reschedule(taskId: string, days: number) {
    const nextDate = format(addDays(new Date(`${today}T12:00:00`), days), 'yyyy-MM-dd');
    updateTaskMut.mutate({ taskId, patch: { due_date: nextDate } });
  }

  return (
    <div className="space-y-6">
      {/* Franja de números del día (sin gráficos) */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Pendientes hoy
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{openTasks.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Hechas hoy
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-state-won">{doneTodayCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Vencidas
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-state-lost">{overdueCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Leads sin contacto
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-state-risk">
            {leadsWithoutContact.length}
          </p>
        </Card>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Filtrar por responsable"
          value={ownerFilter}
          onChange={(e) => setOwnerFilter(e.target.value)}
          className="h-9 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
        >
          <option value="">Todos los responsables</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.full_name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por tipo de tarea"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as '' | TaskType)}
          className="h-9 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
        >
          <option value="">Todos los tipos</option>
          {AGENDA_TASK_TYPES.map((t) => (
            <option key={t} value={t}>
              {TASK_TYPE_LABELS[t]}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por equipo"
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
          className="h-9 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
        >
          <option value="">Todos los equipos</option>
          {(teamsQ.data ?? []).map((tm) => (
            <option key={tm.id} value={tm.id}>
              {tm.name}
            </option>
          ))}
        </select>
      </div>

      {/* Tareas agrupadas por hora */}
      <Card className="p-5 md:p-6 space-y-5">
        <h2 className="text-[20px] font-semibold text-foreground">Agenda del equipo</h2>

        {tasksQ.isLoading ? (
          <LoadingState />
        ) : tasksQ.isError ? (
          <ErrorState error={tasksQ.error} onRetry={() => tasksQ.refetch()} />
        ) : groupedTasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sin tareas pendientes para los filtros seleccionados.
          </p>
        ) : (
          groupedTasks.map(([hourLabel, items]) => (
            <div key={hourLabel} className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <CalendarClock className="h-3.5 w-3.5" />
                {hourLabel}
              </p>
              <ul className="divide-y divide-border">
                {items.map((task) => {
                  const phone = task.leads?.phone ?? task.accounts?.phone ?? null;
                  const firstName = task.leads?.first_name ?? task.accounts?.name ?? task.title;
                  const parent = task.lead_id
                    ? ({ kind: 'lead', id: task.lead_id } as const)
                    : task.account_id
                      ? ({ kind: 'account', id: task.account_id } as const)
                      : task.opportunity_id
                        ? ({ kind: 'opportunity', id: task.opportunity_id } as const)
                        : null;

                  return (
                    <li
                      key={task.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-foreground">
                          {task.title}{' '}
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                            {TASK_TYPE_LABELS[task.task_type]}
                          </span>
                          {task.due_date < today && (
                            <span className="ml-1.5 text-xs font-medium text-state-lost">
                              Vencida ({task.due_date})
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Responsable: {memberMap.get(task.assigned_to) ?? '—'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {parent && (
                          <WhatsAppAssistButton
                            target={{
                              firstName,
                              lastName: task.leads?.last_name,
                              phone,
                              parent,
                            }}
                          />
                        )}
                        {phone && (
                          <a
                            href={`tel:${phone}`}
                            className="inline-flex h-8 items-center gap-1 rounded-control border border-border px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                          >
                            <Phone className="h-3.5 w-3.5" />
                            Llamar
                          </a>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          disabled={updateTaskMut.isPending}
                          onClick={() =>
                            updateTaskMut.mutate({
                              taskId: task.id,
                              patch: { status: 'done', completed_at: new Date().toISOString() },
                            })
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          Hecho
                        </Button>
                        <select
                          aria-label={`Reprogramar ${task.title}`}
                          defaultValue=""
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val) return;
                            reschedule(task.id, Number(val));
                            e.target.value = '';
                          }}
                          className="h-8 rounded-control bg-muted px-2 text-xs text-foreground outline-none"
                        >
                          <option value="">Reprogramar…</option>
                          <option value="1">Mañana</option>
                          <option value="3">En 3 días</option>
                          <option value="7">Próxima semana</option>
                        </select>
                        <select
                          aria-label={`Reasignar ${task.title}`}
                          value={task.assigned_to}
                          onChange={(e) =>
                            updateTaskMut.mutate({
                              taskId: task.id,
                              patch: { assigned_to: e.target.value },
                            })
                          }
                          className="h-8 rounded-control bg-muted px-2 text-xs text-foreground outline-none"
                        >
                          {members.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.full_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </Card>

      {/* Leads nuevos sin primer contacto */}
      <Card className="p-5 md:p-6 space-y-3">
        <h2 className="text-[20px] font-semibold text-foreground">
          Leads nuevos sin primer contacto ({filteredLeads.length})
        </h2>
        {leadsQ.isLoading ? (
          <LoadingState />
        ) : filteredLeads.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Todos los leads nuevos ya tienen primer contacto.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {filteredLeads.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="font-medium text-foreground">
                    {l.business_name || `${l.first_name} ${l.last_name ?? ''}`.trim()}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Esperando {timeAgo(l.created_at)} · Responsable:{' '}
                    {memberMap.get(l.owner_id) ?? '—'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <WhatsAppAssistButton
                    target={{
                      firstName: l.first_name,
                      lastName: l.last_name,
                      phone: l.phone,
                      parent: { kind: 'lead', id: l.id },
                    }}
                  />
                  <DoNotContactButton subjectType="lead" subjectId={l.id} />
                  {l.phone && (
                    <a
                      href={`tel:${l.phone}`}
                      className="inline-flex h-8 items-center gap-1 rounded-control border border-border px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      Llamar
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
