import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Mail, Pencil, Phone, Plus, Repeat, Star } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { ActivityPanel } from '@/features/activities';
import { useAuth } from '@/features/auth/AuthProvider';
import { TagList } from '@/features/tags';
import {
  accountCasesQuery,
  CASE_STATUS_LABELS,
  CASE_STATUS_TONES,
  CaseFormDialog,
} from '@/features/cases';
import { ConsentControl, DoNotContactButton, WhatsAppAssistButton } from '@/features/messaging';
import { AccountPosPurchasesPanel } from '@/features/pos-integration';
import { ScheduleFollowupDialog, TaskPanel } from '@/features/tasks';
import { membersQuery } from '@/features/users';
import { formatBogotaDate, formatCOP } from '@/lib/format';
import { canManageCases } from '@/lib/permissions';
import { accountDetailQuery, accountKeys, archiveAccount, type AccountDetail } from '../api/accounts-api';
import { ACCOUNT_KIND_LABELS, ACCOUNT_STATUS_LABELS, ACCOUNT_STATUS_TONES } from '../account-labels';
import { AccountFormDialog } from '../components/AccountFormDialog';
import { ContactFormDialog } from '../components/ContactFormDialog';
import { accountIdSchema } from '../schemas/account-schemas';

const SOURCE_LABELS = { kawahpos: 'KawahPOS', kawahtech: 'Kawah Tech' } as const;
const OPP_STATUS = {
  open: { label: 'Abierta', tone: 'neutral' },
  won: { label: 'Ganada', tone: 'won' },
  lost: { label: 'Perdida', tone: 'lost' },
} as const;

type Contact = AccountDetail['contacts'][number];

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card className="p-5 md:p-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-[20px] font-semibold text-foreground">{title}</h2>
        {action}
      </div>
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

export function AccountDetailPage() {
  const params = useParams();
  const parsedId = accountIdSchema.safeParse(params.id);
  const id = parsedId.success ? parsedId.data : '';
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const account = useQuery({ ...accountDetailQuery(companyId, id), enabled: Boolean(companyId && id) });
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });
  const [editing, setEditing] = useState(false);
  const [contact, setContact] = useState<Contact | null | undefined>(undefined);
  const [archiving, setArchiving] = useState(false);
  const [creatingCase, setCreatingCase] = useState(false);
  const [schedulingFollowup, setSchedulingFollowup] = useState(false);
  const cases = useQuery({ ...accountCasesQuery(companyId, id), enabled: Boolean(companyId && id) });

  const archive = useMutation({
    mutationFn: () => archiveAccount(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: accountKeys.company(companyId) });
      navigate('/cuentas');
    },
  });

  if (!parsedId.success) return <EmptyState message="La dirección de la cuenta no es válida." />;
  if (account.isPending) return <LoadingState />;
  if (account.isError) return <ErrorState error={account.error} onRetry={() => account.refetch()} />;
  if (!account.data)
    return (
      <EmptyState
        message="No encontramos esta cuenta o no tienes acceso a ella."
        action={<Link to="/cuentas" className="text-brand underline">Volver a cuentas</Link>}
      />
    );

  const a = account.data;
  const contacts = a.contacts.filter((c) => !c.archived_at).sort((x, y) => Number(y.is_primary) - Number(x.is_primary));
  const opportunities = [...a.opportunities].sort((x, y) => y.stage_changed_at.localeCompare(x.stage_changed_at));
  const owner = members.data?.find((m) => m.id === a.owner_id)?.full_name;
  const canSeeOpportunities = profile?.role !== 'support';

  return (
    <div className="space-y-4">
      <Link to="/cuentas" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Cuentas
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-tight font-bold text-foreground">{a.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge tone={ACCOUNT_STATUS_TONES[a.status]}>{ACCOUNT_STATUS_LABELS[a.status]}</Badge>
            <Badge>{ACCOUNT_KIND_LABELS[a.kind]}</Badge>
            {a.source_system && <Badge tone="brand">Origen: {SOURCE_LABELS[a.source_system]}</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canSeeOpportunities && (
            <Button variant="secondary" onClick={() => setSchedulingFollowup(true)}>
              <Repeat className="h-4 w-4" aria-hidden="true" />
              Programar recompra
            </Button>
          )}
          <Button variant="destructive" onClick={() => setArchiving(true)}>
            Archivar
          </Button>
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Editar
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Section title="Actividad">
            <ActivityPanel parent={{ kind: 'account', id: a.id }} invalidateKeys={[accountKeys.detail(companyId, a.id)]} />
          </Section>

          <Section
            title="Contactos"
            action={
              <Button size="sm" variant="secondary" onClick={() => setContact(null)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Agregar
              </Button>
            }
          >
            {contacts.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin contactos. Agrega a la persona con quien hablas.</p>
            ) : (
              <ul className="divide-y divide-border">
                {contacts.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 font-semibold text-foreground">
                        {`${c.first_name} ${c.last_name ?? ''}`.trim()}
                        {c.is_primary && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-brand">
                            <Star className="h-3 w-3" aria-hidden="true" />
                            Principal
                          </span>
                        )}
                      </p>
                      {c.job_title && <p className="text-sm text-muted-foreground">{c.job_title}</p>}
                      <TagList tags={c.tags} />
                      <div className="mt-1 flex flex-wrap gap-x-4 text-sm text-muted-foreground">
                        {c.phone && (
                          <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1 hover:text-brand">
                            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                            {c.phone}
                          </a>
                        )}
                        {c.email && (
                          <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1 hover:text-brand">
                            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                            {c.email}
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <WhatsAppAssistButton
                        target={{
                          firstName: c.first_name,
                          lastName: c.last_name,
                          phone: c.phone,
                          parent: { kind: 'account', id: a.id },
                          contactId: c.id,
                        }}
                      />
                      <ConsentControl
                        subject={{ type: 'contact', id: c.id }}
                        name={[c.first_name, c.last_name].filter(Boolean).join(' ')}
                      />
                      <DoNotContactButton subjectType="contact" subjectId={c.id} />
                      <Button variant="ghost" size="sm" aria-label={`Editar ${c.first_name}`} onClick={() => setContact(c)}>
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {canSeeOpportunities && (
            <Section title="Oportunidades" action={<Link to="/oportunidades" className="text-sm text-brand underline">Ver tablero</Link>}>
              {opportunities.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin oportunidades.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {opportunities.map((o) => (
                    <li key={o.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{o.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {o.pipeline_stages?.name} · {formatBogotaDate(o.closed_at ?? o.stage_changed_at)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-foreground tabular-nums">{formatCOP(o.amount)}</span>
                        <Badge tone={OPP_STATUS[o.status].tone}>{OPP_STATUS[o.status].label}</Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          )}

          <Section
            title="Casos"
            action={
              profile && canManageCases(profile.role) ? (
                <Button size="sm" variant="secondary" onClick={() => setCreatingCase(true)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Nuevo caso
                </Button>
              ) : undefined
            }
          >
            {cases.data && cases.data.length > 0 ? (
              <ul className="divide-y divide-border">
                {cases.data.map((k) => (
                  <li key={k.id} className="py-3 first:pt-0 last:pb-0">
                    <Link to={`/casos/${k.id}`} className="flex items-center justify-between gap-3 hover:text-brand">
                      <span className="min-w-0 truncate">
                        <span className="mr-2 font-mono text-sm text-muted-foreground">#{k.number}</span>
                        {k.subject}
                      </span>
                      <Badge tone={CASE_STATUS_TONES[k.status]}>{CASE_STATUS_LABELS[k.status]}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Sin casos.</p>
            )}
          </Section>

          <AccountPosPurchasesPanel companyId={companyId} accountId={a.id} />
        </div>

        <div className="space-y-4">
        <Section title="Tareas">
          <TaskPanel parent={{ kind: 'account', id: a.id }} suggestedTitle={`Seguimiento a ${a.name}`} />
        </Section>
        <Section title="Datos">
          <dl className="grid gap-4">
            <DataRow label={a.document_type ?? 'Documento'}>
              {a.document && <span className="font-mono">{a.document}</span>}
            </DataRow>
            <DataRow label="Teléfono">{a.phone && <a href={`tel:${a.phone}`} className="text-brand">{a.phone}</a>}</DataRow>
            <DataRow label="Correo">{a.email && <a href={`mailto:${a.email}`} className="text-brand break-all">{a.email}</a>}</DataRow>
            <DataRow label="Ciudad">{a.city}</DataRow>
            <DataRow label="Dirección">{a.address}</DataRow>
            <DataRow label="Sector">{a.industry}</DataRow>
            <DataRow label="Etiquetas">{a.tags.length > 0 && <TagList tags={a.tags} />}</DataRow>
            <DataRow label="Responsable">{owner}</DataRow>
            <DataRow label="Creada">{formatBogotaDate(a.created_at)}</DataRow>
            {a.notes && <DataRow label="Notas"><span className="whitespace-pre-line">{a.notes}</span></DataRow>}
          </dl>
        </Section>
        </div>
      </div>

      <AccountFormDialog open={editing} onClose={() => setEditing(false)} account={a} />
      <CaseFormDialog open={creatingCase} onClose={() => setCreatingCase(false)} account={{ id: a.id, name: a.name }} />
      <ScheduleFollowupDialog
        open={schedulingFollowup}
        onClose={() => setSchedulingFollowup(false)}
        target={{ accountId: a.id, ownerId: a.owner_id }}
      />
      <ContactFormDialog accountId={a.id} contact={contact} isFirst={contacts.length === 0} onClose={() => setContact(undefined)} />
      <Dialog
        open={archiving}
        onClose={() => setArchiving(false)}
        title={`Archivar ${a.name}`}
        description="Deja de aparecer en listas y búsquedas. No se borra nada: contactos, oportunidades e historial se conservan."
        footer={
          <>
            <Button variant="ghost" onClick={() => setArchiving(false)}>
              Cancelar
            </Button>
            <Button variant="destructive-solid" disabled={archive.isPending} onClick={() => archive.mutate()}>
              Archivar
            </Button>
          </>
        }
      >
        {archive.isError && (
          <p role="alert" className="text-sm text-state-lost">
            {archive.error instanceof Error ? archive.error.message : 'No se pudo archivar.'}
          </p>
        )}
      </Dialog>
    </div>
  );
}
