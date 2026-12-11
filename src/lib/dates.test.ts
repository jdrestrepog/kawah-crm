import { describe, expect, it } from 'vitest';
import { addDaysToDate, bogotaLocalToIso, formatDueDate, nowForDateTimeInput, timeAgo, todayInBogota } from './dates';

describe('fechas en Bogotá', () => {
  it('hoy en Bogotá aunque en UTC ya sea mañana', () => {
    // 8 dic 02:00 UTC = 7 dic 21:00 en Bogotá
    expect(todayInBogota(new Date('2026-12-08T02:00:00Z'))).toBe('2026-12-07');
  });

  it('suma días sin saltos de zona', () => {
    expect(addDaysToDate('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('etiqueta de vencimiento', () => {
    expect(formatDueDate('2026-12-07', '2026-12-07')).toBe('Hoy');
    expect(formatDueDate('2026-12-08', '2026-12-07')).toBe('Mañana');
    expect(formatDueDate('2026-12-06', '2026-12-07')).toBe('Ayer');
    expect(formatDueDate('2026-12-15', '2026-12-07')).toBe('mar 15 dic');
  });

  it('hora local de Bogotá ↔ UTC', () => {
    expect(nowForDateTimeInput(new Date('2026-12-07T15:30:00Z'))).toBe('2026-12-07T10:30');
    expect(bogotaLocalToIso('2026-12-07T10:30')).toBe('2026-12-07T15:30:00.000Z');
  });

  it('tiempo relativo', () => {
    const now = new Date('2026-12-07T15:00:00Z');
    expect(timeAgo('2026-12-07T14:55:00Z', now)).toBe('hace 5 min');
    expect(timeAgo('2026-12-07T12:00:00Z', now)).toBe('hace 3 h');
    expect(timeAgo('2026-12-05T15:00:00Z', now)).toBe('hace 2 días');
  });
});

describe('formatShortDate', () => {
  it('da el día y el mes cortos en español', async () => {
    const { formatShortDate } = await import('./dates');
    expect(formatShortDate('2026-12-07')).toBe('7 dic');
  });
});
