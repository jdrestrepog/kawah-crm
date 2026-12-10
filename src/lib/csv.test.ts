import { describe, expect, it } from 'vitest';
import { parseCsv, toCsv } from './csv';

describe('parseCsv', () => {
  it('parsea CSV con comas, comillas y acentos en encabezados', () => {
    const input = '\uFEFFNombre,Teléfono,Correo\r\n"Restaurante, El Sol",3001234567,hola@sol.co\r\n';
    const result = parseCsv(input);
    expect(result.headers).toEqual(['nombre', 'telefono', 'correo']);
    expect(result.rows).toEqual([
      {
        nombre: 'Restaurante, El Sol',
        telefono: '3001234567',
        correo: 'hola@sol.co',
      },
    ]);
  });

  it('auto-detecta punto y coma (Excel en español)', () => {
    const input = 'nombre;ciudad\nCafé Central;Medellín\n';
    const result = parseCsv(input);
    expect(result.rows).toEqual([{ nombre: 'Café Central', ciudad: 'Medellín' }]);
  });
});

describe('toCsv', () => {
  it('genera CSV con BOM UTF-8 y neutraliza fórmulas de Excel', () => {
    const csv = toCsv(
      [
        { key: 'name', label: 'Nombre' },
        { key: 'note', label: 'Nota' },
      ],
      [{ name: 'Kawah', note: '=SUM(A1:A2)' }],
    );
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain("'=SUM(A1:A2)");
  });
});
