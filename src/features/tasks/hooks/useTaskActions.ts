import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import { rescheduleTask, setTaskDone, taskKeys, type TaskRow } from '../api/tasks-api';

/**
 * Completar y reprogramar en un clic (F5). Optimista: la tarea desaparece al marcarla
 * y vuelve si la base rechaza el cambio.
 */
export function useTaskActions() {
  const queryClient = useQueryClient();
  const { company } = useAuth();
  const key = taskKeys.company(company?.id ?? '');

  async function optimisticRemove(id: string) {
    await queryClient.cancelQueries({ queryKey: key });
    const snapshots = queryClient.getQueriesData<TaskRow[]>({ queryKey: key });
    queryClient.setQueriesData<TaskRow[]>({ queryKey: key }, (old) => old?.filter((t) => t.id !== id));
    return { snapshots };
  }

  function rollback(context?: { snapshots: [readonly unknown[], TaskRow[] | undefined][] }) {
    context?.snapshots.forEach(([k, data]) => queryClient.setQueryData(k, data));
  }

  const settle = () => queryClient.invalidateQueries({ queryKey: key });

  return {
    complete: useMutation({
      mutationFn: (id: string) => setTaskDone(id, true),
      onMutate: optimisticRemove,
      onError: (_e, _v, ctx) => rollback(ctx),
      onSettled: settle,
    }),
    reschedule: useMutation({
      mutationFn: ({ id, dueDate }: { id: string; dueDate: string }) => rescheduleTask(id, dueDate),
      onSettled: settle,
    }),
  };
}
