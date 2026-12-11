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

describe('renderTemplate con datos de la cita', () => {
  it('reemplaza fecha y hora de la cita', () => {
    const { text, missing } = renderTemplate(
      'Hola {nombre}, mañana {fecha_cita} a las {hora_cita}.',
      {
        nombre: 'Ana',
        fecha_cita: 'viernes 12 de diciembre',
        hora_cita: '10:00 a. m.',
      },
    );
    expect(text).toBe('Hola Ana, mañana viernes 12 de diciembre a las 10:00 a. m..');
    expect(missing).toEqual([]);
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
