export interface TemplateVars {
  nombre?: string | null;
  apellido?: string | null;
  vendedor?: string | null;
  empresa?: string | null;
  telefono_empresa?: string | null;
  whatsapp_empresa?: string | null;
  direccion?: string | null;
  sitio_web?: string | null;
  horario?: string | null;
  firma?: string | null;
  fecha_cita?: string | null;
  hora_cita?: string | null;
  producto?: string | null;
}

export const SUPPORTED_TEMPLATE_VARS = [
  'nombre',
  'apellido',
  'vendedor',
  'empresa',
  'telefono_empresa',
  'whatsapp_empresa',
  'direccion',
  'sitio_web',
  'horario',
  'firma',
  'fecha_cita',
  'hora_cita',
  'producto',
] as const;

const VAR_REGEX = /\{([a-z_]+)\}/g;

/**
 * Reemplaza variables `{clave}` en una plantilla.
 * Variables sin valor se reemplazan por cadena vacía y se reportan en `missing`.
 */
export function renderTemplate(
  body: string,
  vars: TemplateVars,
): { text: string; missing: string[] } {
  const missingSet = new Set<string>();
  const map = vars as Record<string, string | null | undefined>;

  const text = body.replace(VAR_REGEX, (_match, key: string) => {
    const val = map[key]?.trim() ?? '';
    if (!val) {
      missingSet.add(key);
      return '';
    }
    return val;
  });

  return { text, missing: Array.from(missingSet) };
}

/**
 * Normaliza un número a formato E.164 sin `+` para `https://wa.me/...`.
 * Los números colombianos de 10 dígitos (ej. 3001234567) reciben prefijo `57`.
 */
export function normalizeWhatsAppPhone(raw: string | null | undefined): string | null {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('3')) {
    return `57${digits}`;
  }
  if (digits.length >= 11 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export function buildWhatsAppUrl(rawPhone: string | null | undefined, text: string): string | null {
  const phone = normalizeWhatsAppPhone(rawPhone);
  if (!phone) return null;
  const trimmed = text.trim();
  return trimmed
    ? `https://wa.me/${phone}?text=${encodeURIComponent(trimmed)}`
    : `https://wa.me/${phone}`;
}
