import { queryOptions } from '@tanstack/react-query';
import { addDaysToDate } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import type { TaskFormValues } from '../schemas/task-schema';

export type TaskParent =
  | { kind: 'lead'; id: string }
  | { kind: 'account'; id: string }
  | { kind: 'case'; id: string };

const TASK_PARENT_COLUMN = { lead: 'lead_id', account: 'account_id', case: 'case_id' } as const;

export const taskKeys = {
  all: ['tasks'] as const,
  company: (companyId: string) => [...taskKeys.all, companyId] as const,
  myDay: (companyId: string, userId: string, today: string) =>
    [...taskKeys.company(companyId), 'my-day', userId, today] as const,
  byParent: (companyId: string, parent: TaskParent) =>
    [...taskKeys.company(companyId), parent.kind, parent.id] as const,
};

const TASK_COLUMNS =
  'id, title, notes, due_date, due_time, status, assigned_to, lead_id, account_id, opportunity_id, accounts(name), leads(first_name, last_name, business_name), case_id, cases(number, subject)' as const;

/** Mis tareas abiertas: vencidas, de hoy y de los próximos 7 días. */
export function myTasksQuery(companyId: string, userId: string, today: string) {
  return queryOptions({
    queryKey: taskKeys.myDay(companyId, userId, today),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tasks')
        .select(TASK_COLUMNS)
        .eq('assigned_to', userId)
        .eq('status', 'open')
        // Recompras y recomendaciones van en los recordatorios de "Hoy"
        .not('task_type', 'in', '(repurchase,recommendation)')
        .lte('due_date', addDaysToDate(today, 7))
        .order('due_date')
        .order('due_time', { nullsFirst: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
}

export type TaskRow = Awaited<ReturnType<NonNullable<ReturnType<typeof myTasksQuery>['queryFn']>>>[number];

export function parentTasksQuery(companyId: string, parent: TaskParent) {
  return queryOptions({
    queryKey: taskKeys.byParent(companyId, parent),
    queryFn: async (): Promise<TaskRow[]> => {
      const { data, error } = await supabase
        .from('tasks')
        .select(TASK_COLUMNS)
        .eq(TASK_PARENT_COLUMN[parent.kind], parent.id)
        .eq('status', 'open')
        .order('due_date')
        .limit(50);
      if (error) throw error;
      return data;
    },
  });
}

export async function createTask(companyId: string, values: TaskFormValues, parent?: TaskParent) {
  const { error } = await supabase.from('tasks').insert({
    company_id: companyId,
    ...values,
    lead_id: parent?.kind === 'lead' ? parent.id : null,
    account_id: parent?.kind === 'account' ? parent.id : null,
    case_id: parent?.kind === 'case' ? parent.id : null,
  });
  if (error) throw error;
}

export async function setTaskDone(id: string, done: boolean) {
  const { error } = await supabase
    .from('tasks')
    .update({ status: done ? 'done' : 'open' })
    .eq('id', id);
  if (error) throw error;
}

export async function rescheduleTask(id: string, dueDate: string) {
  const { error } = await supabase.from('tasks').update({ due_date: dueDate }).eq('id', id);
  if (error) throw error;
}

export interface FollowupInput {
  title: string;
  task_type: 'repurchase' | 'recommendation';
  due_date: string;
  offer: string;
  template_id: string | null;
  repeat_every_days: number | null;
  assigned_to: string;
  lead_id: string | null;
  account_id: string | null;
  contact_id: string | null;
  opportunity_id: string | null;
}

/** Recompra o recomendación programada a mano (entrega 1F manual). */
export async function createFollowup(companyId: string, input: FollowupInput): Promise<void> {
  const { error } = await supabase.from('tasks').insert({ company_id: companyId, ...input });
  if (error) throw new Error(error.message);
}

/** Contactos de una cuenta, para elegir a quién va el mensaje. */
export function accountContactsForFollowupQuery(companyId: string, accountId: string) {
  return queryOptions({
    queryKey: [...taskKeys.company(companyId), 'followup-contacts', accountId] as const,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contacts')
        .select('id, first_name, last_name, is_primary')
        .eq('account_id', accountId)
        .is('archived_at', null)
        .order('is_primary', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}
