import { describe, expect, it } from 'vitest';
import { buildWhatsAppUrl, normalizeWhatsAppPhone, renderTemplate } from './render-template';

describe('renderTemplate', () => {
  it('reemplaza variables disponibles y reporta las faltantes', () => {
    const res = renderTemplate('Hola {nombre}, soy {vendedor} de {empresa}. {firma}', {
      nombre: 'Laura',
      vendedor: 'Carlos',
      empresa: 'Kawah',
      firma: null,
    });
    expect(res.text).toBe('Hola Laura, soy Carlos de Kawah. ');
    expect(res.missing).toEqual(['firma']);
  });
});

describe('buildWhatsAppUrl', () => {
  it('agrega 57 a celulares colombianos de 10 dígitos y codifica el texto', () => {
    expect(normalizeWhatsAppPhone('300 123 4567')).toBe('573001234567');
    expect(normalizeWhatsAppPhone('+57 300-123-4567')).toBe('573001234567');
    expect(normalizeWhatsAppPhone('12345')).toBeNull();

    const url = buildWhatsAppUrl('3001234567', 'Hola Laura!');
    expect(url).toBe('https://wa.me/573001234567?text=Hola%20Laura!');
  });
});
