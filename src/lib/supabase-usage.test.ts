import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.*'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('uso del cliente de Supabase', () => {
  it('no se separan supabase.rpc ni supabase.from de su objeto', () => {
    // `const f = supabase.rpc as unknown as …; f(...)` pierde `this` y falla en
    // ejecución con "Cannot read properties of undefined (reading 'rest')".
    // Las pruebas con mocks no lo detectan: por eso se revisa el código.
    const offenders = Object.entries(sources)
      .filter(([, code]) => /supabase\.(rpc|from)\s+as\s+unknown/.test(code))
      .map(([path]) => path);
    expect(Object.keys(sources).length).toBeGreaterThan(50);
    expect(offenders).toEqual([]);
  });
});
