import { formatBogotaDate } from '@/lib/format';

export interface ReminderLike {
  sent_today: boolean;
  appointment_time: string | null;
}

/** Pendientes primero; las citas por hora (sin hora al final). */
export function sortReminders<T extends ReminderLike>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.sent_today !== b.sent_today) return a.sent_today ? 1 : -1;
    const ta = a.appointment_time ?? '99:99';
    const tb = b.appointment_time ?? '99:99';
    return ta.localeCompare(tb);
  });
}

/** "10:30" → "10:30 a. m." en formato colombiano. */
export function formatAppointmentTime(time: string | null): string | null {
  if (!time) return null;
  const [h, m] = time.split(':').map(Number);
  const period = h < 12 ? 'a. m.' : 'p. m.';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

/** "2026-12-12" → "viernes 12 de diciembre". */
export function formatAppointmentDate(date: string | null): string | null {
  if (!date) return null;
  return formatBogotaDate(`${date}T12:00:00Z`, "EEEE d 'de' MMMM");
}

export const BLOCK_REASON_LABELS: Record<string, string> = {
  branding_incomplete: 'Completa la marca para enviar publicidad',
  no_consent: 'Sin autorización',
  do_not_contact: 'No contactar',
  weekly_cap: 'Ya recibió publicidad esta semana',
  no_subject: 'Sin persona de contacto',
};

/** Minutos hábiles a texto corto: "45 min", "2 h 10 min". */
export function formatWaiting(minutes: number | null): string | null {
  if (minutes === null) return null;
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
