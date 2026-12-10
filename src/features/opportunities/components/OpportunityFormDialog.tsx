import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { useAuth } from '@/features/auth/AuthProvider';
import { membersQuery } from '@/features/users';
import { accountOptionsQuery, createOpportunity, opportunityKeys } from '../api/opportunities-api';
import type { BoardStage } from '../board';
import {
  opportunityFormSchema,
  type OpportunityFormInput,
  type OpportunityFormValues,
} from '../schemas/opportunity-schemas';

interface Props {
  open: boolean;
  onClose: () => void;
  pipelineId: string;
  stages: BoardStage[];
}

export function OpportunityFormDialog({ open, onClose, pipelineId, stages }: Props) {
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const queryClient = useQueryClient();
  const [accountSearch, setAccountSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const openStages = stages.filter((s) => s.kind === 'open');

  useEffect(() => {
    const h = setTimeout(() => setDebounced(accountSearch), 300);
    return () => clearTimeout(h);
  }, [accountSearch]);

  const accounts = useQuery({ ...accountOptionsQuery(companyId, debounced), enabled: open && Boolean(companyId) });
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });
  const mutation = useMutation({
    mutationFn: (values: OpportunityFormValues) => createOpportunity(companyId, pipelineId, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: opportunityKeys.company(companyId) }),
  });

  const empty: OpportunityFormInput = {
    name: '',
    account_id: '',
    stage_id: openStages[0]?.id ?? '',
    amount: '',
    expected_close_date: '',
    owner_id: profile?.id ?? '',
    notes: '',
  };
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<OpportunityFormInput, unknown, OpportunityFormValues>({
    resolver: zodResolver(opportunityFormSchema),
    defaultValues: empty,
  });

  useEffect(() => {
    if (open) {
      reset(empty);
      queueMicrotask(() => setAccountSearch(''));
    }
    // Solo al abrir: `empty` cambia de identidad en cada render.
  }, [open]);

  async function onSubmit(values: OpportunityFormValues) {
    try {
      await mutation.mutateAsync(values);
      onClose();
    } catch (error) {
      setError('root', { message: error instanceof Error ? error.message : 'No se pudo crear.' });
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="sheet"
      title="Nueva oportunidad"
      description="Para una cuenta que ya existe. Los leads nuevos se convierten desde Leads."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="opportunity-form" disabled={isSubmitting}>
            {isSubmitting ? 'Creando…' : 'Crear oportunidad'}
          </Button>
        </>
      }
    >
      <form id="opportunity-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Nombre" hint="Ej.: Café Central — KawahPOS 2 cajas" error={errors.name?.message}>
          {(p) => <Input {...p} {...register('name')} />}
        </Field>
        <Field label="Buscar cuenta">
          {(p) => (
            <Input {...p} value={accountSearch} placeholder="Escribe parte del nombre" onChange={(e) => setAccountSearch(e.target.value)} />
          )}
        </Field>
        <Field label="Cuenta" error={errors.account_id?.message}>
          {(p) => (
            <Select {...p} {...register('account_id')}>
              <option value="">{accounts.isFetching ? 'Buscando…' : 'Elige una cuenta'}</option>
              {(accounts.data ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Etapa" error={errors.stage_id?.message}>
            {(p) => (
              <Select {...p} {...register('stage_id')}>
                {openStages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Valor estimado (COP)" error={errors.amount?.message}>
            {(p) => <Input {...p} inputMode="numeric" placeholder="$0" className="tabular-nums" {...register('amount')} />}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Cierre esperado" error={errors.expected_close_date?.message}>
            {(p) => <Input {...p} type="date" {...register('expected_close_date')} />}
          </Field>
          <Field label="Responsable" error={errors.owner_id?.message}>
            {(p) => (
              <Select {...p} {...register('owner_id')}>
                {(members.data ?? [])
                  .filter((m) => m.is_active && m.role !== 'support')
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name}
                    </option>
                  ))}
              </Select>
            )}
          </Field>
        </div>
        <Field label="Notas" error={errors.notes?.message}>
          {(p) => <Textarea {...p} {...register('notes')} />}
        </Field>
        {errors.root && <p role="alert" className="text-sm text-state-lost">{errors.root.message}</p>}
      </form>
    </Dialog>
  );
}
