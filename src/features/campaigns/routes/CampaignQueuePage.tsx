import { useQuery } from '@tanstack/react-query';
import { HELP_LINKS } from '@/lib/help-links';
import { ArrowLeft, Ban, MessageCircle, SkipForward } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Textarea } from '@/components/ui/Field';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  companyBrandingQuery,
  messageTemplatesQuery,
  normalizeWhatsAppPhone,
  renderTemplate,
  useWhatsAppReturn,
  type MessageTemplate,
} from '@/features/messaging';
import { timeAgo } from '@/lib/dates';
import { formatCOP } from '@/lib/format';
import {
  campaignQuery,
  campaignQueueQuery,
  recipientContextQuery,
  type Recipient,
} from '../api/campaigns-api';
import { recipientName } from '../campaign-utils';
import { useCampaignMutations } from '../hooks/useCampaignMutations';

const ACTIVITY_LABELS: Record<string, string> = {
  call: 'Llamada',
  whatsapp: 'WhatsApp',
  visit: 'Visita',
  email: 'Correo',
  meeting: 'Reunión',
  note: 'Nota',
};

function RecipientContextPanel({ recipient }: { recipient: Recipient }) {
  const { company } = useAuth();
  const context = useQuery({
    ...recipientContextQuery(company?.id ?? '', recipient),
    enabled: Boolean(company),
  });

  if (context.isPending)
    return <p className="text-sm text-muted-foreground">Cargando historial…</p>;
  if (context.isError)
    return <p className="text-sm text-state-lost">No pudimos cargar el historial.</p>;

  const { lastActivities, openOpportunities } = context.data;
  return (
    <div className="grid gap-4 text-sm sm:grid-cols-2">
      <div>
        <p className="mb-1 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
          Últimas actividades
        </p>
        {lastActivities.length === 0 ? (
          <p className="text-muted-foreground">Sin actividades.</p>
        ) : (
          <ul className="space-y-1">
            {lastActivities.map((a) => (
              <li key={a.id} className="text-foreground">
                <span className="font-medium">{ACTIVITY_LABELS[a.type] ?? a.type}</span>{' '}
                <span className="text-muted-foreground">· {timeAgo(a.occurred_at)}</span>
                <p className="line-clamp-1 text-muted-foreground">{a.body}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="mb-1 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
          Oportunidades abiertas
        </p>
        {openOpportunities.length === 0 ? (
          <p className="text-muted-foreground">Ninguna.</p>
        ) : (
          <ul className="space-y-1">
            {openOpportunities.map((o) => (
              <li key={o.id} className="flex justify-between gap-2 text-foreground">
                <span className="truncate">{o.name}</span>
                <span className="tabular-nums">{formatCOP(o.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function QueueCard({
  recipient,
  template,
  remaining,
}: {
  recipient: Recipient;
  template: MessageTemplate | undefined;
  remaining: number;
}) {
  const { company, profile } = useAuth();
  const branding = useQuery({
    ...companyBrandingQuery(company?.id ?? ''),
    enabled: Boolean(company),
  });
  const { recordOutcome } = useCampaignMutations();
  const { openWhatsApp, returned, reset } = useWhatsAppReturn();

  const b = branding.data;
  const rendered = template
    ? renderTemplate(template.body, {
        nombre: recipient.first_name,
        apellido: recipient.last_name,
        vendedor: profile?.full_name,
        empresa: b?.trade_name ?? company?.name,
        telefono_empresa: b?.phone,
        whatsapp_empresa: b?.whatsapp,
        direccion: b?.address,
        sitio_web: b?.website,
        horario: b?.business_hours,
        firma: b?.signature,
      })
    : { text: '', missing: [] };
  const [edited, setEdited] = useState<string | null>(null);
  const message = edited ?? rendered.text;

  function record(outcome: 'sent' | 'responded' | 'skipped' | 'do_not_contact') {
    recordOutcome.mutate(
      {
        recipientId: recipient.id,
        outcome,
        body: outcome === 'sent' || outcome === 'responded' ? message : undefined,
      },
      { onSuccess: reset },
    );
  }

  return (
    <Card className="p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[20px] font-semibold text-foreground">{recipientName(recipient)}</h2>
        <p className="text-sm text-muted-foreground tabular-nums">
          {remaining} {remaining === 1 ? 'pendiente' : 'pendientes'}
        </p>
      </div>
      <p className="text-sm text-muted-foreground tabular-nums">
        +{normalizeWhatsAppPhone(recipient.phone) ?? recipient.phone}
      </p>

      <div className="mt-4">
        <RecipientContextPanel recipient={recipient} />
      </div>

      <label
        className="mt-5 mb-1.5 block text-[12px] font-semibold tracking-wide text-muted-foreground uppercase"
        htmlFor={`msg-${recipient.id}`}
      >
        Mensaje
      </label>
      <Textarea
        id={`msg-${recipient.id}`}
        rows={5}
        value={message}
        onChange={(e) => setEdited(e.target.value)}
      />
      {rendered.missing.length > 0 && (
        <p className="mt-1 text-xs text-state-risk">
          Variables sin valor:{' '}
          <span className="font-mono">{rendered.missing.map((v) => `{${v}}`).join(', ')}</span>
        </p>
      )}

      {recordOutcome.isError && (
        <p
          role="alert"
          className="mt-3 rounded-control bg-state-lost/5 px-3 py-2 text-sm text-state-lost"
        >
          {recordOutcome.error.message}{' '}
          <Link to={HELP_LINKS.authorizations} className="font-semibold underline">
            ¿Por qué?
          </Link>
        </p>
      )}

      {returned ? (
        <div className="mt-5 space-y-3" aria-live="polite">
          <p className="text-sm font-medium text-foreground">¿Se envió el mensaje por WhatsApp?</p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={recordOutcome.isPending} onClick={() => record('sent')}>
              Sí, se envió
            </Button>
            <Button
              variant="secondary"
              disabled={recordOutcome.isPending}
              onClick={() => record('responded')}
            >
              Respondió
            </Button>
            <Button variant="ghost" disabled={recordOutcome.isPending} onClick={reset}>
              No se envió
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap gap-2">
          <Button
            disabled={!message.trim() || recordOutcome.isPending}
            onClick={() => openWhatsApp(recipient.phone, message)}
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Abrir WhatsApp
          </Button>
          <Button
            variant="secondary"
            disabled={recordOutcome.isPending}
            onClick={() => record('skipped')}
          >
            <SkipForward className="h-4 w-4" aria-hidden="true" />
            Saltar
          </Button>
          <Button
            variant="ghost"
            disabled={recordOutcome.isPending}
            onClick={() => record('do_not_contact')}
          >
            <Ban className="h-4 w-4" aria-hidden="true" />
            No contactar
          </Button>
        </div>
      )}
    </Card>
  );
}

function AwaitingReply({ recipients }: { recipients: Recipient[] }) {
  const { recordOutcome } = useCampaignMutations();
  if (recipients.length === 0) return null;
  return (
    <Card className="p-5">
      <h2 className="mb-1 text-base font-semibold text-foreground">
        Enviados, esperando respuesta
      </h2>
      <p className="mb-3 text-xs text-muted-foreground">
        Marca a quien te respondió para medir la campaña.
      </p>
      <ul className="divide-y divide-border">
        {recipients.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="text-sm text-foreground">
              {recipientName(r)}{' '}
              {r.sent_at && <span className="text-muted-foreground">· {timeAgo(r.sent_at)}</span>}
            </span>
            <span className="flex gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                disabled={recordOutcome.isPending}
                onClick={() => recordOutcome.mutate({ recipientId: r.id, outcome: 'responded' })}
              >
                Respondió
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={recordOutcome.isPending}
                onClick={() =>
                  recordOutcome.mutate({ recipientId: r.id, outcome: 'do_not_contact' })
                }
              >
                No contactar
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function CampaignQueuePage() {
  const { id = '' } = useParams();
  const { company } = useAuth();
  const companyId = company?.id ?? '';
  const enabled = Boolean(companyId && id);
  const campaign = useQuery({ ...campaignQuery(companyId, id), enabled });
  const queue = useQuery({ ...campaignQueueQuery(companyId, id), enabled });
  const templates = useQuery({ ...messageTemplatesQuery(companyId), enabled: Boolean(companyId) });

  if (campaign.isPending || queue.isPending) return <LoadingState />;
  if (campaign.isError)
    return <ErrorState error={campaign.error} onRetry={() => campaign.refetch()} />;
  if (queue.isError) return <ErrorState error={queue.error} onRetry={() => queue.refetch()} />;
  if (!campaign.data) return <EmptyState message="No encontramos esta campaña." />;

  const c = campaign.data;
  const template = templates.data?.find((t) => t.id === c.template_id);
  const current = queue.data.pending[0];

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to={`/campanas/${c.id}`}
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {c.name}
      </Link>
      <PageHeader
        title="Cola de WhatsApp"
        description="Una persona a la vez. Cada envío queda registrado en su ficha."
      />

      <div className="space-y-4">
        {c.status !== 'active' ? (
          <EmptyState message="La campaña no está activa. Solo se envía mientras está activa." />
        ) : current ? (
          <QueueCard
            key={current.id}
            recipient={current}
            template={template}
            remaining={queue.data.pendingCount}
          />
        ) : (
          <EmptyState message="¡Terminaste la cola! No quedan personas pendientes." />
        )}
        <AwaitingReply recipients={queue.data.awaitingReply} />
      </div>
    </div>
  );
}
