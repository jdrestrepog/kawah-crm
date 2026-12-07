import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

describe('parseEnv', () => {
  it('acepta variables válidas', () => {
    const parsed = parseEnv({
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_ANON_KEY: 'anon-key-de-prueba',
    });
    expect(parsed.VITE_SUPABASE_URL).toBe('http://127.0.0.1:54321');
    expect(parsed.VITE_SUPABASE_ANON_KEY).toBe('anon-key-de-prueba');
  });

  it('lanza error claro cuando falta una variable', () => {
    expect(() =>
      parseEnv({
        VITE_SUPABASE_URL: 'no-es-url',
        VITE_SUPABASE_ANON_KEY: '',
      }),
    ).toThrow(/Variables de entorno inválidas/);
  });
});
