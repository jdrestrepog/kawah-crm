import { describe, expect, it } from 'vitest';
import type { UserRole } from './db';
import {
  canEditOpportunities,
  canManageCampaigns,
  canViewReports,
  canWorkCampaigns,
  seesWholeCompany,
} from './permissions';

const ROLES: UserRole[] = ['admin', 'manager', 'sales', 'support', 'assistant'];

function allowed(check: (role: UserRole) => boolean): UserRole[] {
  return ROLES.filter(check);
}

describe('permisos por rol', () => {
  it('solo admin y gerente gestionan campañas', () => {
    expect(allowed(canManageCampaigns)).toEqual(['admin', 'manager']);
  });

  it('todos menos soporte trabajan la cola', () => {
    expect(allowed(canWorkCampaigns)).toEqual(['admin', 'manager', 'sales', 'assistant']);
  });

  it('el asistente ve toda la empresa pero no edita oportunidades ni ve reportes (opción A)', () => {
    expect(seesWholeCompany('assistant')).toBe(true);
    expect(canEditOpportunities('assistant')).toBe(false);
    expect(canViewReports('assistant')).toBe(false);
    expect(allowed(canEditOpportunities)).toEqual(['admin', 'manager', 'sales']);
  });
});
