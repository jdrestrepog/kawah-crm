import { describe, expect, it } from 'vitest';
import { addTag, MAX_TAGS, normalizeTag, tagsSchema } from './tag-utils';

describe('etiquetas', () => {
  it('normaliza a minúsculas y sin espacios sobrantes', () => {
    expect(normalizeTag('  Cliente VIP ')).toBe('cliente vip');
  });

  it('no repite ni agrega vacías', () => {
    expect(addTag(['vip'], ' VIP ')).toEqual(['vip']);
    expect(addTag(['vip'], '   ')).toEqual(['vip']);
    expect(addTag(['vip'], 'Feria')).toEqual(['vip', 'feria']);
  });

  it('respeta el máximo', () => {
    const full = Array.from({ length: MAX_TAGS }, (_, i) => `t${i}`);
    expect(addTag(full, 'otra')).toHaveLength(MAX_TAGS);
    expect(tagsSchema.safeParse([...full, 'otra']).success).toBe(false);
  });
});
