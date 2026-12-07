import { useDroppable } from '@dnd-kit/core';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { formatCOP } from '@/lib/format';
import type { BoardColumn } from '../board';

const KIND_ACCENT = {
  open: 'before:bg-brand',
  won: 'before:bg-state-won',
  lost: 'before:bg-state-lost',
} as const;

export function StageColumn({ column, children }: { column: BoardColumn; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.stage.id });
  return (
    <section
      ref={setNodeRef}
      aria-label={`${column.stage.name}: ${column.items.length} oportunidades`}
      className={cn(
        'relative flex w-72 shrink-0 flex-col rounded-card border border-border bg-muted/50 pt-1 before:absolute before:inset-x-4 before:top-0 before:h-[3px] before:rounded-b',
        KIND_ACCENT[column.stage.kind],
        isOver && 'border-ring bg-accent',
      )}
    >
      <header className="px-3 pt-3 pb-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">{column.stage.name}</h2>
          <span className="text-xs text-muted-foreground tabular-nums">{column.items.length}</span>
        </div>
        <p className="text-xs text-muted-foreground tabular-nums">{formatCOP(column.total)}</p>
      </header>
      <div className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-3">{children}</div>
    </section>
  );
}
