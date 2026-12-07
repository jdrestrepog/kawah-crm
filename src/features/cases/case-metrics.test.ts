import { describe, expect, it } from 'vitest';
import { formatDuration } from './case-metrics';

describe('formatDuration', () => {
  it('minutos, horas y días', () => {
    expect(formatDuration('2026-12-07T10:00:00Z', '2026-12-07T10:35:00Z')).toBe('35 min');
    expect(formatDuration('2026-12-07T10:00:00Z', '2026-12-07T14:10:00Z')).toBe('4 h 10 min');
    expect(formatDuration('2026-12-07T10:00:00Z', '2026-12-09T13:00:00Z')).toBe('2 d 3 h');
    expect(formatDuration('2026-12-07T10:00:00Z', '2026-12-08T10:00:00Z')).toBe('1 d');
  });
});
