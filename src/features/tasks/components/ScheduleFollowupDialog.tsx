import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select } from '@/components/ui/Field';
import { useAuth } from '@/features/auth/AuthProvider';
import { messageTemplatesQuery } from '@/features/messaging';
import { membersQuery } from '@/features/users';
import { todayInBogota } from '@/lib/dates';
import { accountContactsForFollowupQuery, createFollowup, taskKeys } from '../api/tasks-api';
import {
  FOLLOWUP_REPEAT_OPTIONS,
  FOLLOWUP_WHEN_OPTIONS,
  followupDueDate,
  followupFormSchema,
  followupTitle,
  type FollowupFormValues,
} from '../schemas/followup-schema';

export interface FollowupTarget {
  accountId?: string | null;
  leadId?: string | null;
  opportunityId?: string | null;
  contactId?: string | null;
  /** Sugerencia para "producto o servicio", p. ej. el nombre de la oportunidad. */
  offer?: string;
  ownerId?: string;
}

/**
 * Programar una recompra o recomendación por WhatsApp (entrega 1F manual).
 * Ese día aparece en "Hoy" con su plantilla; si se repite, se reprograma sola.
 */
export function ScheduleFollowupDialog({
  open,
  onClose,
  target,
  title = 'Programar recompra o recomendación',
  description = 'Ese día aparece en "Hoy" con el mensaje listo para enviar por WhatsApp.',
  cancelLabel = 'Cancelar',
}: {
  open: boolean;
  onClose: () => void;
  target: FollowupTarget;
  title?: string;
  description?: string;
  cancelLabel?: string;
}) {
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const queryClient = useQueryClient();
  const accountId = target.accountId ?? '';
  const templates = useQuery({
    ...messageTemplatesQuery(companyId),
    enabled: open && Boolean(companyId),
  });
  const members = useQuery({ ...membersQuery(companyId), enabled: open && Boolean(companyId) });
  const contacts = useQuery({
    ...accountContactsForFollowupQuery(companyId, accountId),
    enabled: open && Boolean(companyId && accountId) && !target.leadId,
  });
  const create = useMutation({
    mutationFn: (v: FollowupFormValues) =>
      createFollowup(companyId, {
        title: followupTitle(v.task_type, v.offer),
        task_type: v.task_type,
        due_date: followupDueDate(v, todayInBogota()),
        offer: v.offer.trim(),
        template_id: v.template_id || null,
        repeat_every_days: v.repeat_every_days ? Number(v.repeat_every_days) : null,
        assigned_to: v.assigned_to,
        lead_id: target.leadId ?? null,
        account_id: target.leadId ? null : (target.accountId ?? null),
        contact_id: target.leadId ? null : v.contact_id || null,
        opportunity_id: target.opportunityId ?? null,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.company(companyId) }),
  });

  const defaults: FollowupFormValues = {
    task_type: 'repurchase',
    offer: target.offer ?? '',
    when: '30',
    due_date: '',
    repeat_every_days: '',
    template_id: '',
    assigned_to: target.ownerId ?? profile?.id ?? '',
    contact_id: target.contactId ?? '',
  };
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FollowupFormValues>({
    resolver: zodResolver(followupFormSchema),
    defaultValues: defaults,
  });
  const when = useWatch({ control, name: 'when' });
  const contactId = useWatch({ control, name: 'contact_id' });

  useEffect(() => {
    if (open) reset(defaults);
    // Se reinicia al abrir con los datos del cliente elegido
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reset, target.accountId, target.leadId, target.opportunityId]);

  // Si la cuenta tiene contacto principal y no venía uno, se propone.
  const primary = contacts.data?.[0]?.id;
  useEffect(() => {
    if (open && !contactId && primary) setValue('contact_id', primary);
  }, [open, contactId, primary, setValue]);

  const marketingTemplates = (templates.data ?? []).filter(
    (t) => t.channel === 'whatsapp' && t.purpose === 'marketing' && t.active,
  );
  const sellers = (members.data ?? []).filter((m) => m.is_active && m.role !== 'support');
  const needsContact = !target.leadId;

  async function onSubmit(values: FollowupFormValues) {
    if (needsContact && !values.contact_id) {
      setError('contact_id', { message: 'Elige a quién le escribimos' });
      return;
    }
    try {
      await create.mutateAsync(values);
      onClose();
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : 'No se pudo programar.',
      });
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="sheet"
      title={title}
      description={description}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button type="submit" form="followup-form" disabled={isSubmitting}>
            Programar
          </Button>
        </>
      }
    >
      <form id="followup-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <fieldset>
          <legend className="mb-1.5 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
            Tipo
          </legend>
          <div className="flex gap-4 text-sm text-foreground">
            <label className="inline-flex items-center gap-2">
              <input
                type="radio"
                value="repurchase"
                className="h-4 w-4 accent-brand"
                {...register('task_type')}
              />
              Recompra
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="radio"
                value="recommendation"
                className="h-4 w-4 accent-brand"
                {...register('task_type')}
              />
              Recomendación
            </label>
          </div>
        </fieldset>

        <Field
          label="Producto o servicio"
          hint="Se usa en el mensaje con {producto}."
          error={errors.offer?.message}
        >
          {(p) => <Input {...p} {...register('offer')} placeholder="Ej. Recarga de tóner" />}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Cuándo" error={errors.when?.message}>
            {(p) => (
              <Select {...p} {...register('when')}>
                {FOLLOWUP_WHEN_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {when === 'fecha' && (
            <Field label="Fecha" error={errors.due_date?.message}>
              {(p) => <Input {...p} type="date" min={todayInBogota()} {...register('due_date')} />}
            </Field>
          )}
          <Field
            label="Repetir"
            hint="Para consumos fijos."
            error={errors.repeat_every_days?.message}
          >
            {(p) => (
              <Select {...p} {...register('repeat_every_days')}>
                {FOLLOWUP_REPEAT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        {needsContact && (
          <Field
            label="A quién le escribimos"
            hint={
              contacts.isSuccess && contacts.data.length === 0
                ? 'La cuenta no tiene contactos. Agrega uno con celular.'
                : 'Debe haber autorizado WhatsApp publicitario.'
            }
            error={errors.contact_id?.message}
          >
            {(p) => (
              <Select {...p} {...register('contact_id')}>
                <option value="">Elige un contacto</option>
                {(contacts.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {[c.first_name, c.last_name].filter(Boolean).join(' ')}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}

        <Field label="Plantilla de WhatsApp" error={errors.template_id?.message}>
          {(p) => (
            <Select {...p} {...register('template_id')}>
              <option value="">La de Configuración → Recordatorios</option>
              {marketingTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field label="Responsable" error={errors.assigned_to?.message}>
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

        {errors.root && (
          <p role="alert" className="text-sm text-state-lost">
            {errors.root.message}
          </p>
        )}
      </form>
    </Dialog>
  );
}
