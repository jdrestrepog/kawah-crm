import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Select, Textarea } from '@/components/ui/Field';
import { useAuth } from '@/features/auth/AuthProvider';
import { leadLossReasonsQuery, type LeadRow } from '../api/leads-api';
import { useLeadMutations } from '../hooks/useLeadMutations';
import {
  discardLeadSchema,
  type DiscardLeadInput,
  type DiscardLeadValues,
} from '../schemas/lead-schemas';

export function DiscardLeadDialog({ lead, onClose }: { lead: LeadRow | null; onClose: () => void }) {
  const { company } = useAuth();
  const reasons = useQuery({ ...leadLossReasonsQuery(company?.id ?? ''), enabled: Boolean(company) });
  const { discard } = useLeadMutations();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DiscardLeadInput, unknown, DiscardLeadValues>({
    resolver: zodResolver(discardLeadSchema),
    defaultValues: { discard_reason_id: '', discard_notes: '' },
  });

  useEffect(() => {
    if (lead) reset({ discard_reason_id: '', discard_notes: '' });
  }, [lead, reset]);

  async function onSubmit(values: DiscardLeadValues) {
    if (!lead) return;
    try {
      await discard.mutateAsync({ id: lead.id, values });
      onClose();
    } catch (error) {
      setError('root', { message: error instanceof Error ? error.message : 'No se pudo descartar.' });
    }
  }

  return (
    <Dialog
      open={Boolean(lead)}
      onClose={onClose}
      title="Descartar lead"
      description={lead ? `${lead.first_name} ${lead.last_name ?? ''}`.trim() : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="destructive-solid" type="submit" form="discard-form" disabled={isSubmitting}>
            Descartar
          </Button>
        </>
      }
    >
      <form id="discard-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Motivo" error={errors.discard_reason_id?.message}>
          {(p) => (
            <Select {...p} {...register('discard_reason_id')}>
              <option value="">Elige un motivo</option>
              {(reasons.data ?? []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Comentario" error={errors.discard_notes?.message}>
          {(p) => <Textarea {...p} {...register('discard_notes')} />}
        </Field>
        {errors.root && <p role="alert" className="text-sm text-state-lost">{errors.root.message}</p>}
      </form>
    </Dialog>
  );
}
