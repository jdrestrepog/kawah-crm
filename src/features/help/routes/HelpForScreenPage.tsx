import { Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { helpSlugForRoute, visibleHelpPages } from '../help-content';
import { HELP_PAGES } from '../help-pages';

/** /ayuda/para?ruta=…: lleva a la guía de esa pantalla, o al inicio de la ayuda. */
export function HelpForScreenPage() {
  const { profile, isPlatformAdmin } = useAuth();
  const [params] = useSearchParams();
  const slug = helpSlugForRoute(
    visibleHelpPages(HELP_PAGES, isPlatformAdmin),
    params.get('ruta') ?? '/',
    profile?.role ?? 'sales',
  );
  return <Navigate to={slug ? `/ayuda/${slug}` : '/ayuda'} replace />;
}
