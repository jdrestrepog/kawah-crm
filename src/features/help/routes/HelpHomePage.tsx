import { ChevronRight, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Field';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  HELP_SECTIONS,
  pagesForSection,
  rolePage,
  searchHelp,
  overviewDiagram,
  visibleHelpPages,
  type HelpPage,
} from '../help-content';
import { MermaidDiagram } from '../components/MermaidDiagram';
import { HELP_PAGES } from '../help-pages';

function PageLink({ page, highlight = false }: { page: HelpPage; highlight?: boolean }) {
  return (
    <Link
      to={`/ayuda/${page.slug}`}
      className="block rounded-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <Card
        className={
          highlight
            ? 'flex items-center justify-between gap-3 border border-brand/40 bg-brand/5 p-5 hover:bg-brand/10'
            : 'flex h-full items-center justify-between gap-3 p-4 hover:bg-accent'
        }
      >
        <div>
          <p className="font-semibold text-foreground">{page.title}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{page.description}</p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Card>
    </Link>
  );
}

/** Inicio de "¿Cómo lo hago?": buscador, tu rol primero y secciones (H-04). */
export function HelpHomePage() {
  const { profile, isPlatformAdmin } = useAuth();
  const visible = visibleHelpPages(HELP_PAGES, isPlatformAdmin);
  const role = profile?.role ?? 'sales';
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const mine = rolePage(visible, role);
  const results = query ? searchHelp(visible, query) : [];
  const overview = overviewDiagram(HELP_PAGES);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="¿Cómo lo hago?"
        description="Guías cortas, con gráficos, para sacarle provecho a Kawah CRM."
      />

      <div className="relative mb-6">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          aria-label="Buscar en la ayuda"
          placeholder="Busca: campaña, recompra, cumpleaños…"
          className="pl-9"
          value={query}
          onChange={(e) =>
            setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })
          }
        />
      </div>

      {query ? (
        results.length === 0 ? (
          <EmptyState message={`No encontramos "${query}". Prueba con otra palabra.`} />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {results.map((p) => (
              <PageLink key={p.slug} page={p} />
            ))}
          </div>
        )
      ) : (
        <div className="space-y-8">
          {overview && (
            <section aria-labelledby="ayuda-vistazo">
              <h2
                id="ayuda-vistazo"
                className="mb-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase"
              >
                Todo lo que hace, en un vistazo
              </h2>
              <MermaidDiagram code={overview} title="Mapa de todo lo que hace Kawah CRM" />
            </section>
          )}
          {mine && (
            <section aria-labelledby="ayuda-tu-rol">
              <h2
                id="ayuda-tu-rol"
                className="mb-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase"
              >
                Para ti
              </h2>
              <PageLink page={mine} highlight />
            </section>
          )}
          {HELP_SECTIONS.map(({ key, label }) => {
            const pages = pagesForSection(visible, key, role).filter(
              (p) => p.slug !== mine?.slug && (key !== 'arranque' || p.roles.includes(role)),
            );
            if (pages.length === 0) return null;
            return (
              <section key={key} aria-labelledby={`ayuda-${key}`}>
                <h2
                  id={`ayuda-${key}`}
                  className="mb-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase"
                >
                  {label}
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {pages.map((p) => (
                    <PageLink key={p.slug} page={p} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
