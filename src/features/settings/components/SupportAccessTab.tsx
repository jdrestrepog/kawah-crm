import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, ShieldAlert, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { formatBogotaDateTime } from '@/lib/format';
import {
  companySupportAccessQuery,
  decideSupportAccess,
  supportAccessKeys,
  type SupportAccessLog,
} from '../api/support-access-api';

const STATUS_LABELS: Record<SupportAccessLog['status'], string> = {
  pending: 'Pendiente de autorización',
  approved: 'Autorizado',
  rejected: 'Rechazado',
  revoked: 'Revocado',
  expired: 'Vencido',
};

export function SupportAccessTab({ companyId }: { companyId: string }) {
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs] = useState(() => Date.now());

  const logsQ = useQuery({
    ...companySupportAccessQuery(companyId),
    enabled: Boolean(companyId),
  });

  const decideMut = useMutation({
    mutationFn: ({ logId, decision }: { logId: string; decision: 'approved' | 'rejected' | 'revoked' }) =>
      decideSupportAccess(logId, decision),
    onSuccess: () => {
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: supportAccessKeys.company(companyId) });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'No pudimos actualizar la solicitud.'),
  });

  const logs = logsQ.data ?? [];

  return (
    <Card className="p-6 space-y-4">
      <div>
        <h2 className="text-[20px] font-semibold text-foreground">
          Acceso de soporte de Kawah (auditoría)
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Kawah nunca entra a tus datos sin autorización temporal, salvo excepciones urgentes que
          quedan registradas y notificadas aquí.
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-control border border-state-lost/30 bg-state-lost/5 px-4 py-3 text-sm text-state-lost">
          {errorMsg}
        </div>
      )}

      {logsQ.isLoading ? (
        <LoadingState />
      ) : logsQ.isError ? (
        <ErrorState error={logsQ.error} onRetry={() => logsQ.refetch()} />
      ) : logs.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No hay solicitudes ni accesos de soporte registrados para tu empresa.
        </p>
      ) : (
        <div className="divide-y divide-border">
          {logs.map((log) => {
            const isExpired =
              log.status === 'approved' && new Date(log.expires_at).getTime() <= nowMs;
            const displayStatus = isExpired ? 'Vencido' : STATUS_LABELS[log.status];

            return (
              <div key={log.id} className="py-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-muted px-3 py-0.5 text-xs font-medium text-foreground">
                      {displayStatus}
                    </span>
                    <span className="rounded-full bg-muted px-3 py-0.5 text-xs text-muted-foreground">
                      {log.access_mode === 'read_only' ? 'Solo lectura' : 'Lectura y escritura'}
                    </span>
                    {log.is_emergency && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-state-risk/10 px-3 py-0.5 text-xs font-medium text-state-risk">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Excepción urgente
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Vence: {formatBogotaDateTime(log.expires_at)}
                  </span>
                </div>

                <p className="text-sm font-medium text-foreground">{log.reason}</p>
                <p className="text-xs text-muted-foreground">Alcance: {log.scope}</p>

                {log.status === 'pending' && (
                  <div className="flex gap-2 pt-1">
                    <Button
                      type="button"
                      disabled={decideMut.isPending}
                      onClick={() => decideMut.mutate({ logId: log.id, decision: 'approved' })}
                    >
                      <Check className="h-4 w-4" />
                      Autorizar
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={decideMut.isPending}
                      onClick={() => decideMut.mutate({ logId: log.id, decision: 'rejected' })}
                    >
                      <X className="h-4 w-4" />
                      Rechazar
                    </Button>
                  </div>
                )}

                {log.status === 'approved' && !isExpired && (
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={decideMut.isPending}
                      onClick={() => decideMut.mutate({ logId: log.id, decision: 'revoked' })}
                    >
                      <ShieldAlert className="h-4 w-4" />
                      Revocar acceso ahora
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
