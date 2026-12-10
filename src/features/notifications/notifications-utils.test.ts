import { describe, expect, it } from 'vitest';
import { countNotifications, formatBadgeCount } from './notifications-utils';

describe('notifications-utils', () => {
  it('suma tareas vencidas y casos asignados', () => {
    expect(
      countNotifications({
        overdueTasks: [{ id: '1', title: 'Llamar', due_date: '2026-12-01' }],
        assignedCases: [
          { id: 'c1', number: 1, subject: 'Soporte POS', priority: 'high', status: 'open' },
          { id: 'c2', number: 2, subject: 'Consulta', priority: 'normal', status: 'open' },
        ],
      }),
    ).toBe(3);
    expect(countNotifications(undefined)).toBe(0);
  });

  it('formatea el contador del badge con tope 99+', () => {
    expect(formatBadgeCount(0)).toBeNull();
    expect(formatBadgeCount(5)).toBe('5');
    expect(formatBadgeCount(120)).toBe('99+');
  });
});
