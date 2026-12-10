import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Link2, Receipt, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';
import { formatBogotaDate, formatCOP } from '@/lib/format';
import {
  accountPurchasesQuery,
  decidePosLink,
  posKeys,
  PURCHASES_PAGE_SIZE,
  suggestedPosLinksQuery,
} from '../api/pos-api';

export function AccountPosPurchasesPanel({
  companyId,
  accountId,
}: {
  companyId: string;
  accountId: string;
}) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const canLink = profile ? profile.role !== 'support' : false;

  const query = useQuery({
    ...accountPurchasesQuery(companyId, accountId, page),
    enabled: Boolean(companyId && accountId),
  });

  const suggestionsQ = useQuery({
    ...suggestedPosLinksQuery(companyId, accountId),
    enabled: Boolean(companyId && accountId && canLink),
  });

  const decideMut = useMutation({
    mutationFn: ({ linkId, decision }: { linkId: string; decision: 'linked' | 'ignored' }) =>
      decidePosLink(linkId, accountId, decision),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: posKeys.suggestions(companyId, accountId) });
      queryClient.invalidateQueries({ queryKey: posKeys.purchases(companyId, accountId, page) });
    },
  });

  const suggestions = suggestionsQ.data ?? [];

  const purchases = query.data ?? [];
  const activePurchases = purchases.filter((p) => !p.is_voided);
  const totalSpent = activePurchases.reduce((sum, p) => sum + p.total_cop, 0);
  const avgTicket = activePurchases.length > 0 ? Math.round(totalSpent / activePurchases.length) : 0;

  return (
    <Card className="p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[20px] font-semibold text-foreground">
          <Receipt className="h-5 w-5 text-brand" />
          Compras POS
        </h2>
        <span className="text-xs text-muted-foreground">Solo lectura desde copia local</span>
      </div>

      {canLink && suggestions.length > 0 && (
        <div className="rounded-control border border-brand/30 bg-brand/5 p-3 space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-brand">
            <Link2 className="h-3.5 w-3.5" />
            Posibles clientes POS sin vincular (confirmación manual)
          </p>
          <div className="divide-y divide-border">
            {suggestions.slice(0, 3).map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="text-xs">
                  <span className="font-medium text-foreground">{s.external_name}</span>{' '}
                  <span className="text-muted-foreground">
                    ({s.source_system === 'kawahpos' ? 'KawahPOS' : 'Kawah Tech'}
                    {s.external_document ? ` · ${s.external_document}` : ''})
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    disabled={decideMut.isPending}
                    onClick={() => decideMut.mutate({ linkId: s.id, decision: 'linked' })}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Vincular
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={decideMut.isPending}
                    onClick={() => decideMut.mutate({ linkId: s.id, decision: 'ignored' })}
                  >
                    <X className="h-3.5 w-3.5" />
                    Ignorar
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : purchases.length === 0 && page === 0 ? (
        <p className="text-sm text-muted-foreground">
          Esta cuenta aún no tiene compras sincronizadas desde KawahPOS ni Kawah Tech.
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-control bg-muted p-3">
              <p className="text-[11px] font-semibold uppercase text-muted-foreground">
                Total (página)
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {formatCOP(totalSpent)}
              </p>
            </div>
            <div className="rounded-control bg-muted p-3">
              <p className="text-[11px] font-semibold uppercase text-muted-foreground">Compras</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {activePurchases.length}
              </p>
            </div>
            <div className="rounded-control bg-muted p-3">
              <p className="text-[11px] font-semibold uppercase text-muted-foreground">
                Ticket promedio
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {formatCOP(avgTicket)}
              </p>
            </div>
          </div>

          <div className="divide-y divide-border">
            {purchases.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    <span className="font-mono">{p.sale_number}</span>{' '}
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                      {p.source_system === 'kawahpos' ? 'KawahPOS' : 'Kawah Tech'}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatBogotaDate(p.purchased_at)} · {p.status}
                  </p>
                </div>
                <span className="font-semibold tabular-nums text-sm text-foreground">
                  {formatCOP(p.total_cop)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Anterior
            </Button>
            <span className="text-xs text-muted-foreground tabular-nums">Página {page + 1}</span>
            <Button
              type="button"
              variant="secondary"
              disabled={purchases.length < PURCHASES_PAGE_SIZE}
              onClick={() => setPage((p) => p + 1)}
            >
              Siguiente
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
