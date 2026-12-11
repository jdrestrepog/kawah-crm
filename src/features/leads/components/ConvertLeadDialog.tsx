import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input } from '@/components/ui/Field';
import { useAuth } from '@/features/auth/AuthProvider';
import { canEditOpportunities } from '@/lib/permissions';
import type { LeadRow } from '../api/leads-api';
import { useLeadMutations } from '../hooks/useLeadMutations';
import {
  convertLeadSchema,
  type ConvertLeadInput,
  type ConvertLeadValues,
} from '../schemas/lead-schemas';

function defaults(lead: LeadRow | null, canCreateOpportunity: boolean): ConvertLeadInput {
  return {
    create_opportunity: canCreateOpportunity,
    opportunity_name: lead?.business_name || lead?.first_name || '',
    amount: '',
    expected_close_date: '',
  };
}

export function ConvertLeadDialog({
  lead,
  onClose,
  onConverted,
}: {
  lead: LeadRow | null;
  onClose: () => void;
  onConverted?: () => void;
}) {
  const { profile } = useAuth();
  // El asistente convierte en cuenta y contacto, pero no crea oportunidades (opción A).
  const canCreateOpportunity = profile ? canEditOpportunities(profile.role) : false;
  const { convert } = useLeadMutations();
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ConvertLeadInput, unknown, ConvertLeadValues>({
    resolver: zodResolver(convertLeadSchema),
    defaultValues: defaults(lead, canCreateOpportunity),
  });
  const createOpportunity = watch('create_opportunity');

  useEffect(() => {
    if (lead) reset(defaults(lead, canCreateOpportunity));
  }, [lead, reset, canCreateOpportunity]);

  async function onSubmit(values: ConvertLeadValues) {
    if (!lead) return;
    try {
      await convert.mutateAsync({ id: lead.id, values });
      onClose();
      onConverted?.();
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : 'No se pudo convertir.',
      });
    }
  }

  return (
    <Dialog
      open={Boolean(lead)}
      onClose={onClose}
      title="Convertir en cliente"
      description="Se crean la cuenta y el contacto con los datos del lead, sin reescribir nada."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="convert-form" disabled={isSubmitting}>
            {isSubmitting ? 'Convirtiendo…' : 'Convertir'}
          </Button>
        </>
      }
    >
      <form id="convert-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {canCreateOpportunity && (
          <label className="flex items-center gap-3 text-sm text-foreground">
            <input
              type="checkbox"
              className="h-4 w-4 accent-brand"
              {...register('create_opportunity')}
            />
            Crear también una oportunidad
          </label>
        )}
        {createOpportunity && (
          <>
            <Field label="Nombre de la oportunidad" error={errors.opportunity_name?.message}>
              {(p) => <Input {...p} {...register('opportunity_name')} />}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Valor estimado (COP)" error={errors.amount?.message}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="numeric"
                    placeholder="$0"
                    className="tabular-nums"
                    {...register('amount')}
                  />
                )}
              </Field>
              <Field label="Cierre esperado" error={errors.expected_close_date?.message}>
                {(p) => <Input {...p} type="date" {...register('expected_close_date')} />}
              </Field>
            </div>
          </>
        )}
        {errors.root && (
          <p role="alert" className="text-sm text-state-lost">
            {errors.root.message}
          </p>
        )}
      </form>
    </Dialog>
  );
}
