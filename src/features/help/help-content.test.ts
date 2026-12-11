import { describe, expect, it } from 'vitest';
import {
  normalizeSearch,
  pagesForSection,
  parseHelpFile,
  rolePage,
  searchHelp,
  type HelpPage,
} from './help-content';
import { findHelpPage, HELP_PAGES } from './help-pages';
import { classifyHelpLink, isKnownRoute } from './route-access';

const LINK = /\]\(([^)\s]+)\)/g;
const MERMAID = /```mermaid\n([\s\S]*?)```/g;

describe('contenido del centro de ayuda', () => {
  it('todas las páginas tienen encabezado válido y slug único', () => {
    expect(HELP_PAGES.length).toBeGreaterThanOrEqual(6);
    const slugs = HELP_PAGES.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('cada enlace apunta a una página de ayuda existente o a una pantalla conocida', () => {
    const broken: string[] = [];
    for (const page of HELP_PAGES) {
      for (const [, href] of page.body.matchAll(LINK)) {
        if (href.startsWith('http')) continue;
        if (href.startsWith('/ayuda/')) {
          if (!findHelpPage(href.slice('/ayuda/'.length).split(/[?#]/)[0]))
            broken.push(`${page.slug} → ${href}`);
        } else if (!isKnownRoute(href)) {
          broken.push(`${page.slug} → ${href}`);
        }
      }
    }
    expect(broken).toEqual([]);
  });

  it('las pantallas con ícono ? son rutas conocidas', () => {
    const unknown = HELP_PAGES.flatMap((p) => p.screens).filter((s) => !isKnownRoute(s));
    expect(unknown).toEqual([]);
  });

  it('los roles con página propia la encuentran', () => {
    for (const role of ['admin', 'manager', 'sales', 'assistant'] as const) {
      expect(rolePage(HELP_PAGES, role)?.roles).toContain(role);
    }
  });

  it('las páginas tienen gráficos Mermaid', () => {
    const withDiagrams = HELP_PAGES.filter((p) => [...p.body.matchAll(MERMAID)].length > 0);
    expect(withDiagrams.length).toBe(HELP_PAGES.length);
  });
});

describe('lectura y búsqueda', () => {
  const page = (over: Partial<HelpPage>): HelpPage => ({
    slug: 'x',
    title: 'X',
    description: 'd',
    section: 'recetas',
    roles: ['admin'],
    order: 0,
    keywords: [],
    screens: [],
    platformOnly: false,
    body: '',
    ...over,
  });

  it('separa encabezado y cuerpo', () => {
    const parsed = parseHelpFile(
      '---\nslug: recompra\ntitle: "Recompra: vende otra vez"\ndescription: d\nsection: recetas\nroles: [sales]\norder: 4\n---\n\nHola',
    );
    expect(parsed).toMatchObject({
      slug: 'recompra',
      title: 'Recompra: vende otra vez',
      body: 'Hola',
    });
    expect(() => parseHelpFile('sin encabezado')).toThrow();
  });

  it('busca sin tildes y con varias palabras', () => {
    const pages = [
      page({ slug: 'a', title: 'Campañas de WhatsApp' }),
      page({ slug: 'b', title: 'Recompra', keywords: ['tóner'] }),
    ];
    expect(normalizeSearch('  CAMPAÑAS ')).toBe('campanas');
    expect(searchHelp(pages, 'campanas whatsapp').map((p) => p.slug)).toEqual(['a']);
    expect(searchHelp(pages, 'toner').map((p) => p.slug)).toEqual(['b']);
    expect(searchHelp(pages, '')).toHaveLength(2);
  });

  it('ordena primero lo del rol del usuario', () => {
    const pages = [
      page({ slug: 'admin', roles: ['admin'], order: 1 }),
      page({ slug: 'sales', roles: ['sales'], order: 2 }),
    ];
    expect(pagesForSection(pages, 'recetas', 'sales').map((p) => p.slug)).toEqual([
      'sales',
      'admin',
    ]);
  });
});

describe('enlaces según permisos', () => {
  it('clasifica ayuda, pantallas y externos', () => {
    expect(classifyHelpLink('/ayuda/empieza', 'sales')).toEqual({
      kind: 'help',
      to: '/ayuda/empieza',
    });
    expect(classifyHelpLink('https://kawah.co', 'sales').kind).toBe('external');
    expect(classifyHelpLink('/no-existe', 'admin').kind).toBe('unknown');
  });

  it('solo el administrador entra a Configuración', () => {
    expect(classifyHelpLink('/configuracion?tab=marca', 'admin')).toMatchObject({ allowed: true });
    expect(classifyHelpLink('/configuracion?tab=marca', 'manager')).toMatchObject({
      allowed: false,
    });
  });

  it('el asistente no ve reportes y soporte no entra a leads', () => {
    expect(classifyHelpLink('/reportes', 'assistant')).toMatchObject({ allowed: false });
    expect(classifyHelpLink('/leads', 'support')).toMatchObject({ allowed: false });
    expect(classifyHelpLink('/?tab=equipo', 'assistant')).toMatchObject({ allowed: true });
  });
});

describe('ayuda en contexto (ícono ?)', () => {
  it('cada enlace de ayuda usado en otras pantallas existe', async () => {
    const { HELP_LINKS } = await import('@/lib/help-links');
    for (const href of Object.values(HELP_LINKS)) {
      expect(findHelpPage(href.replace('/ayuda/', ''))).toBeDefined();
    }
  });

  it('elige la guía según pantalla, pestaña y rol', async () => {
    const { helpSlugForRoute } = await import('./help-content');
    expect(helpSlugForRoute(HELP_PAGES, '/?tab=equipo', 'assistant')).toBe('rol-asistente');
    expect(helpSlugForRoute(HELP_PAGES, '/', 'sales')).toBe('pantalla-hoy');
    expect(helpSlugForRoute(HELP_PAGES, '/configuracion?tab=marca&x=1', 'admin')).toBe(
      'pantalla-configuracion',
    );
    expect(helpSlugForRoute(HELP_PAGES, '/campanas/123/cola', 'sales')).toBe('pantalla-campanas');
    expect(helpSlugForRoute(HELP_PAGES, '/cuentas/abc', 'support')).toBe('pantalla-cuentas');
    expect(helpSlugForRoute(HELP_PAGES, '/ruta-sin-guia', 'sales')).toBeNull();
  });

  it('arma el enlace del ícono con la ruta actual', async () => {
    const { contextHelpHref } = await import('@/lib/help-links');
    expect(contextHelpHref('/configuracion', '?tab=marca')).toBe(
      '/ayuda/para?ruta=%2Fconfiguracion%3Ftab%3Dmarca',
    );
  });
});

describe('A4: pantallas y checklist', () => {
  it('cada pantalla principal del CRM tiene su guía', async () => {
    const { helpSlugForRoute } = await import('./help-content');
    const routes = [
      '/',
      '/leads',
      '/oportunidades',
      '/cuentas',
      '/casos',
      '/campanas',
      '/reportes',
      '/datos',
      '/configuracion',
    ];
    const missing = routes.filter((r) => !helpSlugForRoute(HELP_PAGES, r, 'admin'));
    expect(missing).toEqual([]);
  });

  it('todos los roles tienen su página "Si eres…"', () => {
    for (const role of ['admin', 'manager', 'sales', 'assistant', 'support'] as const) {
      expect(rolePage(HELP_PAGES, role)).toBeDefined();
    }
  });

  it('los pasos de la checklist llevan a pantallas conocidas', async () => {
    const { START_STEPS } = await import('./start-steps');
    expect(START_STEPS).toHaveLength(6);
    expect(START_STEPS.filter((s) => !isKnownRoute(s.href))).toEqual([]);
    expect(findHelpPage('empieza')?.body).toContain('```kawah-checklist');
  });

  it('una plantilla cuenta como revisada solo si se editó después de crearse', async () => {
    const { anyTemplateEdited } = await import('./api/start-progress-api');
    const created = '2026-12-12T10:00:00Z';
    expect(anyTemplateEdited([{ created_at: created, updated_at: created }])).toBe(false);
    expect(anyTemplateEdited([{ created_at: created, updated_at: '2026-12-12T10:00:30Z' }])).toBe(
      false,
    );
    expect(anyTemplateEdited([{ created_at: created, updated_at: '2026-12-13T09:00:00Z' }])).toBe(
      true,
    );
  });
});

describe('videos de la ayuda (H-08)', () => {
  const VIDEO = /```kawah-video\n([\s\S]*?)```/g;

  it('cada video de las guías está en el catálogo y cada clip se usa', async () => {
    const { VIDEO_CLIPS, isVideoClipName } = await import('./video-clips');
    const used = HELP_PAGES.flatMap((p) => [...p.body.matchAll(VIDEO)].map(([, n]) => n.trim()));
    expect(used.filter((n) => !isVideoClipName(n))).toEqual([]);
    expect(Object.keys(VIDEO_CLIPS).filter((n) => !used.includes(n))).toEqual([]);
  });

  it('arma la URL pública del bucket', async () => {
    const { videoClipUrl } = await import('./video-clips');
    expect(videoClipUrl('https://abc.supabase.co/', 'hoy-whatsapp', 'webm')).toBe(
      'https://abc.supabase.co/storage/v1/object/public/ayuda-videos/hoy-whatsapp.webm',
    );
  });
});

describe('guías solo para el superadministrador', () => {
  it('la guía de plataforma no aparece para nadie más', async () => {
    const { visibleHelpPages, searchHelp, helpSlugForRoute } = await import('./help-content');
    const forClient = visibleHelpPages(HELP_PAGES, false);
    expect(forClient.some((p) => p.platformOnly)).toBe(false);
    expect(searchHelp(forClient, 'tenant')).toEqual([]);
    expect(helpSlugForRoute(forClient, '/plataforma', 'admin')).toBeNull();

    const forKawah = visibleHelpPages(HELP_PAGES, true);
    expect(helpSlugForRoute(forKawah, '/plataforma', 'admin')).toBe('plataforma-superadmin');
    expect(searchHelp(forKawah, 'crear empresa').map((p) => p.slug)).toContain(
      'plataforma-superadmin',
    );
  });

  it('"Ir a Plataforma" solo se habilita para el superadministrador', () => {
    expect(classifyHelpLink('/plataforma', 'admin', false)).toMatchObject({ allowed: false });
    expect(classifyHelpLink('/plataforma', 'admin', true)).toMatchObject({ allowed: true });
  });
});

describe('mapa del inicio de la ayuda', () => {
  it('la guía de inicio tiene el mapa "todo lo que hace"', async () => {
    const { overviewDiagram } = await import('./help-content');
    const code = overviewDiagram(HELP_PAGES);
    expect(code).toMatch(/^\s*mindmap/);
    expect(code).toContain('Campañas uno a uno');
  });
});
