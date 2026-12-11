import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Megaphone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/features/auth/AuthProvider';
import { canWorkCampaigns } from '@/lib/permissions';
import { myPendingCampaignsQuery } from '../api/campaigns-api';

/** Fila en "Hoy": campañas activas del usuario con personas pendientes. */
export function PendingCampaignsCard() {
  const { company, profile } = useAuth();
  const enabled = Boolean(company && profile && canWorkCampaigns(profile.role));
  const pending = useQuery({
    ...myPendingCampaignsQuery(company?.id ?? '', profile?.id ?? ''),
    enabled,
  });

  if (!enabled || !pending.data || pending.data.length === 0) return null;

  return (
    <Card className="p-5 md:p-6">
      <h2 className="mb-3 flex items-center gap-2 text-[20px] font-semibold text-foreground">
        <Megaphone className="h-5 w-5 text-brand" aria-hidden="true" />
        Campañas
      </h2>
      <ul className="divide-y divide-border">
        {pending.data.map((c) => (
          <li key={c.campaignId}>
            <Link
              to={`/campanas/${c.campaignId}/cola`}
              className="flex items-center justify-between gap-2 py-2 text-sm text-foreground hover:text-brand"
            >
              <span>
                {c.name}: <span className="tabular-nums">{c.pending}</span>{' '}
                {c.pending === 1 ? 'pendiente' : 'pendientes'}
              </span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
