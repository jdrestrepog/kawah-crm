import { describe, expect, it } from 'vitest';
import { normalizeDocument, normalizeEmail, normalizePhone } from './normalize';

describe('normalizadores (iguales a SQL)', () => {
  it('documento: solo letras y dígitos en mayúscula', () => {
    expect(normalizeDocument('900.123.456-7')).toBe('9001234567');
    expect(normalizeDocument('ce-ab 12')).toBe('CEAB12');
    expect(normalizeDocument(' - ')).toBeNull();
  });

  it('teléfono: dígitos, sin indicativo 57 cuando quedan 12', () => {
    expect(normalizePhone('+57 300 123 4567')).toBe('3001234567');
    expect(normalizePhone('(604) 444 5566')).toBe('6044445566');
    expect(normalizePhone('')).toBeNull();
  });

  it('correo: minúsculas sin espacios', () => {
    expect(normalizeEmail('  Ana@Cafe.CO ')).toBe('ana@cafe.co');
  });
});
