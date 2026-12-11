import type { BadgeTone } from '@/components/ui/Badge';
import type { Enums } from '@/lib/db';
import type { SegmentEntity, SegmentFilters } from './schemas/campaign-schemas';

export type CampaignStatus = Enums<'campaign_status'>;
export type RecipientStatus = Enums<'campaign_recipient_status'>;

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  draft: 'Borrador',
  active: 'Activa',
  paused: 'Pausada',
  finished: 'Terminada',
};

export const CAMPAIGN_STATUS_TONES: Record<CampaignStatus, BadgeTone> = {
  draft: 'neutral',
  active: 'brand',
  paused: 'risk',
  finished: 'won',
};

export const RECIPIENT_STATUS_LABELS: Record<RecipientStatus, string> = {
  pending: 'Pendiente',
  sent: 'Enviado',
  responded: 'Respondió',
  skipped: 'Saltado',
  do_not_contact: 'No contactar',
};

export const SEGMENT_ENTITY_LABELS: Record<SegmentEntity, string> = {
  lead: 'Leads',
  contact: 'Contactos de cuentas',
};

export const MONTH_LABELS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export interface SegmentLabelLookups {
  leadStatus: (value: string) => string;
  leadSource: (value: string) => string;
  accountStatus: (value: string) => string;
  member: (id: string) => string;
}

/** Resumen legible de los filtros, para listas y confirmaciones. */
export function describeSegmentFilters(
  entity: SegmentEntity,
  filters: SegmentFilters,
  labels: SegmentLabelLookups,
): string[] {
  const parts: string[] = [SEGMENT_ENTITY_LABELS[entity]];
  if (filters.lead_statuses?.length)
    parts.push(`Estado: ${filters.lead_statuses.map(labels.leadStatus).join(', ')}`);
  if (filters.sources?.length)
    parts.push(`Origen: ${filters.sources.map(labels.leadSource).join(', ')}`);
  if (filters.account_statuses?.length)
    parts.push(`Cuenta: ${filters.account_statuses.map(labels.accountStatus).join(', ')}`);
  if (filters.owner_ids?.length)
    parts.push(`Responsable: ${filters.owner_ids.map(labels.member).join(', ')}`);
  if (filters.cities?.length) parts.push(`Ciudad: ${filters.cities.join(', ')}`);
  if (filters.tags?.length) parts.push(`Etiquetas: ${filters.tags.join(', ')}`);
  if (filters.inactive_days) parts.push(`Sin actividad en ${filters.inactive_days} días`);
  if (filters.birthday_month)
    parts.push(`Cumpleaños en ${MONTH_LABELS[filters.birthday_month - 1].toLowerCase()}`);
  if (parts.length === 1) parts.push('Todos');
  return parts;
}

/** Porcentaje entero, sin pasar de 100 y sin dividir por cero. */
export function percent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((part / total) * 100));
}

export interface CampaignReportRow {
  assigned_to: string;
  full_name: string;
  total: number;
  pending: number;
  sent: number;
  responded: number;
  skipped: number;
  do_not_contact: number;
  converted: number;
  opportunities: number;
  won: number;
  won_amount: number;
}

export type CampaignTotals = Omit<CampaignReportRow, 'assigned_to' | 'full_name'>;

export function sumReport(rows: CampaignReportRow[]): CampaignTotals {
  const totals: CampaignTotals = {
    total: 0,
    pending: 0,
    sent: 0,
    responded: 0,
    skipped: 0,
    do_not_contact: 0,
    converted: 0,
    opportunities: 0,
    won: 0,
    won_amount: 0,
  };
  for (const row of rows) {
    for (const key of Object.keys(totals) as (keyof CampaignTotals)[]) {
      totals[key] += row[key];
    }
  }
  return totals;
}

/** Nombre de la persona en la cola, con apellido si existe. */
export function recipientName(r: { first_name: string; last_name: string | null }): string {
  return [r.first_name, r.last_name].filter(Boolean).join(' ');
}
