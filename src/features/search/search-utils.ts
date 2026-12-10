/**
 * Sanitiza un término de búsqueda para usarlo de forma segura dentro de filtros
 * `.or()` de PostgREST (`ilike`), eliminando caracteres que rompen la sintaxis.
 */
export function sanitizeSearchTerm(raw: string): string {
  return raw
    .trim()
    .replace(/[%_,()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
