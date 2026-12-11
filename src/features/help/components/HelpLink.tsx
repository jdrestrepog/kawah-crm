import { ArrowRight, Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { textOf } from '../markdown-utils';
import { classifyHelpLink } from '../route-access';

const ACTION =
  'my-1 mr-2 inline-flex items-center gap-1.5 rounded-control bg-brand/10 px-3 py-1.5 text-sm font-semibold text-brand no-underline hover:bg-brand/15 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/**
 * Enlace de la ayuda: a otra guía, a una pantalla del CRM (botón "Ir a …") o
 * bloqueado si el rol no puede entrar a esa pantalla (H-03).
 */
export function HelpLink({ href = '', children }: { href?: string; children?: ReactNode }) {
  const { profile, isPlatformAdmin } = useAuth();
  const target = classifyHelpLink(href, profile?.role ?? 'sales', isPlatformAdmin);
  const isAction = textOf(children).trim().startsWith('Ir a');

  if (target.kind === 'external') {
    return (
      <a
        href={target.href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-brand underline"
      >
        {children}
      </a>
    );
  }
  if (target.kind === 'help') {
    return (
      <Link to={target.to} className="font-medium text-brand underline">
        {children}
      </Link>
    );
  }
  if (target.kind === 'screen' && target.allowed) {
    return (
      <Link to={target.to} className={isAction ? ACTION : 'text-brand underline'}>
        {children}
        {isAction && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
      </Link>
    );
  }
  if (target.kind === 'screen') {
    return (
      <span
        className="my-1 mr-2 inline-flex items-center gap-1.5 rounded-control bg-muted px-3 py-1.5 text-sm text-muted-foreground"
        title="Tu rol no tiene acceso a esta pantalla"
      >
        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
        {children}
        <span className="text-xs">
          ·{' '}
          {target.to.startsWith('/plataforma')
            ? 'Solo el equipo de Kawah'
            : 'Esto lo hace el administrador'}
        </span>
      </span>
    );
  }
  return <span>{children}</span>;
}
