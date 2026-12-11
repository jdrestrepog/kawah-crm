import { queryOptions } from '@tanstack/react-query';
import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

export type TodayReminder = Database['public']['Functions']['today_reminders']['Returns'][number];

export type ReminderScope = 'mine' | 'team';

export const reminderKeys = {
  all: ['today_reminders'] as const,
  list: (companyId: string, scope: ReminderScope, today: string) =>
    [...reminderKeys.all, companyId, scope, today] as const,
};

/** Cumpleaños de hoy y citas de mañana (RF-40), calculados en hora de Bogotá. */
export function todayRemindersQuery(companyId: string, scope: ReminderScope, today: string) {
  return queryOptions({
    queryKey: reminderKeys.list(companyId, scope, today),
    queryFn: async (): Promise<TodayReminder[]> => {
      const { data, error } = await supabase.rpc('today_reminders', { p_scope: scope });
      if (error) throw error;
      return data;
    },
  });
}
