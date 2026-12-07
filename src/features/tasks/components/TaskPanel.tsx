import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/features/auth/AuthProvider';
import { parentTasksQuery, type TaskParent } from '../api/tasks-api';
import { TaskFormDialog } from './TaskFormDialog';
import { TaskItem } from './TaskItem';

/** Tareas abiertas de un lead o cuenta, con botón para agregar. */
export function TaskPanel({ parent, suggestedTitle }: { parent: TaskParent; suggestedTitle?: string }) {
  const { company } = useAuth();
  const tasks = useQuery({ ...parentTasksQuery(company?.id ?? '', parent), enabled: Boolean(company) });
  const [creating, setCreating] = useState(false);

  return (
    <div>
      {tasks.data && tasks.data.length > 0 ? (
        <ul className="mb-3 divide-y divide-border">
          {tasks.data.map((t) => (
            <TaskItem key={t.id} task={t} showRelated={false} />
          ))}
        </ul>
      ) : (
        !tasks.isPending && <p className="mb-3 text-sm text-muted-foreground">Sin tareas pendientes.</p>
      )}
      <Button size="sm" variant="secondary" onClick={() => setCreating(true)}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        Nueva tarea
      </Button>
      <TaskFormDialog open={creating} onClose={() => setCreating(false)} parent={parent} suggestedTitle={suggestedTitle} />
    </div>
  );
}
