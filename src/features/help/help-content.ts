import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import type { UserRole } from '@/lib/db';

/** Secciones del centro de ayuda, en el orden en que se muestran. */
export const HELP_SECTIONS = [
  { key: 'inicio', label: 'Qué es Kawah CRM' },
  { key: 'arranque', label: 'Empieza aquí' },
  { key: 'roles', label: 'Según tu rol' },
  { key: 'recetas', label: 'Recetas para vender más' },
  { key: 'pantallas', label: 'Cada pantalla en 1 minuto' },
  { key: 'permisos', label: 'Datos y permisos' },
  { key: 'preguntas', label: 'Preguntas rápidas' },
  { key: 'plataforma', label: 'Para Kawah (superadministrador)' },
] as const;
export type HelpSection = (typeof HELP_SECTIONS)[number]['key'];

const roleSchema = z.enum(['admin', 'manager', 'sales', 'support', 'assistant']);

export const helpFrontmatterSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  description: z.string().min(1),
  section: z.enum(HELP_SECTIONS.map((s) => s.key) as [HelpSection, ...HelpSection[]]),
  roles: z.array(roleSchema).min(1),
  order: z.number().int(),
  keywords: z.array(z.coerce.string()).default([]),
  screens: z.array(z.string()).default([]),
  /** Solo la ve el superadministrador de plataforma (equipo Kawah). */
  platformOnly: z.boolean().default(false),
});

export type HelpPage = z.infer<typeof helpFrontmatterSchema> & { body: string };

const FRONTMATTER = /^---\n([\s\S]*?)\n---\n?/;

/** Separa los datos del encabezado (YAML) del cuerpo en Markdown. */
export function parseHelpFile(raw: string, file = 'archivo'): HelpPage {
  const match = FRONTMATTER.exec(raw);
  if (!match) throw new Error(`${file}: falta el encabezado --- ... ---`);
  const data = helpFrontmatterSchema.parse(parseYaml(match[1]));
  return { ...data, body: raw.slice(match[0].length).trim() };
}

/** Normaliza para buscar sin tildes ni mayúsculas. */
export function normalizeSearch(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

/** Busca en título, descripción y palabras clave; todas las palabras deben aparecer. */
export function searchHelp(pages: HelpPage[], query: string): HelpPage[] {
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return pages;
  return pages.filter((p) => {
    const haystack = normalizeSearch([p.title, p.description, ...p.keywords].join(' '));
    return terms.every((t) => haystack.includes(t));
  });
}

/** Páginas de una sección, primero las del rol del usuario. */
export function pagesForSection(
  pages: HelpPage[],
  section: HelpSection,
  role: UserRole,
): HelpPage[] {
  return pages
    .filter((p) => p.section === section)
    .sort((a, b) => {
      const ra = a.roles.includes(role) ? 0 : 1;
      const rb = b.roles.includes(role) ? 0 : 1;
      return ra - rb || a.order - b.order;
    });
}

/** Página "Si eres …" del rol del usuario, si existe. */
export function rolePage(pages: HelpPage[], role: UserRole): HelpPage | undefined {
  return pages.find((p) => p.section === 'roles' && p.roles.includes(role));
}

function withOnlyTab(path: string, search: string): string {
  const tab = new URLSearchParams(search).get('tab');
  return tab ? `${path}?tab=${tab}` : path;
}

/**
 * Guía que corresponde a una pantalla del CRM (ícono ?, H-05). Busca primero
 * la ruta con su pestaña, luego la ruta base; entre varias, la del rol.
 */
export function helpSlugForRoute(pages: HelpPage[], route: string, role: UserRole): string | null {
  const [rawPath, rawSearch = ''] = route.split('?');
  const path = rawPath || '/';
  const base = path === '/' ? '/' : `/${path.split('/')[1]}`;
  const candidates = [withOnlyTab(path, rawSearch), withOnlyTab(base, rawSearch), base];
  for (const candidate of candidates) {
    const matches = pages.filter((p) => p.screens.includes(candidate));
    if (matches.length > 0) {
      return (matches.find((p) => p.roles.includes(role)) ?? matches[0]).slug;
    }
  }
  return null;
}

/** Guías que puede ver quien lee: las de plataforma, solo el superadministrador. */
export function visibleHelpPages(pages: HelpPage[], isPlatformAdmin: boolean): HelpPage[] {
  return isPlatformAdmin ? pages : pages.filter((p) => !p.platformOnly);
}

/** Mapa "todo lo que hace, en un vistazo": el primer mindmap de la guía de inicio. */
export function overviewDiagram(pages: HelpPage[]): string | null {
  const body = pages.find((p) => p.slug === 'inicio')?.body ?? '';
  for (const [, code] of body.matchAll(/```mermaid\n([\s\S]*?)```/g)) {
    if (/^\s*mindmap\b/.test(code)) return code;
  }
  return null;
}
