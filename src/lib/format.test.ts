import { describe, expect, it } from 'vitest';
import { formatBogotaDate, formatCOP } from './format';

describe('formatCOP', () => {
  it('formatea montos en COP sin decimales', () => {
    expect(formatCOP(1250000)).toBe('$1.250.000');
    expect(formatCOP(0)).toBe('$0');
    expect(formatCOP(39900)).toBe('$39.900');
  });
});

describe('formatBogotaDate', () => {
  it('convierte UTC a fecha en America/Bogota (UTC-5)', () => {
    // 2026-12-08 02:00 UTC corresponde al 7 dic 2026 21:00 en Bogotá
    const formatted = formatBogotaDate('2026-12-08T02:00:00Z', 'yyyy-MM-dd');
    expect(formatted).toBe('2026-12-07');
  });
});
