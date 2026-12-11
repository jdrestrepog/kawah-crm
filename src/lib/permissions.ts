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
