/**
 * Espejo de las funciones SQL normalize_document / normalize_phone / normalize_email
 * (migración 01). Deben dar el mismo resultado para que la búsqueda de duplicados
 * use los índices de columnas *_normalized.
 */
export function normalizeDocument(value: string | null | undefined): string | null {
  const v = (value ?? '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  return v === '' ? null : v;
}

export function normalizePhone(value: string | null | undefined): string | null {
  const digits = (value ?? '').replace(/\D/g, '');
  const v = digits.length === 12 && digits.startsWith('57') ? digits.slice(2) : digits;
  return v === '' ? null : v;
}

export function normalizeEmail(value: string | null | undefined): string | null {
  const v = (value ?? '').trim().toLowerCase();
  return v === '' ? null : v;
}
