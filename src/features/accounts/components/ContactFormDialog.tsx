import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { useAuth } from '@/features/auth/AuthProvider';
import { TagInput } from '@/features/tags';
import { accountKeys, createContact, updateContact, type AccountDetail } from '../api/accounts-api';
import { contactFormSchema, type ContactFormInput, type ContactFormValues } from '../schemas/account-schemas';

type Contact = AccountDetail['contacts'][number];

interface Props {
  accountId: string;
  /** undefined: cerrado · null: nuevo · objeto: editar */
  contact: Contact | null | undefined;
  isFirst: boolean;
  onClose: () => void;
}

function toForm(c: Contact | null | undefined, isFirst: boolean): ContactFormInput {
  return {
    first_name: c?.first_name ?? '',
    last_name: c?.last_name ?? '',
    job_title: c?.job_title ?? '',
    phone: c?.phone ?? '',
    email: c?.email ?? '',
    is_primary: c?.is_primary ?? isFirst,
    notes: c?.notes ?? '',
    tags: c?.tags ?? [],
  };
}

export function ContactFormDialog({ accountId, contact, isFirst, onClose }: Props) {
  const { company } = useAuth();
  const companyId = company?.id ?? '';
  const queryClient = useQueryClient();
  const open = contact !== undefined;

  const mutation = useMutation({
    mutationFn: (values: ContactFormValues) =>
      contact ? updateContact(accountId, contact.id, values) : createContact(companyId, accountId, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKeys.detail(companyId, accountId) }),
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormInput, unknown, ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: toForm(contact, isFirst),
  });

  useEffect(() => {
    if (open) reset(toForm(contact, isFirst));
  }, [open, contact, isFirst, reset]);

  async function onSubmit(values: ContactFormValues) {
    try {
      await mutation.mutateAsync(values);
      onClose();
    } catch (error) {
      setError('root', { message: error instanceof Error ? error.message : 'No se pudo guardar el contacto.' });
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="sheet"
      title={contact ? 'Editar contacto' : 'Nuevo contacto'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="contact-form" disabled={isSubmitting}>
            {isSubmitting ? 'Guardando…' : 'Guardar'}
          </Button>
        </>
      }
    >
      <form id="contact-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre" error={errors.first_name?.message}>
            {(p) => <Input {...p} {...register('first_name')} />}
          </Field>
          <Field label="Apellido" error={errors.last_name?.message}>
            {(p) => <Input {...p} {...register('last_name')} />}
          </Field>
        </div>
        <Field label="Cargo" hint="Dueño, administrador, compras…" error={errors.job_title?.message}>
          {(p) => <Input {...p} {...register('job_title')} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Teléfono" error={errors.phone?.message}>
            {(p) => <Input {...p} type="tel" {...register('phone')} />}
          </Field>
          <Field label="Correo" error={errors.email?.message}>
            {(p) => <Input {...p} type="email" {...register('email')} />}
          </Field>
        </div>
        <label className="flex items-center gap-3 text-sm text-foreground">
          <input type="checkbox" className="h-4 w-4 accent-brand" {...register('is_primary')} />
          Contacto principal de la cuenta
        </label>
        <Controller
          control={control}
          name="tags"
          render={({ field }) => <TagInput value={field.value ?? []} onChange={field.onChange} />}
        />
        <Field label="Notas" error={errors.notes?.message}>
          {(p) => <Textarea {...p} {...register('notes')} />}
        </Field>
        {errors.root && <p role="alert" className="text-sm text-state-lost">{errors.root.message}</p>}
      </form>
    </Dialog>
  );
}
