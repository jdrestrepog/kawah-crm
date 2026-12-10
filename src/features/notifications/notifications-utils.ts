import type { InternalNotificationsData } from './api/notifications-api';

export function countNotifications(data: InternalNotificationsData | undefined): number {
  if (!data) return 0;
  return data.overdueTasks.length + data.assignedCases.length;
}

export function formatBadgeCount(total: number): string | null {
  if (total <= 0) return null;
  return total > 99 ? '99+' : String(total);
}
