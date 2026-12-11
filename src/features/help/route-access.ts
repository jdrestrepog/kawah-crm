import type { UserRole } from '@/lib/db';
import { canConfigureCompany, canViewReports, canWorkCampaigns } from '@/lib/permissions';

/**
 * Rutas del CRM a las que puede llevar un botón de la ayuda, con quién puede
 * entrar. Debe coincidir con los permisos de src/app/AppRoutes.tsx.
 */
const ROUTE_ACCESS: Record<string, (role: UserRole) => boolean> = {
  '/': () => true,
  '/leads': (r) => r !== 'support',
  '/oportunidades': (r) => r !== 'support',
  '/cuentas': () => true,
  '/casos': () => true,
  '/campanas': canWorkCampaigns,
  '/reportes': canViewReports,
  '/datos': (r) => r !== 'support',
  '/configuracion': canConfigureCompany,
  '/ayuda': () => true,
  // '/plataforma' se resuelve aparte: depende de ser superadministrador, no del rol
};

export type LinkTarget =
  | { kind: 'help'; to: string }
  | { kind: 'screen'; to: string; allowed: boolean }
  | { kind: 'external'; href: string }
  | { kind: 'unknown'; href: string };

/** Clasifica un enlace del contenido y dice si el rol puede abrir la pantalla. */
export function classifyHelpLink(
  href: string,
  role: UserRole,
  isPlatformAdmin = false,
): LinkTarget {
  if (/^https?:\/\//.test(href) || href.startsWith('mailto:')) return { kind: 'external', href };
  if (!href.startsWith('/')) return { kind: 'unknown', href };
  const path = href.split(/[?#]/)[0];
  if (path === '/ayuda' || path.startsWith('/ayuda/')) return { kind: 'help', to: href };
  const base = path === '/' ? '/' : `/${path.split('/')[1]}`;
  if (base === '/plataforma') return { kind: 'screen', to: href, allowed: isPlatformAdmin };
  const check = ROUTE_ACCESS[base];
  if (!check) return { kind: 'unknown', href };
  return { kind: 'screen', to: href, allowed: check(role) };
}

export function isKnownRoute(href: string): boolean {
  return classifyHelpLink(href, 'admin', true).kind !== 'unknown';
}
