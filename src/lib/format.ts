import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

const BOGOTA_TZ = 'America/Bogota';

const copFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

/**
 * Formatea pesos enteros COP como "$1.250.000" (sin espacios extra ni decimales).
 */
export function formatCOP(amount: number): string {
  const rounded = Math.round(amount);
  return copFormatter.format(rounded).replace(/\s+/g, '');
}

/**
 * Convierte una fecha UTC (timestamptz ISO) a hora de America/Bogota.
 */
export function formatBogotaDate(isoDate: string, pattern = 'd MMM yyyy'): string {
  const date = new TZDate(isoDate, BOGOTA_TZ);
  return format(date, pattern, { locale: es });
}

export function formatBogotaDateTime(isoDate: string): string {
  return formatBogotaDate(isoDate, 'd MMM yyyy, HH:mm');
}
