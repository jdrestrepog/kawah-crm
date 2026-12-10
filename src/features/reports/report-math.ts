import {
  addDays,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
  endOfMonth,
} from 'date-fns';

/** Metas de ventas de Kawah por vendedor [C] (spec, Métricas de éxito). */
export const TARGETS = {
  newLeadsPerWeek: 20,
  demosPerWeek: 5,
  firstContactPct: 90,
} as const;

export function pct(part: number, total: number): number | null {
  return total > 0 ? Math.round((part / total) * 100) : null;
}

export type TargetState = 'met' | 'risk' | 'none';

/** Cumple si llega a la meta; "en riesgo" si no llega. Sin datos → none. */
export function targetState(value: number | null, target: number): TargetState {
  if (value === null) return 'none';
  return value >= target ? 'met' : 'risk';
}

export interface DateRange {
  from: string;
  to: string;
}

const fmt = (d: Date) => format(d, 'yyyy-MM-dd');

/** Rangos rápidos; las semanas empiezan el lunes. `today` en 'yyyy-MM-dd' de Bogotá. */
export function presetRanges(today: string): { key: string; label: string; range: DateRange }[] {
  const t = parseISO(today);
  const monday = startOfWeek(t, { weekStartsOn: 1 });
  const lastMonth = subMonths(t, 1);
  return [
    { key: 'semana', label: 'Esta semana', range: { from: fmt(monday), to: today } },
    {
      key: '4semanas',
      label: 'Últimas 4 semanas',
      range: { from: fmt(addDays(monday, -21)), to: today },
    },
    { key: 'mes', label: 'Este mes', range: { from: fmt(startOfMonth(t)), to: today } },
    {
      key: 'mes-anterior',
      label: 'Mes anterior',
      range: { from: fmt(startOfMonth(lastMonth)), to: fmt(endOfMonth(lastMonth)) },
    },
  ];
}

export interface WonLostRow {
  status: string;
  reason: string | null;
  opportunities: number;
  amount: number;
}

export function summarizeWonLost(rows: WonLostRow[]) {
  const won = rows.filter((r) => r.status === 'won');
  const lost = rows.filter((r) => r.status === 'lost');
  const sum = (list: WonLostRow[], key: 'opportunities' | 'amount') =>
    list.reduce((s, r) => s + Number(r[key]), 0);
  const wonCount = sum(won, 'opportunities');
  const lostCount = sum(lost, 'opportunities');
  return {
    wonCount,
    wonAmount: sum(won, 'amount'),
    lostCount,
    lostAmount: sum(lost, 'amount'),
    winRate: pct(wonCount, wonCount + lostCount),
    lostReasons: lost
      .map((r) => ({ reason: r.reason ?? 'Sin motivo', count: Number(r.opportunities) }))
      .sort((a, b) => b.count - a.count),
  };
}
