import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState, LoadingState } from '@/components/ui/States';
import {
  platformSupportAccessQuery,
  requestSupportAccess,
  supportAccessKeys,
} from '@/features/settings/api/support-access-api';
import { formatBogotaDateTime } from '@/lib/format';

interface CompanyOption {
  id: string;
  name: string;
}

export function SupportAccessPanel({ companies }: { companies: CompanyOption[] }) {
  const queryClient = useQueryClient();
  const [companyId, setCompanyId] = useState('');
  const [reason, setReason] = useState('');
  const [scope, setScope] = useState('Solo lectura de configuración');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [accessMode, setAccessMode] = useState<'read_only' | 'read_write'>('read_only');
  const [isEmergency, setIsEmergency] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const logsQ = useQuery(platformSupportAccessQuery());

  const requestMut = useMutation({
    mutationFn: () =>
      requestSupportAccess({
        companyId,
        reason,
        scope,
        durationMinutes,
        accessMode,
        isEmergency,
      }),
    onSuccess: () => {
      setErrorMsg(null);
      setFeedback(
        isEmergency
          ? 'Excepción urgente registrada y marcada para notificación al cliente.'
          : 'Solicitud enviada. El administrador del cliente debe autorizarla.',
      );
      setReason('');
      setIsEmergency(false);
      queryClient.invalidateQueries({ queryKey: supportAccessKeys.platform });
    },
    onError: (err) =>
      setErrorMsg(err instanceof Error ? err.message : 'No pudimos registrar la solicitud.'),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!companyId || reason.trim().length < 5) {
      setErrorMsg('Selecciona una empresa y escribe un motivo claro (mínimo 5 caracteres).');
      return;
    }
    requestMut.mutate();
  }

  const companyNames = new Map(companies.map((c) => [c.id, c.name]));

  return (
    <Card className="p-6 space-y-5">
      <div>
        <h2 className="text-[20px] font-semibold text-foreground">
          Acceso temporal a soporte (auditado)
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Solicita autorización temporal a una empresa cliente o registra una excepción urgente.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
        <select
          aria-label="Empresa cliente"
          value={companyId}
          onChange={(e) => setCompanyId(e.target.value)}
          className="h-10 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
        >
          <option value="">Selecciona una empresa...</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            aria-label="Modo de acceso"
            value={accessMode}
            onChange={(e) => setAccessMode(e.target.value as 'read_only' | 'read_write')}
            className="h-10 flex-1 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
          >
            <option value="read_only">Solo lectura</option>
            <option value="read_write">Lectura y escritura</option>
          </select>
          <select
            aria-label="Duración"
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            className="h-10 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
          >
            <option value={30}>30 min</option>
            <option value={60}>1 hora</option>
            <option value={240}>4 horas</option>
            <option value={1440}>24 horas</option>
          </select>
        </div>

        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Motivo del acceso (ej. Ticket #42 error en importación)"
          className="h-10 sm:col-span-2 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
        />

        <input
          type="text"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          placeholder="Alcance (ej. Revisión de pipeline y usuarios)"
          className="h-10 sm:col-span-2 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
        />

        <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs text-foreground">
          <input
            type="checkbox"
            checked={isEmergency}
            onChange={(e) => setIsEmergency(e.target.checked)}
            className="h-4 w-4 accent-brand"
          />
          Excepción urgente (se aprueba de inmediato, queda auditada y se notifica al cliente)
        </label>

        <div className="sm:col-span-2 flex justify-end">
          <Button type="submit" disabled={requestMut.isPending}>
            <ShieldCheck className="h-4 w-4" />
            {isEmergency ? 'Registrar excepción urgente' : 'Solicitar autorización'}
          </Button>
        </div>
      </form>

      {errorMsg && (
        <p role="alert" className="text-sm text-state-lost">
          {errorMsg}
        </p>
      )}
      {feedback && <p className="text-sm text-state-won">{feedback}</p>}

      {logsQ.isLoading ? (
        <LoadingState />
      ) : logsQ.isError ? (
        <ErrorState error={logsQ.error} onRetry={() => logsQ.refetch()} />
      ) : (logsQ.data?.length ?? 0) > 0 ? (
        <div className="divide-y divide-border border-t border-border pt-2">
          {logsQ.data!.slice(0, 10).map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
            >
              <div>
                <span className="font-medium text-foreground">
                  {companyNames.get(log.company_id) ?? log.company_id}
                </span>{' '}
                · <span className="text-muted-foreground">{log.reason}</span>
              </div>
              <span className="text-muted-foreground">
                {log.status} · vence {formatBogotaDateTime(log.expires_at)}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </Card>
  );
}
