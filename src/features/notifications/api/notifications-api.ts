import { queryOptions } from '@tanstack/react-query';
import { formatBogotaDate } from '@/lib/format';
import { supabase } from '@/lib/supabase';

export interface OverdueTaskNotice {
  id: string;
  title: string;
  due_date: string;
}

export interface AssignedCaseNotice {
  id: string;
  number: number;
  subject: string;
  priority: string;
  status: string;
}

export interface InternalNotificationsData {
  overdueTasks: OverdueTaskNotice[];
  assignedCases: AssignedCaseNotice[];
}

export const notificationKeys = {
  all: (companyId: string, userId: string) => ['notifications', companyId, userId] as const,
};

export function internalNotificationsQuery(companyId: string, userId: string) {
  return queryOptions({
    queryKey: notificationKeys.all(companyId, userId),
    refetchInterval: 60_000,
    queryFn: async (): Promise<InternalNotificationsData> => {
      const todayBogota = formatBogotaDate(new Date().toISOString(), 'yyyy-MM-dd');

      const [tasksRes, casesRes] = await Promise.all([
        supabase
          .from('tasks')
          .select('id, title, due_date')
          .eq('assigned_to', userId)
          .eq('status', 'open')
          .lt('due_date', todayBogota)
          .order('due_date', { ascending: true })
          .limit(20),
        supabase
          .from('cases')
          .select('id, number, subject, priority, status')
          .eq('assigned_to', userId)
          .not('status', 'in', '("resolved","closed")')
          .order('opened_at', { ascending: false })
          .limit(20),
      ]);

      if (tasksRes.error) throw new Error(tasksRes.error.message);
      if (casesRes.error) throw new Error(casesRes.error.message);

      return {
        overdueTasks: tasksRes.data ?? [],
        assignedCases: casesRes.data ?? [],
      };
    },
  });
}
