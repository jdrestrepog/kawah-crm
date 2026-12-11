import { CircleHelp } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { contextHelpHref } from '@/lib/help-links';

/** Ícono ? del encabezado: abre la guía de la pantalla actual (H-05). */
export function ContextHelpButton() {
  const { pathname, search } = useLocation();
  if (pathname.startsWith('/ayuda') || pathname.startsWith('/plataforma')) return null;
  return (
    <Link
      to={contextHelpHref(pathname, search)}
      aria-label="¿Cómo lo hago? Ayuda de esta pantalla"
      title="¿Cómo lo hago?"
      className="inline-flex h-9 w-9 items-center justify-center rounded-control text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <CircleHelp className="h-5 w-5" aria-hidden="true" />
    </Link>
  );
}
