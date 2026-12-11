import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui/States';
import { Tabs } from '@/components/ui/Tabs';
import { ACCOUNT_STATUS_LABELS } from '@/features/accounts';
import { useAuth } from '@/features/auth/AuthProvider';
import { LEAD_STATUS_LABELS, leadSourceLabel } from '@/features/leads';
import { membersQuery } from '@/features/users';
import { formatBogotaDate } from '@/lib/format';
import { canManageCampaigns } from '@/lib/permissions';
import { campaignsQuery, segmentsQuery } from '../api/campaigns-api';
import {
  CAMPAIGN_STATUS_LABELS,
  CAMPAIGN_STATUS_TONES,
  describeSegmentFilters,
} from '../campaign-utils';
import { CampaignFormDialog } from '../components/CampaignFormDialog';
import { SegmentFormDialog } from '../components/SegmentFormDialog';
import { useCampaignMutations } from '../hooks/useCampaignMutations';

type Tab = 'campanas' | 'segmentos';

function CampaignList({ companyId }: { companyId: string }) {
  const campaigns = useQuery({ ...campaignsQuery(companyId), enabled: Boolean(companyId) });
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });
  const memberName = (id: string) => members.data?.find((m) => m.id === id)?.full_name ?? '—';

  if (campaigns.isPending) return <LoadingState />;
  if (campaigns.isError)
    return <ErrorState error={campaigns.error} onRetry={() => campaigns.refetch()} />;
  if (campaigns.data.length === 0) return <EmptyState message="Todavía no hay campañas." />;

  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {campaigns.data.map((c) => (
        <li key={c.id}>
          <Link
            to={`/campanas/${c.id}`}
            className="block rounded-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Card className="p-5 transition-colors hover:bg-accent">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold text-foreground">{c.name}</h3>
                <Badge tone={CAMPAIGN_STATUS_TONES[c.status]}>
                  {CAMPAIGN_STATUS_LABELS[c.status]}
                </Badge>
              </div>
              {c.goal && (
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{c.goal}</p>
              )}
              <p className="mt-3 text-xs text-muted-foreground">
                Responsable: {memberName(c.assigned_to)}
                {c.status !== 'draft' && (
                  <span className="tabular-nums"> · {c.recipients_total} personas</span>
                )}
                {c.ends_on && <> · Termina {formatBogotaDate(`${c.ends_on}T12:00:00Z`)}</>}
              </p>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function SegmentList({ companyId, canManage }: { companyId: string; canManage: boolean }) {
  const segments = useQuery({ ...segmentsQuery(companyId), enabled: Boolean(companyId) });
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });
  const { archiveSegment } = useCampaignMutations();

  if (segments.isPending) return <LoadingState />;
  if (segments.isError)
    return <ErrorState error={segments.error} onRetry={() => segments.refetch()} />;
  if (segments.data.length === 0) return <EmptyState message="Todavía no hay segmentos." />;

  const labels = {
    leadStatus: (v: string) => LEAD_STATUS_LABELS[v as keyof typeof LEAD_STATUS_LABELS] ?? v,
    leadSource: leadSourceLabel,
    accountStatus: (v: string) =>
      ACCOUNT_STATUS_LABELS[v as keyof typeof ACCOUNT_STATUS_LABELS] ?? v,
    member: (id: string) => members.data?.find((m) => m.id === id)?.full_name ?? 'Usuario',
  };

  return (
    <Card>
      <ul className="divide-y divide-border">
        {segments.data.map((s) => (
          <li key={s.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
            <div className="min-w-0">
              <p className="font-medium text-foreground">{s.name}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {describeSegmentFilters(s.entity, s.filters, labels).join(' · ')}
              </p>
            </div>
            {canManage && (
              <Button
                size="sm"
                variant="ghost"
                disabled={archiveSegment.isPending}
                onClick={() => archiveSegment.mutate(s.id)}
              >
                Archivar
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function CampaignsPage() {
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const canManage = profile ? canManageCampaigns(profile.role) : false;
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: Tab = canManage && searchParams.get('tab') === 'segmentos' ? 'segmentos' : 'campanas';
  const [creatingCampaign, setCreatingCampaign] = useState(false);
  const [creatingSegment, setCreatingSegment] = useState(false);

  return (
    <div>
      <PageHeader
        title="Campañas"
        description="Mensajes de WhatsApp uno a uno a un grupo de clientes o leads que autorizaron publicidad."
        actions={
          canManage &&
          (tab === 'campanas' ? (
            <Button onClick={() => setCreatingCampaign(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nueva campaña
            </Button>
          ) : (
            <Button onClick={() => setCreatingSegment(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nuevo segmento
            </Button>
          ))
        }
      />

      {canManage && (
        <Tabs<Tab>
          label="Campañas y segmentos"
          tabs={[
            { value: 'campanas', label: 'Campañas' },
            { value: 'segmentos', label: 'Segmentos' },
          ]}
          active={tab}
          onChange={(next) => setSearchParams({ tab: next })}
        />
      )}

      {tab === 'campanas' ? (
        <CampaignList companyId={companyId} />
      ) : (
        <SegmentList companyId={companyId} canManage={canManage} />
      )}

      <CampaignFormDialog open={creatingCampaign} onClose={() => setCreatingCampaign(false)} />
      <SegmentFormDialog open={creatingSegment} onClose={() => setCreatingSegment(false)} />
    </div>
  );
}
