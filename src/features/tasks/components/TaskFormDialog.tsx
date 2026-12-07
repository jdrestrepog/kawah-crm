import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { useAuth } from '@/features/auth/AuthProvider';
import { membersQuery } from '@/features/users';
import { addDaysToDate, todayInBogota } from '@/lib/dates';
import { createTask, taskKeys, type TaskParent } from '../api/tasks-api';
import { taskFormSchema, type TaskFormInput, type TaskFormValues } from '../schemas/task-schema';

interface Props {
  open: boolean;
  onClose: () => void;
  parent?: TaskParent;
  /** Texto sugerido, p. ej. "Llamar a Carlos". */
  suggestedTitle?: string;
}

export function TaskFormDialog({ open, onClose, parent, suggestedTitle = '' }: Props) {
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const queryClient = useQueryClient();
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });
  const canAssignOthers = profile?.role === 'admin' || profile?.role === 'manager';

  const defaults = (): TaskFormInput => ({
    title: suggestedTitle,
    due_date: addDaysToDate(todayInBogota(), 1),
    due_time: '',
    assigned_to: profile?.id ?? '',
    notes: '',
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormInput, unknown, TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: defaults(),
  });

  useEffect(() => {
    if (open) reset(defaults());
    // Solo al abrir.
  }, [open]);

  const mutation = useMutation({
    mutationFn: (values: TaskFormValues) => createTask(companyId, values, parent),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.company(companyId) }),
  });

  async function onSubmit(values: TaskFormValues) {
    try {
      await mutation.mutateAsync(values);
      onClose();
    } catch (error) {
      setError('root', { message: error instanceof Error ? error.message : 'No se pudo crear la tarea.' });
    }
  }

  const today = todayInBogota();
  const quickDates = [
    { label: 'Hoy', value: today },
    { label: 'Mañana', value: addDaysToDate(today, 1) },
    { label: 'En 3 días', value: addDaysToDate(today, 3) },
    { label: 'En 1 semana', value: addDaysToDate(today, 7) },
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Nueva tarea"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="task-form" disabled={isSubmitting}>
            {isSubmitting ? 'Guardando…' : 'Crear tarea'}
          </Button>
        </>
      }
    >
      <form id="task-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Tarea" error={errors.title?.message}>
          {(p) => <Input {...p} placeholder="Llamar, enviar propuesta, agendar demo…" {...register('title')} />}
        </Field>
        <div className="flex flex-wrap gap-2">
          {quickDates.map((d) => (
            <Button key={d.label} variant="secondary" size="sm" onClick={() => setValue('due_date', d.value)}>
              {d.label}
            </Button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Fecha" error={errors.due_date?.message}>
            {(p) => <Input {...p} type="date" {...register('due_date')} />}
          </Field>
          <Field label="Hora" hint="Opcional" error={errors.due_time?.message}>
            {(p) => <Input {...p} type="time" {...register('due_time')} />}
          </Field>
        </div>
        {canAssignOthers && (
          <Field label="Responsable" error={errors.assigned_to?.message}>
            {(p) => (
              <Select {...p} {...register('assigned_to')}>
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
        )}
        <Field label="Notas" error={errors.notes?.message}>
          {(p) => <Textarea {...p} {...register('notes')} />}
        </Field>
        {errors.root && <p role="alert" className="text-sm text-state-lost">{errors.root.message}</p>}
      </form>
    </Dialog>
  );
}
