import { describe, expect, it } from 'vitest';
import { createStageSchema, createTeamSchema } from './settings-schemas';

describe('settings-schemas', () => {
  it('valida nombre de equipo', () => {
    expect(createTeamSchema.safeParse({ name: 'Ventas Bogotá' }).success).toBe(true);
    expect(createTeamSchema.safeParse({ name: 'A' }).success).toBe(false);
  });

  it('valida etapa de pipeline con probabilidad entre 0 y 100', () => {
    expect(
      createStageSchema.safeParse({ name: 'Propuesta enviada', kind: 'open', probability: 60 })
        .success,
    ).toBe(true);
    expect(
      createStageSchema.safeParse({ name: 'Inválida', kind: 'open', probability: 150 }).success,
    ).toBe(false);
  });
});
