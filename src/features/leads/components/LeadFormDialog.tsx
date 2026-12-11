import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { useAuth } from '@/features/auth/AuthProvider';
import { TagInput } from '@/features/tags';
import { membersQuery } from '@/features/users';
import type { LeadRow } from '../api/leads-api';
import { useLeadMutations } from '../hooks/useLeadMutations';
import { LEAD_SOURCES } from '../lead-status';
import { leadFormSchema, type LeadFormInput, type LeadFormValues } from '../schemas/lead-schemas';

interface LeadFormDialogProps {
  open: boolean;
  onClose: () => void;
  /** Si llega, se edita; si no, se crea. */
  lead?: LeadRow | null;
}

function toFormValues(lead: LeadRow | null | undefined, ownerId: string): LeadFormInput {
  return {
    first_name: lead?.first_name ?? '',
    last_name: lead?.last_name ?? '',
    business_name: lead?.business_name ?? '',
    phone: lead?.phone ?? '',
    email: lead?.email ?? '',
    document: lead?.document ?? '',
    city: lead?.city ?? '',
    source: lead?.source ?? 'manual',
    is_inbound: lead?.is_inbound ?? false,
    interest: lead?.interest ?? '',
    owner_id: lead?.owner_id ?? ownerId,
    notes: lead?.notes ?? '',
    tags: lead?.tags ?? [],
  };
}

export function LeadFormDialog({ open, onClose, lead }: LeadFormDialogProps) {
  const { company, profile } = useAuth();
  const { create, update } = useLeadMutations();
  const members = useQuery({ ...membersQuery(company?.id ?? ''), enabled: Boolean(company) });
  const isEdit = Boolean(lead);

  const form = useForm<LeadFormInput, unknown, LeadFormValues>({
    resolver: zodResolver(leadFormSchema),
    defaultValues: toFormValues(lead, profile?.id ?? ''),
  });
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = form;

  useEffect(() => {
    if (open) reset(toFormValues(lead, profile?.id ?? ''));
  }, [open, lead, profile?.id, reset]);

  async function onSubmit(values: LeadFormValues) {
    try {
      if (lead) await update.mutateAsync({ id: lead.id, values });
      else await create.mutateAsync(values);
      onClose();
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : 'No se pudo guardar el lead.',
      });
    }
  }

  const salesMembers = (members.data ?? []).filter((m) => m.is_active && m.role !== 'support');

  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="sheet"
      title={isEdit ? 'Editar lead' : 'Nuevo lead'}
      description="Con nombre y un teléfono o correo es suficiente para empezar."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="lead-form" disabled={isSubmitting}>
            {isSubmitting ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Crear lead'}
          </Button>
        </>
      }
    >
      <form id="lead-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre" error={errors.first_name?.message}>
            {(p) => <Input {...p} autoComplete="off" {...register('first_name')} />}
          </Field>
          <Field label="Apellido" error={errors.last_name?.message}>
            {(p) => <Input {...p} autoComplete="off" {...register('last_name')} />}
          </Field>
        </div>
        <Field label="Negocio" hint="Restaurante, tienda o empresa, si aplica" error={errors.business_name?.message}>
          {(p) => <Input {...p} {...register('business_name')} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Teléfono" error={errors.phone?.message}>
            {(p) => <Input {...p} type="tel" inputMode="tel" {...register('phone')} />}
          </Field>
          <Field label="Correo" error={errors.email?.message}>
            {(p) => <Input {...p} type="email" inputMode="email" {...register('email')} />}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Documento o NIT" error={errors.document?.message}>
            {(p) => <Input {...p} className="font-mono" {...register('document')} />}
          </Field>
          <Field label="Ciudad" error={errors.city?.message}>
            {(p) => <Input {...p} {...register('city')} />}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Origen" error={errors.source?.message}>
            {(p) => (
              <Select {...p} {...register('source')}>
                {LEAD_SOURCES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Responsable" error={errors.owner_id?.message}>
            {(p) => (
              <Select {...p} {...register('owner_id')}>
                {salesMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field label="Interés" hint="Producto o servicio que le interesa" error={errors.interest?.message}>
          {(p) => <Input {...p} {...register('interest')} />}
        </Field>
        <label className="flex items-start gap-3 text-sm text-foreground">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" {...register('is_inbound')} />
          <span>
            Llegó por su cuenta (entrante)
            <span className="block text-xs text-muted-foreground">
              Cuenta para la meta de primer contacto en menos de 1 hora hábil.
            </span>
          </span>
        </label>
        <Controller
          control={control}
          name="tags"
          render={({ field }) => <TagInput value={field.value ?? []} onChange={field.onChange} />}
        />
        <Field label="Notas" error={errors.notes?.message}>
          {(p) => <Textarea {...p} {...register('notes')} />}
        </Field>
        {errors.root && (
          <p role="alert" className="rounded-control bg-state-lost/10 px-3 py-2 text-sm text-state-lost">
            {errors.root.message}
          </p>
        )}
      </form>
    </Dialog>
  );
}
