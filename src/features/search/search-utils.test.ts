import { describe, expect, it } from 'vitest';
import { sanitizeSearchTerm } from './search-utils';

describe('sanitizeSearchTerm', () => {
  it('limpia espacios y caracteres especiales de PostgREST', () => {
    expect(sanitizeSearchTerm('  Café, Norte (Bogotá)%  ')).toBe('Café Norte Bogotá');
    expect(sanitizeSearchTerm('   ')).toBe('');
  });
});
