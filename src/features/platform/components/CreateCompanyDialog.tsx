import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input } from '@/components/ui/Field';
import { createCompany, platformKeys } from '../api/platform-api';
import {
  createCompanySchema,
  type CreateCompanyInput,
  type CreateCompanyValues,
} from '../schemas/company-schema';

const EMPTY: CreateCompanyInput = { name: '', nit: '', admin_full_name: '', admin_email: '' };

export function CreateCompanyDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (result: {
    name: string;
    email: string;
    adminName: string;
    linked: boolean;
    token?: string | null;
  }) => void;
}) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: createCompany,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: platformKeys.companies() }),
  });
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateCompanyInput, unknown, CreateCompanyValues>({
    resolver: zodResolver(createCompanySchema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    if (open) reset(EMPTY);
  }, [open, reset]);

  async function onSubmit(values: CreateCompanyValues) {
    try {
      const result = await mutation.mutateAsync(values);
      onClose();
      onCreated({
        name: values.name,
        email: values.admin_email,
        adminName: values.admin_full_name,
        linked: result.admin_linked,
        token: result.token,
      });
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : 'No se pudo crear la empresa.',
      });
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="sheet"
      title="Nueva empresa"
      description="La empresa nace con el pipeline de ventas y los motivos de pérdida por defecto."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="company-form" disabled={isSubmitting}>
            {isSubmitting ? 'Creando…' : 'Crear empresa'}
          </Button>
        </>
      }
    >
      <form id="company-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Nombre de la empresa" error={errors.name?.message}>
          {(p) => <Input {...p} {...register('name')} />}
        </Field>
        <Field label="NIT" hint="Opcional" error={errors.nit?.message}>
          {(p) => <Input {...p} className="font-mono" inputMode="numeric" {...register('nit')} />}
        </Field>
        <p className="pt-2 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
          Administrador inicial
        </p>
        <Field label="Nombre completo" error={errors.admin_full_name?.message}>
          {(p) => <Input {...p} {...register('admin_full_name')} />}
        </Field>
        <Field
          label="Correo"
          hint="Al registrarse con este correo queda como administrador de la empresa."
          error={errors.admin_email?.message}
        >
          {(p) => <Input {...p} type="email" {...register('admin_email')} />}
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
