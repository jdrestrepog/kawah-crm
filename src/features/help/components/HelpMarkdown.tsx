import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/cn';
import { diagramTitle, textOf } from '../markdown-utils';
import { isVideoClipName } from '../video-clips';
import { HelpLink } from './HelpLink';
import { HelpVideo } from './HelpVideo';
import { MermaidDiagram } from './MermaidDiagram';
import { StartChecklist } from './StartChecklist';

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
    // ```kawah-video: clip corto en bucle (H-08)
    if (isValidElement(child) && child.props.className?.includes('language-kawah-video')) {
      const name = textOf(child.props.children).trim();
      return isVideoClipName(name) ? <HelpVideo name={name} /> : null;
    }
    // ```kawah-checklist: avance real de "Empieza en 30 minutos" (H-07)
    if (isValidElement(child) && child.props.className?.includes('language-kawah-checklist')) {
      return <StartChecklist />;
    }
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
