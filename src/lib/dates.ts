import { TZDate } from '@date-fns/tz';
import { addDays, format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';

export const BOGOTA_TZ = 'America/Bogota';

/** Fecha de hoy en Bogotá como 'yyyy-MM-dd' (las tareas se agrupan por día de Bogotá). */
export function todayInBogota(now: Date = new Date()): string {
  return format(new TZDate(now, BOGOTA_TZ), 'yyyy-MM-dd');
}

/** Suma días a una fecha 'yyyy-MM-dd' sin pasar por zonas horarias. */
export function addDaysToDate(date: string, days: number): string {
  return format(addDays(parseISO(date), days), 'yyyy-MM-dd');
}

/** "Hoy", "Mañana", "Ayer" o "lun 15 dic". */
export function formatDueDate(date: string, today: string = todayInBogota()): string {
  if (date === today) return 'Hoy';
  if (date === addDaysToDate(today, 1)) return 'Mañana';
  if (date === addDaysToDate(today, -1)) return 'Ayer';
  return format(parseISO(date), 'EEE d MMM', { locale: es });
}

/** "7 dic": fecha corta para encabezados (p. ej. "Semana del 7 dic"). */
export function formatShortDate(date: string): string {
  return format(parseISO(date), 'd MMM', { locale: es });
}

/** Valor para <input type="datetime-local"> con la hora actual de Bogotá. */
export function nowForDateTimeInput(now: Date = new Date()): string {
  return format(new TZDate(now, BOGOTA_TZ), "yyyy-MM-dd'T'HH:mm");
}

/** Convierte 'yyyy-MM-ddTHH:mm' escrito en hora de Bogotá a ISO UTC. */
export function bogotaLocalToIso(local: string): string {
  const [date, time] = local.split('T');
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(new TZDate(y, m - 1, d, hh, mm, BOGOTA_TZ).getTime()).toISOString();
}

/** "hace 5 min", "hace 3 h", "hace 2 días". */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'ahora';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  return `hace ${days} ${days === 1 ? 'día' : 'días'}`;
}
