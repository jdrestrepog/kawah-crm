import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Link2, Plug, ShieldOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState, LoadingState } from '@/components/ui/States';
import type { SourceSystem } from '@/lib/db';
import { formatBogotaDateTime } from '@/lib/format';
import {
  createPosConnection,
  posConnectionsQuery,
  posKeys,
  revokePosConnection,
} from '../api/pos-api';

const SOURCE_LABELS: Record<SourceSystem, string> = {
  kawahpos: 'KawahPOS',
  kawahtech: 'Kawah Tech',
};

export function PosConnectionsTab({ companyId }: { companyId: string }) {
  const queryClient = useQueryClient();
  const [sourceSystem, setSourceSystem] = useState<SourceSystem>('kawahpos');
  const [label, setLabel] = useState('');
  const [createdSecret, setCreatedSecret] = useState<{ id: string; secret: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const connsQ = useQuery({
    ...posConnectionsQuery(companyId),
    enabled: Boolean(companyId),
  });

  const createMut = useMutation({
    mutationFn: () => createPosConnection(sourceSystem, label),
    onSuccess: (res) => {
      setErrorMsg(null);
      setLabel('');
      setCreatedSecret({ id: res.connection_id, secret: res.signing_secret });
      queryClient.invalidateQueries({ queryKey: posKeys.connections(companyId) });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Error al crear conexión.'),
  });

  const revokeMut = useMutation({
    mutationFn: (id: string) => revokePosConnection(id),
    onSuccess: () => {
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: posKeys.connections(companyId) });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Error al revocar conexión.'),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (label.trim().length < 2) {
      setErrorMsg('Escribe un nombre para la conexión (ej. KawahPOS Principal).');
      return;
    }
    createMut.mutate();
  }

  const connections = connsQ.data ?? [];

  return (
    <Card className="p-6 space-y-6">
      <div>
        <h2 className="text-[20px] font-semibold text-foreground">Conexiones POS</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Genera llaves revocables para recibir eventos firmados desde KawahPOS o Kawah Tech sin
          guardar contraseñas.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
        <select
          aria-label="Sistema POS"
          value={sourceSystem}
          onChange={(e) => setSourceSystem(e.target.value as SourceSystem)}
          className="h-10 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
        >
          <option value="kawahpos">KawahPOS</option>
          <option value="kawahtech">Kawah Tech</option>
        </select>

        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Nombre (ej. KawahPOS Sede Principal)"
          className="h-10 flex-1 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
        />

        <Button type="submit" disabled={createMut.isPending}>
          <Plug className="h-4 w-4" />
          Conectar POS
        </Button>
      </form>

      {errorMsg && (
        <div className="rounded-control border border-state-lost/30 bg-state-lost/5 px-4 py-3 text-sm text-state-lost">
          {errorMsg}
        </div>
      )}

      {createdSecret && (
        <div className="rounded-control border border-brand/40 bg-brand/5 p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">
            Copia estas credenciales ahora (el secreto solo se muestra una vez)
          </p>
          <div className="space-y-1 font-mono text-xs text-foreground break-all">
            <p>Connection ID: {createdSecret.id}</p>
            <p>Signing Secret: {createdSecret.secret}</p>
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigator.clipboard?.writeText(createdSecret.secret)}
          >
            <Copy className="h-3.5 w-3.5" />
            Copiar secreto
          </Button>
        </div>
      )}

      {connsQ.isLoading ? (
        <LoadingState />
      ) : connsQ.isError ? (
        <ErrorState error={connsQ.error} onRetry={() => connsQ.refetch()} />
      ) : connections.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Aún no tienes conexiones POS configuradas. Puedes usar Kawah CRM sin POS o conectar uno
          cuando quieras.
        </p>
      ) : (
        <div className="divide-y divide-border">
          {connections.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="flex items-center gap-2 font-medium text-foreground">
                  <Link2 className="h-4 w-4 text-brand" />
                  {c.label}
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                    {SOURCE_LABELS[c.source_system]}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Estado: <strong>{c.status === 'connected' ? 'Conectado' : 'Revocado'}</strong> ·
                  Última sincronización:{' '}
                  {c.last_synced_at ? formatBogotaDateTime(c.last_synced_at) : 'Sin eventos aún'}
                </p>
              </div>

              {c.status === 'connected' && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={revokeMut.isPending}
                  onClick={() => revokeMut.mutate(c.id)}
                >
                  <ShieldOff className="h-4 w-4" />
                  Revocar
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
