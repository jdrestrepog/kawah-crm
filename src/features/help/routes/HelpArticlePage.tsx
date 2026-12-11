import { ArrowLeft, ChevronRight } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/States';
import { HelpMarkdown } from '../components/HelpMarkdown';
import { useAuth } from '@/features/auth/AuthProvider';
import { HELP_SECTIONS, visibleHelpPages } from '../help-content';
import { findHelpPage, HELP_PAGES } from '../help-pages';

/** Una página de ayuda: título, contenido con gráficos y la siguiente de la sección. */
export function HelpArticlePage() {
  const { slug = '' } = useParams();
  const { isPlatformAdmin } = useAuth();
  const found = findHelpPage(slug);
  // Las guías de plataforma no existen para quien no es superadministrador
  const page = found && (!found.platformOnly || isPlatformAdmin) ? found : undefined;

  if (!page) {
    return (
      <div className="mx-auto max-w-3xl">
        <EmptyState
          message="No encontramos esta guía."
          action={
            <Link to="/ayuda" className="text-brand underline">
              Volver a ¿Cómo lo hago?
            </Link>
          }
        />
      </div>
    );
  }

  const section = HELP_SECTIONS.find((s) => s.key === page.section)?.label;
  const sameSection = visibleHelpPages(HELP_PAGES, isPlatformAdmin).filter(
    (p) => p.section === page.section,
  );
  const next = sameSection[sameSection.indexOf(page) + 1];

  return (
    <article className="mx-auto max-w-3xl">
      <Link
        to="/ayuda"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        ¿Cómo lo hago?
      </Link>
      {section && (
        <p className="text-[12px] font-semibold tracking-wide text-brand uppercase">{section}</p>
      )}
      <h1 className="mt-1 text-[28px] leading-tight font-bold text-foreground">{page.title}</h1>
      <p className="mt-1 text-muted-foreground">{page.description}</p>

      <Card className="mt-6 p-5 md:p-8">
        <HelpMarkdown body={page.body} />
      </Card>

      {next && (
        <Link
          to={`/ayuda/${next.slug}`}
          className="mt-4 flex items-center justify-end gap-1 text-sm font-medium text-brand hover:underline"
        >
          Siguiente: {next.title}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </article>
  );
}
