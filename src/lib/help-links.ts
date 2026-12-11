/**
 * Enlaces a guías de "¿Cómo lo hago?" usados desde otras pantallas.
 * La prueba del centro de ayuda verifica que cada uno exista.
 */
export const HELP_LINKS = {
  authorizations: '/ayuda/autorizaciones',
} as const;

/** Abre la guía de la pantalla actual (la resuelve el centro de ayuda). */
export function contextHelpHref(pathname: string, search: string): string {
  return `/ayuda/para?ruta=${encodeURIComponent(pathname + search)}`;
}
