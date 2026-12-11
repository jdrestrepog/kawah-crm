import mermaid from 'mermaid';
import { describe, expect, it } from 'vitest';
import { HELP_PAGES } from './help-pages';

const MERMAID = /```mermaid\n([\s\S]*?)```/g;

describe('gráficos del centro de ayuda', () => {
  it('todos los gráficos Mermaid son válidos', async () => {
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict' });
    const errors: string[] = [];
    let count = 0;
    for (const page of HELP_PAGES) {
      for (const [, code] of page.body.matchAll(MERMAID)) {
        count++;
        try {
          await mermaid.parse(code);
        } catch (error) {
          errors.push(
            `${page.slug}: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`,
          );
        }
      }
    }
    expect(count).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  }, 30_000);
});
