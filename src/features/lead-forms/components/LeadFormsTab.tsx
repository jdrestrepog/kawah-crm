import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, ExternalLink, Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { membersQuery } from '@/features/users';
import { formatBogotaDateTime } from '@/lib/format';
import {
  createLeadForm,
  leadFormKeys,
  leadFormStatsQuery,
  leadFormsQuery,
  setLeadFormActive,
} from '../api/lead-forms-api';
import {
  leadFormConfigSchema,
  publicFormUrl,
  type LeadFormConfigInput,
  type LeadFormConfigValues,
} from '../schemas/lead-form-schemas';

function NewFormDialog({
  companyId,
  open,
  onClose,
}: {
  companyId: string;
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const members = useQuery({ ...membersQuery(companyId), enabled: open && Boolean(companyId) });
  const create = useMutation({
    mutationFn: (v: LeadFormConfigValues) => createLeadForm(companyId, v),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leadFormKeys.company(companyId) }),
  });
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LeadFormConfigInput, unknown, LeadFormConfigValues>({
    resolver: zodResolver(leadFormConfigSchema),
    defaultValues: {
      name: '',
      title: '',
      intro: '',
      thanks_message: '',
      interest: '',
      assigned_to: '',
    },
  });
  const sellers = (members.data ?? []).filter((m) => m.is_active && m.role !== 'support');

  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="sheet"
      title="Nuevo formulario"
      description="Cada formulario tiene su propio enlace. Los leads llegan como entrantes al responsable."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="lead-form-config" disabled={isSubmitting}>
            Crear formulario
          </Button>
        </>
      }
    >
      <form
        id="lead-form-config"
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit(async (v) => {
          try {
            await create.mutateAsync(v);
            reset();
            onClose();
          } catch {
            // El error se muestra abajo con create.error
          }
        })}
      >
        <Field
          label="Nombre interno"
          hint="Ej. Instagram, Feria 2026."
          error={errors.name?.message}
        >
          {(p) => <Input {...p} {...register('name')} />}
        </Field>
        <Field label="Título" hint="Lo ve el visitante." error={errors.title?.message}>
          {(p) => <Input {...p} {...register('title')} placeholder="Pide tu demo gratis" />}
        </Field>
        <Field label="Texto de presentación" error={errors.intro?.message}>
          {(p) => <Textarea {...p} {...register('intro')} />}
        </Field>
        <Field
          label="Interés"
          hint="Se guarda en el lead. Ej. KawahPOS."
          error={errors.interest?.message}
        >
          {(p) => <Input {...p} {...register('interest')} />}
        </Field>
        <Field label="Responsable de los leads" error={errors.assigned_to?.message}>
          {(p) => (
            <Select {...p} {...register('assigned_to')}>
              <option value="">Elige un responsable</option>
              {sellers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Mensaje de gracias" hint="Opcional." error={errors.thanks_message?.message}>
          {(p) => <Textarea {...p} {...register('thanks_message')} />}
        </Field>
        {create.isError && (
          <p role="alert" className="text-sm text-state-lost">
            {create.error.message}
          </p>
        )}
      </form>
    </Dialog>
  );
}

/** Configuración → Formularios (RF-48). */
export function LeadFormsTab({ companyId }: { companyId: string }) {
  const queryClient = useQueryClient();
  const forms = useQuery({ ...leadFormsQuery(companyId), enabled: Boolean(companyId) });
  const stats = useQuery({ ...leadFormStatsQuery(companyId), enabled: Boolean(companyId) });
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });
  const toggle = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => setLeadFormActive(id, active),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leadFormKeys.company(companyId) }),
  });
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  if (forms.isPending) return <LoadingState />;
  if (forms.isError) return <ErrorState error={forms.error} onRetry={() => forms.refetch()} />;

  const origin = window.location.origin;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Comparte el enlace en tus redes o en tu sitio. Quien lo llene queda como lead entrante y
          debe autorizar el tratamiento de sus datos.
        </p>
        <Button onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Nuevo formulario
        </Button>
      </div>

      {forms.data.length === 0 ? (
        <EmptyState message="Todavía no hay formularios." />
      ) : (
        <Card>
          <ul className="divide-y divide-border">
            {forms.data.map((f) => {
              const url = publicFormUrl(f.slug, origin);
              const s = stats.data?.find((x) => x.form_id === f.id);
              const owner = members.data?.find((m) => m.id === f.assigned_to)?.full_name ?? '—';
              return (
                <li key={f.id} className="space-y-2 px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-foreground">{f.name}</p>
                      <Badge tone={f.active ? 'won' : 'neutral'}>
                        {f.active ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={toggle.isPending}
                      onClick={() => toggle.mutate({ id: f.id, active: !f.active })}
                    >
                      {f.active ? 'Desactivar' : 'Activar'}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Responsable: {owner} · {s?.submissions ?? 0} leads
                    {s?.last_submission_at && (
                      <> · último {formatBogotaDateTime(s.last_submission_at)}</>
                    )}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded-control bg-muted px-2 py-1 text-xs break-all text-foreground">
                      {url}
                    </code>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        void navigator.clipboard.writeText(url).then(() => setCopied(f.id));
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      {copied === f.id ? 'Copiado' : 'Copiar enlace'}
                    </Button>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-control px-3 text-sm font-semibold text-foreground hover:bg-accent"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      Abrir
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {toggle.isError && (
        <p role="alert" className="text-sm text-state-lost">
          {toggle.error.message}
        </p>
      )}
      <NewFormDialog companyId={companyId} open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
