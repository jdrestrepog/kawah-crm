import { ArrowRight, Lock } from 'lucide-react';
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import Markdown, { type Components } from 'react-markdown';
import { Link } from 'react-router-dom';
import remarkGfm from 'remark-gfm';
import { useAuth } from '@/features/auth/AuthProvider';
import { cn } from '@/lib/cn';
import { classifyHelpLink } from '../route-access';
import { MermaidDiagram } from './MermaidDiagram';

const ACTION =
  'my-1 mr-2 inline-flex items-center gap-1.5 rounded-control bg-brand/10 px-3 py-1.5 text-sm font-semibold text-brand no-underline hover:bg-brand/15 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

/** Primer título del gráfico (línea "title ...") para lectores de pantalla. */
function diagramTitle(code: string): string | undefined {
  return /^\s*title\s+(.+)$/m.exec(code)?.[1];
}

function HelpLink({ href = '', children }: { href?: string; children?: ReactNode }) {
  const { profile } = useAuth();
  const target = classifyHelpLink(href, profile?.role ?? 'sales');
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
        <span className="text-xs">· Esto lo hace el administrador</span>
      </span>
    );
  }
  return <span>{children}</span>;
}

const components: Components = {
  h2: ({ children }) => (
    <h2 className="mt-8 mb-3 text-[20px] font-semibold text-foreground">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-6 mb-2 text-base font-semibold text-foreground">{children}</h3>
  ),
  p: ({ children }) => <p className="my-3 leading-relaxed text-foreground">{children}</p>,
  ul: ({ children, className }) => (
    <ul
      className={cn(
        'my-3 space-y-1.5',
        className?.includes('contains-task-list') ? 'list-none pl-0' : 'list-disc pl-6',
      )}
    >
      {children}
    </ul>
  ),
  ol: ({ children }) => <ol className="my-3 list-decimal space-y-1.5 pl-6">{children}</ol>,
  li: ({ children }) => <li className="text-foreground">{children}</li>,
  input: ({ checked }) => (
    <input
      type="checkbox"
      checked={Boolean(checked)}
      readOnly
      disabled
      className="mr-2 h-4 w-4 accent-brand"
    />
  ),
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  a: ({ href, children }) => <HelpLink href={href}>{children}</HelpLink>,
  blockquote: ({ children }) => (
    <aside className="my-4 rounded-control border-l-4 border-brand bg-brand/5 px-4 py-1 text-sm [&_p]:my-2">
      {children}
    </aside>
  ),
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto rounded-card border border-border">
      <table className="w-full text-sm">{children}</table>
    </div>
  ),
  th: ({ children, style }) => (
    <th style={style} className="border-b border-border bg-muted px-3 py-2 text-left font-semibold">
      {children}
    </th>
  ),
  td: ({ children, style }) => (
    <td style={style} className="border-b border-border px-3 py-2 align-top">
      {children}
    </td>
  ),
  // Los bloques ```mermaid se dibujan; el resto se muestra como código.
  pre: ({ children }) => {
    const child = Children.only(children) as ReactElement<{
      className?: string;
      children?: ReactNode;
    }>;
    if (isValidElement(child) && child.props.className?.includes('language-mermaid')) {
      const code = textOf(child.props.children);
      return <MermaidDiagram code={code} title={diagramTitle(code)} />;
    }
    return (
      <pre className="my-4 overflow-x-auto rounded-control bg-muted p-3 text-xs">{children}</pre>
    );
  },
};

/** Contenido Markdown de la ayuda: sin HTML libre, con tablas, casillas y gráficos. */
export function HelpMarkdown({ body }: { body: string }) {
  return (
    <div className="text-[15px]">
      <Markdown remarkPlugins={[remarkGfm]} components={components}>
        {body}
      </Markdown>
    </div>
  );
}
