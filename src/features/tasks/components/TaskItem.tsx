import { Check, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { addDaysToDate, formatDueDate, todayInBogota } from '@/lib/dates';
import type { TaskRow } from '../api/tasks-api';
import { useTaskActions } from '../hooks/useTaskActions';

function relatedLabel(task: TaskRow): { to: string; label: string } | null {
  if (task.case_id && task.cases) return { to: `/casos/${task.case_id}`, label: `Caso #${task.cases.number}` };
  if (task.account_id && task.accounts) return { to: `/cuentas/${task.account_id}`, label: task.accounts.name };
  if (task.lead_id && task.leads) {
    const l = task.leads;
    return { to: `/leads?q=${encodeURIComponent(l.first_name)}`, label: l.business_name || `${l.first_name} ${l.last_name ?? ''}`.trim() };
  }
  return null;
}

export function TaskItem({ task, showRelated = true }: { task: TaskRow; showRelated?: boolean }) {
  const { complete, reschedule } = useTaskActions();
  const today = todayInBogota();
  const overdue = task.due_date < today;
  const related = showRelated ? relatedLabel(task) : null;

  return (
    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <button
        type="button"
        onClick={() => complete.mutate(task.id)}
        aria-label={`Marcar como hecha: ${task.title}`}
        className="group mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-border hover:border-state-won"
      >
        <Check className="h-3 w-3 text-state-won opacity-0 group-hover:opacity-100" aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-foreground">{task.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          <span className={cn(overdue && 'font-semibold text-state-lost')}>
            {overdue ? `Vencida · ${formatDueDate(task.due_date, today)}` : formatDueDate(task.due_date, today)}
            {task.due_time && ` · ${task.due_time.slice(0, 5)}`}
          </span>
          {related && (
            <Link to={related.to} className="inline-flex items-center hover:text-brand">
              {related.label}
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </p>
      </div>
      <div className="flex shrink-0 gap-1">
        <Button
          variant="ghost"
          size="sm"
          disabled={reschedule.isPending}
          onClick={() => reschedule.mutate({ id: task.id, dueDate: addDaysToDate(today, 1) })}
        >
          Mañana
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="hidden sm:inline-flex"
          disabled={reschedule.isPending}
          onClick={() => reschedule.mutate({ id: task.id, dueDate: addDaysToDate(today, 7) })}
        >
          +1 semana
        </Button>
      </div>
    </li>
  );
}
