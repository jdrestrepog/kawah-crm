import type { UserRole } from './db';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  manager: 'Gerente',
  sales: 'Vendedor',
  support: 'Soporte',
  assistant: 'Asistente',
};

export function canConfigureCompany(role: UserRole): boolean {
  return role === 'admin';
}

export function canManageTemplates(role: UserRole): boolean {
  return role === 'admin' || role === 'manager';
}

export function seesWholeCompany(role: UserRole): boolean {
  return role === 'admin' || role === 'manager' || role === 'assistant';
}

export function canViewReports(role: UserRole): boolean {
  return role !== 'assistant';
}

export function canExportData(role: UserRole, canExportFlag: boolean): boolean {
  if (role === 'admin') return true;
  if (role === 'manager') return canExportFlag;
  return false;
}

/** Admin, gerente y soporte gestionan casos; el vendedor solo los ve (matriz del spec). */
export function canManageCases(role: UserRole): boolean {
  return role === 'admin' || role === 'manager' || role === 'support';
}

/** Crear segmentos y campañas, activarlas y ver su reporte (RF-36, RF-37, RF-45). */
export function canManageCampaigns(role: UserRole): boolean {
  return role === 'admin' || role === 'manager';
}

/** Trabajar la cola de campañas por WhatsApp; soporte no participa (RF-38). */
export function canWorkCampaigns(role: UserRole): boolean {
  return role !== 'support';
}

/** El asistente no crea ni edita oportunidades (opción A, 10 dic. 2026). */
export function canEditOpportunities(role: UserRole): boolean {
  return role !== 'support' && role !== 'assistant';
}
