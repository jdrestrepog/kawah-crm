import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { useAuth } from '@/features/auth/AuthProvider';
import { membersQuery } from '@/features/users';
import { cn } from '@/lib/cn';
import { nowForDateTimeInput, timeAgo } from '@/lib/dates';
import { formatBogotaDateTime } from '@/lib/format';
import { activitiesQuery, createActivity, type ActivityParent } from '../api/activities-api';
import { ACTIVITY_TYPES, activityTypeMeta } from '../activity-types';
import { activityFormSchema, type ActivityFormValues } from '../schemas/activity-schema';

interface Props {
  parent: ActivityParent;
  /** Llaves extra a refrescar (p. ej. la lista de leads, cuyo estado cambia al registrar contacto). */
  invalidateKeys?: readonly (readonly unknown[])[];
  /** Solo historial, sin formulario (p. ej. vendedor viendo un caso). */
  readOnly?: boolean;
}

/** Registrar lo que pasó (incluido WhatsApp a mano, RF-15) y ver el historial. */
export function ActivityPanel({ parent, invalidateKeys = [], readOnly = false }: Props) {
  const { company } = useAuth();
  const companyId = company?.id ?? '';
  const queryClient = useQueryClient();
  const activities = useQuery({
    ...activitiesQuery(companyId, parent),
    enabled: Boolean(companyId),
  });
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ActivityFormValues>({
    resolver: zodResolver(activityFormSchema),
    defaultValues: { type: 'call', body: '', occurred_at: nowForDateTimeInput() },
  });
  const selectedType = watch('type');

  const mutation = useMutation({
    mutationFn: (values: ActivityFormValues) => createActivity(companyId, parent, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['activities', companyId] });
      await Promise.all(
        invalidateKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
    },
  });

  async function onSubmit(values: ActivityFormValues) {
    try {
      await mutation.mutateAsync(values);
      reset({ type: values.type, body: '', occurred_at: nowForDateTimeInput() });
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : 'No se pudo registrar.',
      });
    }
  }

  const memberName = (id: string) => members.data?.find((m) => m.id === id)?.full_name ?? '';

  return (
    <div className="space-y-5">
      {!readOnly && (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
          <div role="radiogroup" aria-label="Tipo de actividad" className="flex flex-wrap gap-2">
            {ACTIVITY_TYPES.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selectedType === value}
                onClick={() => setValue('type', value)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-chip border px-3 py-1.5 text-sm',
                  selectedType === value
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border text-foreground hover:bg-accent',
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          <Textarea
            aria-label="Qué pasó"
            aria-invalid={Boolean(errors.body)}
            placeholder={
              selectedType === 'whatsapp'
                ? 'Resume la conversación de WhatsApp'
                : '¿Qué pasó? ¿Qué sigue?'
            }
            {...register('body')}
          />
          {errors.body && <p className="text-xs text-state-lost">{errors.body.message}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Input
              type="datetime-local"
              aria-label="Cuándo ocurrió"
              className="h-9 w-auto text-sm"
              {...register('occurred_at')}
            />
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Guardando…' : 'Registrar'}
            </Button>
          </div>
          {errors.root && (
            <p role="alert" className="text-sm text-state-lost">
              {errors.root.message}
            </p>
          )}
        </form>
      )}

      {activities.isError ? (
        <p className="text-sm text-state-lost">No se pudo cargar el historial.</p>
      ) : activities.data && activities.data.length > 0 ? (
        <ol className="space-y-4 border-l border-border pl-4">
          {activities.data.map((a) => {
            const { icon: Icon, label } = activityTypeMeta(a.type);
            return (
              <li key={a.id} className="relative">
                <span className="absolute top-0.5 -left-[25px] flex h-4 w-4 items-center justify-center rounded-full bg-card text-muted-foreground">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <p className="text-sm">
                  <span className="font-semibold text-foreground">{label}</span>{' '}
                  <span
                    className="text-muted-foreground"
                    title={formatBogotaDateTime(a.occurred_at)}
                  >
                    · {timeAgo(a.occurred_at)} · {memberName(a.owner_id)}
                  </span>
                </p>
                <p className="mt-0.5 text-sm whitespace-pre-line text-foreground">{a.body}</p>
              </li>
            );
          })}
        </ol>
      ) : activities.isPending ? null : (
        <p className="text-sm text-muted-foreground">Sin actividad registrada.</p>
      )}
    </div>
  );
}
