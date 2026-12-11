import { useDraggable } from '@dnd-kit/core';
import { Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/cn';
import { formatBogotaDate, formatCOP } from '@/lib/format';
import { STALE_DAYS, daysInStage, type BoardOpportunity, type BoardStage } from '../board';

interface OpportunityCardProps {
  opportunity: BoardOpportunity;
  stages: BoardStage[];
  ownerName: string;
  onMove: (opportunity: BoardOpportunity, stageId: string) => void;
  overlay?: boolean;
  /** Sin permiso para mover (rol asistente): ni arrastre ni selector de etapa. */
  readOnly?: boolean;
}

export function OpportunityCard({
  opportunity,
  stages,
  ownerName,
  onMove,
  overlay,
  readOnly,
}: OpportunityCardProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: opportunity.id,
    disabled: overlay || readOnly,
  });
  const days = daysInStage(opportunity.stage_changed_at);
  const stale = opportunity.status === 'open' && days >= STALE_DAYS;

  return (
    <article
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-roledescription={readOnly ? undefined : 'Tarjeta arrastrable'}
      className={cn(
        'rounded-control border border-border bg-card p-3 text-left',
        !readOnly && 'cursor-grab touch-none active:cursor-grabbing',
        isDragging && 'opacity-40',
        overlay && 'shadow-floating',
      )}
    >
      <p className="font-semibold text-foreground">{opportunity.name}</p>
      <Link
        to={`/cuentas/${opportunity.account_id}`}
        onPointerDown={(e) => e.stopPropagation()}
        className="block truncate text-sm text-muted-foreground hover:text-brand"
      >
        {opportunity.accounts?.name ?? '—'}
      </Link>
      <p className="mt-2 text-right font-semibold text-foreground tabular-nums">
        {formatCOP(opportunity.amount)}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="truncate">{ownerName}</span>
        {stale ? (
          <Badge tone="risk">
            <Clock className="mr-1 h-3 w-3" aria-hidden="true" />
            {days} días sin avanzar
          </Badge>
        ) : opportunity.expected_close_date ? (
          <span>Cierre {formatBogotaDate(`${opportunity.expected_close_date}T12:00:00Z`)}</span>
        ) : null}
      </div>
      {!overlay && !readOnly && (
        // Alternativa a arrastrar: celular, teclado y lectores de pantalla
        <select
          aria-label={`Mover ${opportunity.name} a otra etapa`}
          className="mt-3 h-8 w-full rounded-control bg-muted px-2 text-xs text-foreground"
          value={opportunity.stage_id}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onChange={(e) => onMove(opportunity, e.target.value)}
        >
          {stages.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      )}
    </article>
  );
}
