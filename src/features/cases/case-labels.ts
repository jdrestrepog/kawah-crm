import type { BadgeTone } from '@/components/ui/Badge';
import type { CasePriority, CaseStatus, CaseType, SourceSystem } from '@/lib/db';

export const CASE_TYPE_LABELS: Record<CaseType, string> = {
  support_request: 'Solicitud de soporte',
  question: 'Consulta',
  incident: 'Incidente',
};

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  open: 'Abierto',
  in_progress: 'En curso',
  waiting_customer: 'Esperando al cliente',
  resolved: 'Resuelto',
  closed: 'Cerrado',
};

export const CASE_STATUS_TONES: Record<CaseStatus, BadgeTone> = {
  open: 'brand',
  in_progress: 'neutral',
  waiting_customer: 'risk',
  resolved: 'won',
  closed: 'neutral',
};

export const CASE_PRIORITY_LABELS: Record<CasePriority, string> = {
  low: 'Baja',
  normal: 'Normal',
  high: 'Alta',
  urgent: 'Urgente',
};

export const CASE_PRIORITY_TONES: Record<CasePriority, BadgeTone> = {
  low: 'neutral',
  normal: 'neutral',
  high: 'risk',
  urgent: 'lost',
};

export const SOURCE_SYSTEM_LABELS: Record<SourceSystem, string> = {
  kawahpos: 'KawahPOS',
  kawahtech: 'Kawah Tech',
};

export const OPEN_CASE_STATUSES: CaseStatus[] = ['open', 'in_progress', 'waiting_customer'];

export function isCaseOpen(status: CaseStatus): boolean {
  return OPEN_CASE_STATUSES.includes(status);
}
