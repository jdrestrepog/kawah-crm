import { isValidElement, type ReactNode } from 'react';

/** Texto plano de un nodo de React (para leer etiquetas de enlaces y código). */
export function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

/** Primer título del gráfico (línea "title ...") para lectores de pantalla. */
export function diagramTitle(code: string): string | undefined {
  return /^\s*title\s+(.+)$/m.exec(code)?.[1];
}
