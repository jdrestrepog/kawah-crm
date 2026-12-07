import type { UserRole } from './database.types';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  manager: 'Gerente',
  sales: 'Vendedor',
  support: 'Soporte',
};

export function canConfigureCompany(role: UserRole): boolean {
  return role === 'admin';
}

export function canExportData(role: UserRole, canExportFlag: boolean): boolean {
  if (role === 'admin') return true;
  if (role === 'manager') return canExportFlag;
  return false;
}
