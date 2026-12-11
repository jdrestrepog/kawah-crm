import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, MessageCircle, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select } from '@/components/ui/Field';
import { useAuth } from '@/features/auth/AuthProvider';
import { formatBogotaDate } from '@/lib/format';
import { ROLE_LABELS } from '@/lib/permissions';
import {
  createInvitation,
  invitationKeys,
  pendingInvitationsQuery,
  renewInvitation,
  revokeInvitation,
} from '../api/invitations-api';
import {
  invitationUrl,
  invitationWhatsAppUrl,
  inviteSchema,
  type InviteInput,
  type InviteValues,
} from '../schemas/invitation-schemas';

const ROLES = ['sales', 'assistant', 'manager', 'support', 'admin'] as const;

/** Enlace recién creado: se muestra una sola vez (en la base solo queda su huella). */
function LinkResult({ name, url, onDone }: { name: string; url: string; onDone: () => void }) {
  const { company } = useAuth();
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-4">
      <p className="text-sm text-foreground">
        Envíale este enlace a <strong>{name}</strong>. Sirve una sola vez y vence en 14 días.
      </p>
      <code className="block rounded-control bg-muted p-3 text-xs break-all text-foreground">
        {url}
      </code>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={() => void navigator.clipboard.writeText(url).then(() => setCopied(true))}
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          {copied ? 'Copiado' : 'Copiar enlace'}
        </Button>
        <a
          href={invitationWhatsAppUrl(name, company?.name ?? 'tu empresa', url)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-control bg-primary px-4 text-[15px] font-semibold text-primary-foreground hover:opacity-90"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Enviar por WhatsApp
        </a>
      </div>
      <p className="text-xs text-muted-foreground">
        Por seguridad no lo volverás a ver. Si se pierde, usa "Nuevo enlace" en la lista.
      </p>
      <div className="flex justify-end">
        <Button variant="ghost" onClick={onDone}>
          Listo
        </Button>
      </div>
    </div>
  );
}

function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { company } = useAuth();
  const queryClient = useQueryClient();
  const [result, setResult] = useState<{ name: string; url: string } | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<InviteInput, unknown, InviteValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { full_name: '', email: '', role: 'sales', can_export: false },
  });

  function close() {
    reset();
    setResult(null);
    onClose();
  }

  async function onSubmit(values: InviteValues) {
    try {
      const token = await createInvitation(values);
      await queryClient.invalidateQueries({ queryKey: invitationKeys.pending(company?.id ?? '') });
      setResult({ name: values.full_name, url: invitationUrl(window.location.origin, token) });
    } catch (error) {
      setError('root', { message: error instanceof Error ? error.message : 'No se pudo invitar.' });
    }
  }

  return (
    <Dialog open={open} onClose={close} title={result ? 'Invitación lista' : 'Invitar usuario'}>
      {result ? (
        <LinkResult name={result.name} url={result.url} onDone={close} />
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Field label="Nombre" error={errors.full_name?.message}>
            {(p) => <Input {...p} {...register('full_name')} />}
          </Field>
          <Field
            label="Correo"
            hint="Con este correo iniciará sesión."
            error={errors.email?.message}
          >
            {(p) => <Input {...p} type="email" autoComplete="off" {...register('email')} />}
          </Field>
          <Field label="Rol" error={errors.role?.message}>
            {(p) => (
              <Select {...p} {...register('role')}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" className="h-4 w-4 accent-brand" {...register('can_export')} />
            Puede exportar datos (solo aplica a gerentes)
          </label>
          {errors.root && (
            <p role="alert" className="text-sm text-state-lost">
              {errors.root.message}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              Crear enlace
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

/** Configuración → Usuarios: invitar por enlace y gestionar pendientes (RF-20a). */
export function InvitationsPanel() {
  const { company } = useAuth();
  const companyId = company?.id ?? '';
  const queryClient = useQueryClient();
  const pending = useQuery({ ...pendingInvitationsQuery(companyId), enabled: Boolean(companyId) });
  const [inviting, setInviting] = useState(false);
  const [renewed, setRenewed] = useState<{ name: string; url: string } | null>(null);
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: invitationKeys.pending(companyId) });
  const renew = useMutation({
    mutationFn: async (inv: { id: string; full_name: string }) => ({
      name: inv.full_name,
      url: invitationUrl(window.location.origin, await renewInvitation(inv.id)),
    }),
    onSuccess: (r) => {
      setRenewed(r);
      void invalidate();
    },
  });
  const revoke = useMutation({ mutationFn: revokeInvitation, onSuccess: invalidate });
  // Hora fija al montar: basta para marcar invitaciones vencidas.
  const [now] = useState(() => Date.now());

  return (
    <Card className="mb-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-foreground">Invitaciones</h3>
          <p className="text-sm text-muted-foreground">
            Crea un enlace y envíalo por WhatsApp. La persona elige su contraseña y entra directo.
          </p>
        </div>
        <Button onClick={() => setInviting(true)}>
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Invitar usuario
        </Button>
      </div>

      {(pending.data?.length ?? 0) > 0 && (
        <ul className="mt-4 divide-y divide-border">
          {pending.data?.map((inv) => {
            const expired = new Date(inv.expires_at).getTime() <= now;
            return (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">
                    {inv.full_name}{' '}
                    <span className="text-sm text-muted-foreground">· {inv.email}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {ROLE_LABELS[inv.role]} ·{' '}
                    {expired ? 'Venció' : `Vence el ${formatBogotaDate(inv.expires_at)}`}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {expired && <Badge tone="risk">Vencida</Badge>}
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={renew.isPending}
                    onClick={() => renew.mutate({ id: inv.id, full_name: inv.full_name })}
                  >
                    Nuevo enlace
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={revoke.isPending}
                    onClick={() => revoke.mutate(inv.id)}
                  >
                    Revocar
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {(renew.isError || revoke.isError) && (
        <p role="alert" className="mt-2 text-sm text-state-lost">
          {(renew.error ?? revoke.error)?.message}
        </p>
      )}

      <InviteDialog open={inviting} onClose={() => setInviting(false)} />
      <Dialog open={Boolean(renewed)} onClose={() => setRenewed(null)} title="Nuevo enlace">
        {renewed && (
          <LinkResult name={renewed.name} url={renewed.url} onDone={() => setRenewed(null)} />
        )}
      </Dialog>
    </Card>
  );
}
