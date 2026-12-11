import { useQuery } from '@tanstack/react-query';
import { HELP_LINKS } from '@/lib/help-links';
import { ArrowLeft, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';
import { messageTemplatesQuery } from '@/features/messaging';
import { membersQuery } from '@/features/users';
import { formatBogotaDate, formatCOP } from '@/lib/format';
import { canManageCampaigns } from '@/lib/permissions';
import {
  campaignQuery,
  campaignReportQuery,
  segmentPreviewQuery,
  segmentsQuery,
  type Campaign,
} from '../api/campaigns-api';
import {
  CAMPAIGN_STATUS_LABELS,
  CAMPAIGN_STATUS_TONES,
  percent,
  sumReport,
} from '../campaign-utils';
import { useCampaignMutations } from '../hooks/useCampaignMutations';

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1 text-2xl font-bold text-foreground tabular-nums">{value}</p>
    </div>
  );
}

function ActivateDialog({
  campaign,
  open,
  onClose,
}: {
  campaign: Campaign;
  open: boolean;
  onClose: () => void;
}) {
  const { company } = useAuth();
  const companyId = company?.id ?? '';
  const segments = useQuery({ ...segmentsQuery(companyId), enabled: open && Boolean(companyId) });
  const segment = segments.data?.find((s) => s.id === campaign.segment_id);
  const preview = useQuery({
    ...segmentPreviewQuery(companyId, segment?.entity ?? 'lead', segment?.filters ?? {}),
    enabled: open && Boolean(segment),
  });
  const { activate } = useCampaignMutations();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Activar campaña"
      description="La lista de personas se congela ahora: quien entre al segmento después no se agrega."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={activate.isPending || !preview.data || preview.data.eligible === 0}
            onClick={() => activate.mutate(campaign.id, { onSuccess: onClose })}
          >
            Activar
          </Button>
        </>
      }
    >
      {preview.isPending ? (
        <LoadingState label="Calculando destinatarios…" />
      ) : preview.isError ? (
        <ErrorState error={preview.error} />
      ) : (
        <div className="space-y-2 text-sm">
          <p className="text-foreground">
            <span className="text-2xl font-bold tabular-nums">{preview.data.eligible}</span>{' '}
            personas entran a la cola.
          </p>
          <p className="text-muted-foreground tabular-nums">
            Quedan fuera: {preview.data.no_phone} sin teléfono válido, {preview.data.no_consent} sin
            autorización y {preview.data.do_not_contact} que pidieron no ser contactadas.{' '}
            <Link to={HELP_LINKS.authorizations} className="text-brand underline">
              Cómo conseguir más autorizaciones
            </Link>
          </p>
          {preview.data.eligible === 0 && (
            <p className="text-state-lost">
              No hay nadie a quien enviar. Revisa el segmento o las autorizaciones.
            </p>
          )}
        </div>
      )}
      {activate.isError && (
        <p role="alert" className="mt-3 text-sm text-state-lost">
          {activate.error.message}
        </p>
      )}
    </Dialog>
  );
}

function CampaignReport({ campaign }: { campaign: Campaign }) {
  const { company } = useAuth();
  const companyId = company?.id ?? '';
  const report = useQuery({
    ...campaignReportQuery(companyId, campaign.id),
    enabled: Boolean(companyId),
  });

  if (report.isPending) return <LoadingState />;
  if (report.isError) return <ErrorState error={report.error} onRetry={() => report.refetch()} />;
  if (report.data.length === 0) return <EmptyState message="Todavía no hay datos." />;

  const totals = sumReport(report.data);
  const goal = campaign.target_count;

  return (
    <div className="space-y-4">
      <Card className="grid grid-cols-2 gap-5 p-5 md:grid-cols-5">
        <Stat label="Enviados" value={`${totals.sent} de ${totals.total}`} />
        <Stat label="Respondieron" value={`${percent(totals.responded, totals.sent)} %`} />
        <Stat label="Oportunidades" value={totals.opportunities} />
        <Stat label="Ganadas" value={totals.won} />
        <Stat label="Valor ganado" value={formatCOP(totals.won_amount)} />
      </Card>
      {goal && (
        <Card className="p-5">
          <p className="text-sm text-foreground">
            Meta: <span className="font-semibold tabular-nums">{totals.sent}</span> de{' '}
            <span className="tabular-nums">{goal}</span> envíos ({percent(totals.sent, goal)} %)
          </p>
          <div
            className="mt-2 h-2 overflow-hidden rounded-chip bg-muted"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent(totals.sent, goal)}
            aria-label="Avance hacia la meta"
          >
            <div className="h-full bg-brand" style={{ width: `${percent(totals.sent, goal)}%` }} />
          </div>
        </Card>
      )}
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Resultados por responsable</caption>
          <thead>
            <tr className="border-b border-border text-left text-[12px] tracking-wide text-muted-foreground uppercase">
              <th className="px-4 py-3 font-semibold">Responsable</th>
              <th className="px-4 py-3 text-right font-semibold">Pendientes</th>
              <th className="px-4 py-3 text-right font-semibold">Enviados</th>
              <th className="px-4 py-3 text-right font-semibold">Respondieron</th>
              <th className="px-4 py-3 text-right font-semibold">Oportunidades</th>
              <th className="px-4 py-3 text-right font-semibold">Ganadas</th>
              <th className="px-4 py-3 text-right font-semibold">Valor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border tabular-nums">
            {report.data.map((r) => (
              <tr key={r.assigned_to}>
                <td className="px-4 py-3 text-foreground">{r.full_name}</td>
                <td className="px-4 py-3 text-right">{r.pending}</td>
                <td className="px-4 py-3 text-right">{r.sent}</td>
                <td className="px-4 py-3 text-right">{r.responded}</td>
                <td className="px-4 py-3 text-right">{r.opportunities}</td>
                <td className="px-4 py-3 text-right">{r.won}</td>
                <td className="px-4 py-3 text-right">{formatCOP(r.won_amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="text-xs text-muted-foreground">
        Una oportunidad cuenta para la campaña si se creó en los 30 días siguientes al envío, sobre
        el mismo lead o la misma cuenta.
      </p>
    </div>
  );
}

export function CampaignDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const canManage = profile ? canManageCampaigns(profile.role) : false;
  const campaign = useQuery({ ...campaignQuery(companyId, id), enabled: Boolean(companyId && id) });
  const templates = useQuery({ ...messageTemplatesQuery(companyId), enabled: Boolean(companyId) });
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });
  const { setStatus, deleteDraft } = useCampaignMutations();
  const [activating, setActivating] = useState(false);

  if (campaign.isPending) return <LoadingState />;
  if (campaign.isError)
    return <ErrorState error={campaign.error} onRetry={() => campaign.refetch()} />;
  if (!campaign.data) return <EmptyState message="No encontramos esta campaña." />;

  const c = campaign.data;
  const template = templates.data?.find((t) => t.id === c.template_id);
  const owner = members.data?.find((m) => m.id === c.assigned_to);
  const statusError = setStatus.error ?? deleteDraft.error;

  return (
    <div>
      <Link
        to="/campanas"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Campañas
      </Link>
      <PageHeader
        title={c.name}
        description={c.goal ?? undefined}
        actions={
          <>
            {c.status === 'active' && (
              <Button onClick={() => navigate(`/campanas/${c.id}/cola`)}>
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Ir a la cola
              </Button>
            )}
            {canManage && c.status === 'draft' && (
              <>
                <Button
                  variant="ghost"
                  disabled={deleteDraft.isPending}
                  onClick={() =>
                    deleteDraft.mutate(c.id, { onSuccess: () => navigate('/campanas') })
                  }
                >
                  Eliminar borrador
                </Button>
                <Button onClick={() => setActivating(true)}>Activar</Button>
              </>
            )}
            {canManage && c.status === 'active' && (
              <Button
                variant="secondary"
                onClick={() => setStatus.mutate({ id: c.id, status: 'paused' })}
              >
                Pausar
              </Button>
            )}
            {canManage && c.status === 'paused' && (
              <Button
                variant="secondary"
                onClick={() => setStatus.mutate({ id: c.id, status: 'active' })}
              >
                Reanudar
              </Button>
            )}
            {canManage && (c.status === 'active' || c.status === 'paused') && (
              <Button
                variant="destructive"
                onClick={() => setStatus.mutate({ id: c.id, status: 'finished' })}
              >
                Terminar
              </Button>
            )}
          </>
        }
      />

      <Card className="mb-4 flex flex-wrap gap-x-8 gap-y-2 p-5 text-sm">
        <div>
          <Badge tone={CAMPAIGN_STATUS_TONES[c.status]}>{CAMPAIGN_STATUS_LABELS[c.status]}</Badge>
        </div>
        <p className="text-muted-foreground">
          Responsable: <span className="text-foreground">{owner?.full_name ?? '—'}</span>
        </p>
        <p className="text-muted-foreground">
          Plantilla: <span className="text-foreground">{template?.name ?? '—'}</span>
        </p>
        {(c.starts_on || c.ends_on) && (
          <p className="text-muted-foreground">
            Fechas:{' '}
            <span className="text-foreground">
              {c.starts_on ? formatBogotaDate(`${c.starts_on}T12:00:00Z`) : '—'} a{' '}
              {c.ends_on ? formatBogotaDate(`${c.ends_on}T12:00:00Z`) : '—'}
            </span>
          </p>
        )}
        {c.status !== 'draft' && (
          <p className="text-muted-foreground tabular-nums">
            Fuera de la cola al activar: {c.excluded_no_phone} sin teléfono, {c.excluded_no_consent}{' '}
            sin autorización, {c.excluded_do_not_contact} no contactar
          </p>
        )}
      </Card>

      {template && (
        <Card className="mb-4 p-5">
          <p className="mb-2 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
            Mensaje
          </p>
          <p className="text-sm whitespace-pre-wrap text-foreground">{template.body}</p>
        </Card>
      )}

      {statusError && (
        <p role="alert" className="mb-4 text-sm text-state-lost">
          {statusError.message}
        </p>
      )}

      {c.status === 'draft' ? (
        <EmptyState
          message={
            canManage
              ? 'Borrador. Al activarlo se congela la lista de personas y se abre la cola.'
              : 'Esta campaña todavía no está activa.'
          }
        />
      ) : canManage ? (
        <CampaignReport campaign={c} />
      ) : null}

      <ActivateDialog campaign={c} open={activating} onClose={() => setActivating(false)} />
    </div>
  );
}
