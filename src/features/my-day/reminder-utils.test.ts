import { describe, expect, it } from 'vitest';
import {
  formatAppointmentDate,
  formatAppointmentTime,
  formatWaiting,
  sortReminders,
} from './reminder-utils';

describe('recordatorios de Hoy', () => {
  it('ordena pendientes primero y las citas por hora', () => {
    const sorted = sortReminders([
      {
        id: 1,
        kind: 'appointment_reminder' as const,
        sent_today: false,
        appointment_time: '15:00:00',
      },
      {
        id: 2,
        kind: 'appointment_reminder' as const,
        sent_today: true,
        appointment_time: '08:00:00',
      },
      { id: 3, sent_today: false, appointment_time: null },
      {
        id: 4,
        kind: 'appointment_reminder' as const,
        sent_today: false,
        appointment_time: '09:30:00',
      },
    ]);
    expect(sorted.map((r) => r.id)).toEqual([4, 1, 3, 2]);
  });

  it('formatea la hora en 12 horas', () => {
    expect(formatAppointmentTime('09:05:00')).toBe('9:05 a. m.');
    expect(formatAppointmentTime('12:00')).toBe('12:00 p. m.');
    expect(formatAppointmentTime('00:30')).toBe('12:30 a. m.');
    expect(formatAppointmentTime(null)).toBeNull();
  });

  it('formatea la fecha con día de la semana', () => {
    expect(formatAppointmentDate('2026-12-11')).toBe('viernes 11 de diciembre');
  });

  it('formatea la espera en minutos y horas', () => {
    expect(formatWaiting(45)).toBe('45 min');
    expect(formatWaiting(120)).toBe('2 h');
    expect(formatWaiting(130)).toBe('2 h 10 min');
    expect(formatWaiting(null)).toBeNull();
  });
});
