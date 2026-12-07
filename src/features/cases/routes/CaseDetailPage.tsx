import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Select, Textarea } from '@/components/ui/Field';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { ActivityPanel } from '@/features/activities';
import { useAuth } from '@/features/auth/AuthProvider';
import { TaskPanel } from '@/features/tasks';
import { membersQuery } from '@/features/users';
import type { CasePriority, CaseStatus } from '@/lib/db';
import { formatBogotaDateTime } from '@/lib/format';
import { canManageCases } from '@/lib/permissions';
import { caseDetailQuery, caseKeys, updateCase } from '../api/cases-api';
import {
  CASE_PRIORITY_LABELS,
  CASE_PRIORITY_TONES,
  CASE_STATUS_LABELS,
  CASE_STATUS_TONES,
  CASE_TYPE_LABELS,
  SOURCE_SYSTEM_LABELS,
  isCaseOpen,
} from '../case-labels';
import { caseIdSchema, resolveCaseSchema, type ResolveCaseValues } from '../schemas/case-schemas';
import { formatDuration } from '../case-metrics';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="p-5 md:p-6">
      <h2 className="mb-4 text-[20px] font-semibold text-foreground">{title}</h2>
      {children}
    </Card>
  );
}

function DataRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-0.5 text-foreground">{children || '—'}</dd>
    </div>
  );
}

export function CaseDetailPage() {
  const parsed = caseIdSchema.safeParse(useParams().id);
  const id = parsed.success ? parsed.data : '';
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const queryClient = useQueryClient();
  const canManage = profile ? canManageCases(profile.role) : false;

  const kase = useQuery({ ...caseDetailQuery(companyId, id), enabled: Boolean(companyId && id) });
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });
  const [resolving, setResolving] = useState<null | 'resolved' | 'closed'>(null);

  const update = useMutation({
    mutationFn: (values: Parameters<typeof updateCase>[1]) => updateCase(id, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: caseKeys.company(companyId) }),
  });

  const resolveForm = useForm<ResolveCaseValues>({ resolver: zodResolver(resolveCaseSchema), defaultValues: { resolution: '' } });

  if (!parsed.success) return <EmptyState message="La dirección del caso no es válida." />;
  if (kase.isPending) return <LoadingState />;
  if (kase.isError) return <ErrorState error={kase.error} onRetry={() => kase.refetch()} />;
  if (!kase.data)
    return <EmptyState message="No encontramos este caso o no tienes acceso." action={<Link to="/casos" className="text-brand underline">Volver a casos</Link>} />;

  const c = kase.data;
  const open = isCaseOpen(c.status);
  const agents = (members.data ?? []).filter((m) => m.is_active && m.role !== 'sales');
  const assignedName = c.assigned_to ? members.data?.find((m) => m.id === c.assigned_to)?.full_name : 'Sin asignar';

  function openResolve(target: 'resolved' | 'closed') {
    resolveForm.reset({ resolution: c.resolution ?? '' });
    setResolving(target);
  }

  async function submitResolve(values: ResolveCaseValues) {
    if (!resolving) return;
    try {
      await update.mutateAsync({ status: resolving, resolution: values.resolution });
      setResolving(null);
    } catch (error) {
      resolveForm.setError('root', { message: error instanceof Error ? error.message : 'No se pudo guardar.' });
    }
  }

  return (
    <div className="space-y-4">
      <Link to="/casos" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Casos
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-sm text-muted-foreground">Caso #{c.number}</p>
          <h1 className="text-[28px] leading-tight font-bold text-foreground">{c.subject}</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone={CASE_STATUS_TONES[c.status]}>{CASE_STATUS_LABELS[c.status]}</Badge>
            <Badge tone={CASE_PRIORITY_TONES[c.priority]}>Prioridad {CASE_PRIORITY_LABELS[c.priority].toLowerCase()}</Badge>
            <Badge>{CASE_TYPE_LABELS[c.type]}</Badge>
            {c.source_system && <Badge tone="brand">{SOURCE_SYSTEM_LABELS[c.source_system]}</Badge>}
          </div>
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            {open ? (
              <>
                <Button variant="secondary" onClick={() => openResolve('closed')}>
                  Cerrar
                </Button>
                <Button onClick={() => openResolve('resolved')}>Resolver</Button>
              </>
            ) : (
              <Button variant="secondary" disabled={update.isPending} onClick={() => update.mutate({ status: 'in_progress' })}>
                Reabrir
              </Button>
            )}
          </div>
        )}
      </div>

      {update.isError && !resolving && (
        <p role="alert" className="rounded-control bg-state-lost/10 px-3 py-2 text-sm text-state-lost">
          {update.error instanceof Error ? update.error.message : 'No se pudo guardar el cambio.'}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {(c.description || c.resolution) && (
            <Section title="Detalle">
              {c.description && <p className="whitespace-pre-line text-foreground">{c.description}</p>}
              {c.resolution && (
                <div className="mt-4 rounded-control bg-state-won/10 p-3">
                  <p className="text-[12px] font-semibold tracking-wide text-state-won uppercase">Resolución</p>
                  <p className="mt-1 whitespace-pre-line text-foreground">{c.resolution}</p>
                </div>
              )}
            </Section>
          )}
          <Section title="Actividad">
            <ActivityPanel parent={{ kind: 'case', id: c.id }} readOnly={!canManage} invalidateKeys={[caseKeys.detail(companyId, c.id)]} />
          </Section>
        </div>

        <div className="space-y-4">
          {canManage && open && (
            <Section title="Gestión">
              <div className="space-y-4">
                <Field label="Estado">
                  {(p) => (
                    <Select {...p} value={c.status} disabled={update.isPending} onChange={(e) => {
                      const status = e.target.value as CaseStatus;
                      if (status === 'resolved' || status === 'closed') openResolve(status);
                      else update.mutate({ status });
                    }}>
                      {Object.entries(CASE_STATUS_LABELS).map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="Prioridad">
                  {(p) => (
                    <Select {...p} value={c.priority} disabled={update.isPending} onChange={(e) => update.mutate({ priority: e.target.value as CasePriority })}>
                      {Object.entries(CASE_PRIORITY_LABELS).map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="Responsable">
                  {(p) => (
                    <Select {...p} value={c.assigned_to ?? ''} disabled={update.isPending} onChange={(e) => update.mutate({ assigned_to: e.target.value || null })}>
                      <option value="">Sin asignar</option>
                      {agents.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.full_name}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </div>
            </Section>
          )}

          {canManage && (
            <Section title="Tareas">
              <TaskPanel parent={{ kind: 'case', id: c.id }} suggestedTitle={`Seguimiento caso #${c.number}`} />
            </Section>
          )}

          <Section title="Datos">
            <dl className="grid gap-4">
              <DataRow label="Cuenta">
                <Link to={`/cuentas/${c.account_id}`} className="text-brand">
                  {c.accounts?.name}
                </Link>
              </DataRow>
              <DataRow label="Contacto">
                {c.contacts && (
                  <>
                    {`${c.contacts.first_name} ${c.contacts.last_name ?? ''}`.trim()}
                    {c.contacts.phone && (
                      <a href={`tel:${c.contacts.phone}`} className="block text-sm text-brand">
                        {c.contacts.phone}
                      </a>
                    )}
                  </>
                )}
              </DataRow>
              <DataRow label="Responsable">{assignedName}</DataRow>
              <DataRow label="Abierto">{formatBogotaDateTime(c.opened_at)}</DataRow>
              {c.first_response_at && (
                <DataRow label="Primera respuesta">en {formatDuration(c.opened_at, c.first_response_at)}</DataRow>
              )}
              {c.resolved_at && <DataRow label="Resuelto">en {formatDuration(c.opened_at, c.resolved_at)}</DataRow>}
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">
              Las compras recientes del cliente aparecerán aquí cuando se conecte KawahPOS.
            </p>
          </Section>
        </div>
      </div>

      <Dialog
        open={resolving !== null}
        onClose={() => setResolving(null)}
        title={resolving === 'closed' ? `Cerrar caso #${c.number}` : `Resolver caso #${c.number}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setResolving(null)}>
              Cancelar
            </Button>
            <Button type="submit" form="resolve-form" disabled={resolveForm.formState.isSubmitting}>
              {resolving === 'closed' ? 'Cerrar caso' : 'Marcar resuelto'}
            </Button>
          </>
        }
      >
        <form id="resolve-form" onSubmit={resolveForm.handleSubmit(submitResolve)} className="space-y-3" noValidate>
          <Field label="¿Cómo se resolvió?" error={resolveForm.formState.errors.resolution?.message}>
            {(p) => <Textarea {...p} className="min-h-28" {...resolveForm.register('resolution')} />}
          </Field>
          {resolveForm.formState.errors.root && (
            <p role="alert" className="text-sm text-state-lost">{resolveForm.formState.errors.root.message}</p>
          )}
        </form>
      </Dialog>
    </div>
  );
}
