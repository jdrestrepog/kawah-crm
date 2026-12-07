import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Select, Textarea } from '@/components/ui/Field';
import { useAuth } from '@/features/auth/AuthProvider';
import { opportunityLossReasonsQuery } from '../api/opportunities-api';
import { lostSchema, type LostInput, type LostValues } from '../schemas/opportunity-schemas';

interface LostDialogProps {
  opportunityName: string | null;
  onCancel: () => void;
  onConfirm: (values: LostValues) => Promise<void>;
}

/** Perdido exige motivo (RF-05). */
export function LostDialog({ opportunityName, onCancel, onConfirm }: LostDialogProps) {
  const { company } = useAuth();
  const reasons = useQuery({ ...opportunityLossReasonsQuery(company?.id ?? ''), enabled: Boolean(company) });
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LostInput, unknown, LostValues>({
    resolver: zodResolver(lostSchema),
    defaultValues: { loss_reason_id: '', loss_notes: '' },
  });

  useEffect(() => {
    if (opportunityName) reset({ loss_reason_id: '', loss_notes: '' });
  }, [opportunityName, reset]);

  async function onSubmit(values: LostValues) {
    try {
      await onConfirm(values);
    } catch (error) {
      setError('root', { message: error instanceof Error ? error.message : 'No se pudo guardar.' });
    }
  }

  return (
    <Dialog
      open={Boolean(opportunityName)}
      onClose={onCancel}
      title="Marcar como perdida"
      description={opportunityName ?? undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
          <Button variant="destructive-solid" type="submit" form="lost-form" disabled={isSubmitting}>
            Marcar perdida
          </Button>
        </>
      }
    >
      <form id="lost-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Motivo" error={errors.loss_reason_id?.message}>
          {(p) => (
            <Select {...p} {...register('loss_reason_id')}>
              <option value="">Elige un motivo</option>
              {(reasons.data ?? []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Comentario" error={errors.loss_notes?.message}>
          {(p) => <Textarea {...p} {...register('loss_notes')} />}
        </Field>
        {errors.root && <p role="alert" className="text-sm text-state-lost">{errors.root.message}</p>}
      </form>
    </Dialog>
  );
}
