import { describe, expect, it } from 'vitest';
import { buildColumns, daysInStage, weightedPipeline, type BoardOpportunity, type BoardStage } from './board';

const stages: BoardStage[] = [
  { id: 's2', name: 'Propuesta', position: 2, kind: 'open', probability: 60 },
  { id: 's1', name: 'Calificado', position: 1, kind: 'open', probability: 10 },
  { id: 's3', name: 'Ganado', position: 3, kind: 'won', probability: 100 },
];

function opp(id: string, stage_id: string, amount: number): BoardOpportunity {
  return {
    id,
    name: id,
    amount,
    stage_id,
    status: stage_id === 's3' ? 'won' : 'open',
    owner_id: 'u',
    account_id: 'a',
    contact_id: null,
    expected_close_date: null,
    stage_changed_at: '2026-12-01T00:00:00Z',
    accounts: { name: 'Cuenta' },
  };
}

describe('buildColumns', () => {
  it('ordena por posición del pipeline y suma por columna', () => {
    const cols = buildColumns(stages, [opp('a', 's1', 100_000), opp('b', 's2', 1_000_000), opp('c', 's2', 500_000)]);
    expect(cols.map((c) => c.stage.name)).toEqual(['Calificado', 'Propuesta', 'Ganado']);
    expect(cols.map((c) => c.total)).toEqual([100_000, 1_500_000, 0]);
  });
});

describe('weightedPipeline', () => {
  it('pondera solo etapas abiertas por su probabilidad', () => {
    const cols = buildColumns(stages, [opp('a', 's1', 100_000), opp('b', 's2', 1_000_000), opp('c', 's3', 9_000_000)]);
    expect(weightedPipeline(cols)).toBe(10_000 + 600_000);
  });
});

describe('daysInStage', () => {
  it('cuenta días completos desde el último cambio de etapa', () => {
    expect(daysInStage('2026-12-01T00:00:00Z', new Date('2026-12-15T10:00:00Z'))).toBe(14);
  });
});
