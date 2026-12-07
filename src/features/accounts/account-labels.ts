import type { BadgeTone } from '@/components/ui/Badge';
import type { Enums } from '@/lib/db';

export type AccountStatus = Enums<'account_status'>;
export type AccountKind = Enums<'account_kind'>;

export const ACCOUNT_STATUS_LABELS: Record<AccountStatus, string> = {
  prospect: 'Prospecto',
  customer: 'Cliente',
  former_customer: 'Excliente',
};

export const ACCOUNT_STATUS_TONES: Record<AccountStatus, BadgeTone> = {
  prospect: 'neutral',
  customer: 'won',
  former_customer: 'risk',
};

export const ACCOUNT_KIND_LABELS: Record<AccountKind, string> = {
  business: 'Negocio',
  person: 'Persona',
};

/** Tipos de documento usados en Colombia [S]. La columna es texto libre. */
export const DOCUMENT_TYPES = [
  { value: 'NIT', label: 'NIT' },
  { value: 'CC', label: 'Cédula de ciudadanía' },
  { value: 'CE', label: 'Cédula de extranjería' },
  { value: 'PP', label: 'Pasaporte' },
] as const;
