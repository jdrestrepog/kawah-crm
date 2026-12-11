import type { StageKind } from '@/lib/db';

export interface BoardStage {
  id: string;
  name: string;
  position: number;
  kind: StageKind;
  probability: number;
}

export interface BoardOpportunity {
  id: string;
  name: string;
  amount: number;
  stage_id: string;
  status: 'open' | 'won' | 'lost';
  owner_id: string;
  account_id: string;
  contact_id: string | null;
  expected_close_date: string | null;
  stage_changed_at: string;
  accounts: { name: string } | null;
}

export interface BoardColumn {
  stage: BoardStage;
  items: BoardOpportunity[];
  total: number;
}

/** Agrupa por etapa en el orden del pipeline y suma el valor de cada columna. */
export function buildColumns(stages: BoardStage[], opportunities: BoardOpportunity[]): BoardColumn[] {
  return [...stages]
    .sort((a, b) => a.position - b.position)
    .map((stage) => {
      const items = opportunities.filter((o) => o.stage_id === stage.id);
      return { stage, items, total: items.reduce((sum, o) => sum + o.amount, 0) };
    });
}

/** Valor ponderado del embudo abierto (valor × probabilidad de la etapa). */
export function weightedPipeline(columns: BoardColumn[]): number {
  return Math.round(
    columns
      .filter((c) => c.stage.kind === 'open')
      .reduce((sum, c) => sum + (c.total * c.stage.probability) / 100, 0),
  );
}

/** Días sin moverse de etapa: alerta de oportunidad estancada. */
export const STALE_DAYS = 14;

export function daysInStage(stageChangedAt: string, now = new Date()): number {
  return Math.floor((now.getTime() - new Date(stageChangedAt).getTime()) / 86_400_000);
}
