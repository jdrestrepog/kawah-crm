import { describe, expect, it } from 'vitest';
import {
  accountCsvRowSchema,
  contactCsvRowSchema,
  leadCsvRowSchema,
  mapCsvRowAliases,
} from './import-schemas';

describe('import-schemas', () => {
  it('valida una fila de lead con encabezados en español', () => {
    const mapped = mapCsvRowAliases('leads', {
      nombre: 'Laura',
      apellido: 'Gómez',
      empresa: 'Café Norte',
      telefono: '3001234567',
      correo: 'laura@cafenorte.co',
    });
    const result = leadCsvRowSchema.safeParse(mapped);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.source).toBe('importación');
      expect(result.data.business_name).toBe('Café Norte');
    }
  });

  it('rechaza correo inválido en cuenta', () => {
    const mapped = mapCsvRowAliases('accounts', {
      nombre: 'Tienda Tech',
      correo: 'correo-invalido',
    });
    const result = accountCsvRowSchema.safeParse(mapped);
    expect(result.success).toBe(false);
  });

  it('exige nombre de cuenta en contactos', () => {
    const mapped = mapCsvRowAliases('contacts', {
      nombre: 'Carlos',
    });
    const result = contactCsvRowSchema.safeParse(mapped);
    expect(result.success).toBe(false);
  });
});
