import { parseHelpFile, type HelpPage } from './help-content';

// Vite lee los Markdown al compilar: sin llamadas al servidor.
const files = import.meta.glob<string>('./content/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export const HELP_PAGES: HelpPage[] = Object.entries(files)
  .map(([path, raw]) => parseHelpFile(raw, path))
  .sort((a, b) => a.order - b.order);

export function findHelpPage(slug: string): HelpPage | undefined {
  return HELP_PAGES.find((p) => p.slug === slug);
}
