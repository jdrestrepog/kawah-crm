import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { accountPickerQuery } from '@/features/accounts';
import { useAuth } from '@/features/auth/AuthProvider';
import { membersQuery } from '@/features/users';
import { accountContactsQuery, caseKeys, createCase } from '../api/cases-api';
import { CASE_PRIORITY_LABELS, CASE_TYPE_LABELS, SOURCE_SYSTEM_LABELS } from '../case-labels';
import { caseFormSchema, type CaseFormInput, type CaseFormValues } from '../schemas/case-schemas';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Al abrir desde una cuenta, queda fija. */
  account?: { id: string; name: string };
}

export function CaseFormDialog({ open, onClose, account }: Props) {
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const h = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(h);
  }, [search]);

  const defaults = (): CaseFormInput => ({
    subject: '',
    description: '',
    type: 'support_request',
    priority: 'normal',
    account_id: account?.id ?? '',
    contact_id: '',
    assigned_to: profile?.role === 'support' ? profile.id : '',
    source_system: '',
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CaseFormInput, unknown, CaseFormValues>({
    resolver: zodResolver(caseFormSchema),
    defaultValues: defaults(),
  });

  useEffect(() => {
    if (open) {
      reset(defaults());
      setSearch('');
    }
  }, [open]); // Solo al abrir.

  const accountId = watch('account_id');
  const accounts = useQuery({ ...accountPickerQuery(companyId, debounced), enabled: open && !account && Boolean(companyId) });
  const contacts = useQuery({ ...accountContactsQuery(companyId, accountId), enabled: open && Boolean(accountId) });
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });
  const agents = (members.data ?? []).filter((m) => m.is_active && m.role !== 'sales');

  const mutation = useMutation({
    mutationFn: (values: CaseFormValues) => createCase(companyId, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: caseKeys.company(companyId) }),
  });

  async function onSubmit(values: CaseFormValues) {
    try {
      const id = await mutation.mutateAsync(values);
      onClose();
      navigate(`/casos/${id}`);
    } catch (error) {
      setError('root', { message: error instanceof Error ? error.message : 'No se pudo crear el caso.' });
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="sheet"
      title="Nuevo caso"
      description={account ? account.name : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="case-form" disabled={isSubmitting}>
            {isSubmitting ? 'Creando…' : 'Crear caso'}
          </Button>
        </>
      }
    >
      <form id="case-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Asunto" error={errors.subject?.message}>
          {(p) => <Input {...p} placeholder="Ej.: No imprime la factura electrónica" {...register('subject')} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tipo">
            {(p) => (
              <Select {...p} {...register('type')}>
                {Object.entries(CASE_TYPE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Prioridad">
            {(p) => (
              <Select {...p} {...register('priority')}>
                {Object.entries(CASE_PRIORITY_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        {!account && (
          <>
            <Field label="Buscar cuenta">
              {(p) => <Input {...p} value={search} placeholder="Escribe parte del nombre" onChange={(e) => setSearch(e.target.value)} />}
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
          </>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contacto" error={errors.contact_id?.message}>
            {(p) => (
              <Select {...p} disabled={!accountId} {...register('contact_id')}>
                <option value="">Sin contacto</option>
                {(contacts.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {`${c.first_name} ${c.last_name ?? ''}`.trim()}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Sistema relacionado" hint="Si el caso es sobre un POS">
            {(p) => (
              <Select {...p} {...register('source_system')}>
                <option value="">Ninguno</option>
                {Object.entries(SOURCE_SYSTEM_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field label="Responsable" error={errors.assigned_to?.message}>
          {(p) => (
            <Select {...p} {...register('assigned_to')}>
              <option value="">Sin asignar</option>
              {agents.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Descripción" error={errors.description?.message}>
          {(p) => <Textarea {...p} className="min-h-28" {...register('description')} />}
        </Field>
        {errors.root && <p role="alert" className="text-sm text-state-lost">{errors.root.message}</p>}
      </form>
    </Dialog>
  );
}
