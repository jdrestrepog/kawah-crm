import type { BadgeTone } from '@/components/ui/Badge';
import type { LeadStatus } from '@/lib/db';

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: 'Nuevo',
  attempting_contact: 'Intento de contacto',
  contacted: 'Contactado',
  future_followup: 'Seguimiento futuro',
  converted: 'Convertido',
  discarded: 'Descartado',
};

export const LEAD_STATUS_TONES: Record<LeadStatus, BadgeTone> = {
  new: 'brand',
  attempting_contact: 'neutral',
  contacted: 'neutral',
  future_followup: 'risk',
  converted: 'won',
  discarded: 'lost',
};

/** Estados a los que se pasa con un clic. Descartar y convertir abren su propio diálogo. */
export const LEAD_QUICK_STATUSES: LeadStatus[] = [
  'new',
  'attempting_contact',
  'contacted',
  'future_followup',
];

export const LEAD_OPEN_STATUSES: LeadStatus[] = LEAD_QUICK_STATUSES;

export function isLeadClosed(status: LeadStatus): boolean {
  return status === 'converted' || status === 'discarded';
}

/** Orígenes sugeridos [S]: la columna es texto libre. */
export const LEAD_SOURCES = [
  { value: 'manual', label: 'Registro manual' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'web', label: 'Formulario web' },
  { value: 'referral', label: 'Referido' },
  { value: 'event', label: 'Evento o feria' },
  { value: 'social', label: 'Redes sociales' },
  { value: 'import', label: 'Importación' },
  { value: 'other', label: 'Otro' },
] as const;

export function leadSourceLabel(value: string): string {
  return LEAD_SOURCES.find((s) => s.value === value)?.label ?? value;
}
