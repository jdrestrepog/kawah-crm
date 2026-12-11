import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { useAuth } from '@/features/auth/AuthProvider';
import { TagInput } from '@/features/tags';
import { membersQuery } from '@/features/users';
import { accountKeys, createAccount, updateAccount, type AccountDetail } from '../api/accounts-api';
import { ACCOUNT_KIND_LABELS, ACCOUNT_STATUS_LABELS, DOCUMENT_TYPES } from '../account-labels';
import { accountFormSchema, type AccountFormInput, type AccountFormValues } from '../schemas/account-schemas';
import { DuplicateWarning } from './DuplicateWarning';

interface Props {
  open: boolean;
  onClose: () => void;
  account?: AccountDetail | null;
}

function toForm(a: AccountDetail | null | undefined, ownerId: string): AccountFormInput {
  return {
    name: a?.name ?? '',
    kind: a?.kind ?? 'business',
    status: a?.status ?? 'prospect',
    document_type: a?.document_type ?? 'NIT',
    document: a?.document ?? '',
    phone: a?.phone ?? '',
    email: a?.email ?? '',
    city: a?.city ?? '',
    address: a?.address ?? '',
    industry: a?.industry ?? '',
    owner_id: a?.owner_id ?? ownerId,
    notes: a?.notes ?? '',
    tags: a?.tags ?? [],
  };
}

export function AccountFormDialog({ open, onClose, account }: Props) {
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });

  const mutation = useMutation({
    mutationFn: (values: AccountFormValues) =>
      account ? updateAccount(account.id, values).then(() => account.id) : createAccount(companyId, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKeys.company(companyId) }),
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AccountFormInput, unknown, AccountFormValues>({
    resolver: zodResolver(accountFormSchema),
    defaultValues: toForm(account, profile?.id ?? ''),
  });

  useEffect(() => {
    if (open) reset(toForm(account, profile?.id ?? ''));
  }, [open, account, profile?.id, reset]);

  async function onSubmit(values: AccountFormValues) {
    try {
      const id = await mutation.mutateAsync(values);
      onClose();
      if (!account) navigate(`/cuentas/${id}`);
    } catch (error) {
      setError('root', { message: error instanceof Error ? error.message : 'No se pudo guardar la cuenta.' });
    }
  }

  const [document, phone, email] = watch(['document', 'phone', 'email']);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="sheet"
      title={account ? 'Editar cuenta' : 'Nueva cuenta'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="account-form" disabled={isSubmitting}>
            {isSubmitting ? 'Guardando…' : account ? 'Guardar cambios' : 'Crear cuenta'}
          </Button>
        </>
      }
    >
      <form id="account-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Nombre" error={errors.name?.message}>
          {(p) => <Input {...p} {...register('name')} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tipo">
            {(p) => (
              <Select {...p} {...register('kind')}>
                {Object.entries(ACCOUNT_KIND_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Estado" hint="Cambia a Cliente sola al ganar una oportunidad">
            {(p) => (
              <Select {...p} {...register('status')}>
                {Object.entries(ACCOUNT_STATUS_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
          <Field label="Documento">
            {(p) => (
              <Select {...p} {...register('document_type')}>
                {DOCUMENT_TYPES.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Número" error={errors.document?.message}>
            {(p) => <Input {...p} className="font-mono" {...register('document')} />}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Teléfono" error={errors.phone?.message}>
            {(p) => <Input {...p} type="tel" {...register('phone')} />}
          </Field>
          <Field label="Correo" error={errors.email?.message}>
            {(p) => <Input {...p} type="email" {...register('email')} />}
          </Field>
        </div>
        <DuplicateWarning document={document} phone={phone} email={email} excludeId={account?.id} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ciudad" error={errors.city?.message}>
            {(p) => <Input {...p} {...register('city')} />}
          </Field>
          <Field label="Sector" hint="Restaurante, bar, tienda de tecnología…" error={errors.industry?.message}>
            {(p) => <Input {...p} {...register('industry')} />}
          </Field>
        </div>
        <Field label="Dirección" error={errors.address?.message}>
          {(p) => <Input {...p} {...register('address')} />}
        </Field>
        <Field label="Responsable" error={errors.owner_id?.message}>
          {(p) => (
            <Select {...p} {...register('owner_id')}>
              {(members.data ?? [])
                .filter((m) => m.is_active)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
            </Select>
          )}
        </Field>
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
