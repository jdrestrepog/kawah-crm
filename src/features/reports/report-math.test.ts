import { describe, expect, it } from 'vitest';
import { pct, presetRanges, summarizeWonLost, targetState } from './report-math';

describe('pct y metas', () => {
  it('porcentaje redondeado; sin total → null', () => {
    expect(pct(9, 10)).toBe(90);
    expect(pct(2, 3)).toBe(67);
    expect(pct(0, 0)).toBeNull();
  });
  it('estado frente a la meta', () => {
    expect(targetState(20, 20)).toBe('met');
    expect(targetState(19, 20)).toBe('risk');
    expect(targetState(null, 90)).toBe('none');
  });
});

describe('presetRanges', () => {
  it('semana desde el lunes y mes anterior completo', () => {
    const r = Object.fromEntries(presetRanges('2026-12-10').map((p) => [p.key, p.range]));
    expect(r.semana).toEqual({ from: '2026-12-07', to: '2026-12-10' });
    expect(r['4semanas'].from).toBe('2026-11-16');
    expect(r['mes-anterior']).toEqual({ from: '2026-11-01', to: '2026-11-30' });
  });
});

describe('summarizeWonLost', () => {
  it('suma ganadas/perdidas, tasa de cierre y motivos ordenados', () => {
    const s = summarizeWonLost([
      { status: 'won', reason: null, opportunities: 3, amount: 3_000_000 },
      { status: 'lost', reason: 'Precio', opportunities: 2, amount: 800_000 },
      { status: 'lost', reason: 'No responde', opportunities: 5, amount: 1_000_000 },
    ]);
    expect(s).toMatchObject({ wonCount: 3, wonAmount: 3_000_000, lostCount: 7, winRate: 30 });
    expect(s.lostReasons.map((r) => r.reason)).toEqual(['No responde', 'Precio']);
  });
});
