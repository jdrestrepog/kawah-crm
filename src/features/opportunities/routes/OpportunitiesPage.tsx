import { ScheduleFollowupDialog } from '@/features/tasks';
import { canEditOpportunities } from '@/lib/permissions';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { ErrorState, LoadingState, PageHeader } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';
import { membersQuery } from '@/features/users';
import { formatCOP } from '@/lib/format';
import {
  BOARD_LIMIT,
  CLOSED_WINDOW_DAYS,
  boardQuery,
  defaultPipelineQuery,
} from '../api/opportunities-api';
import { buildColumns, weightedPipeline, type BoardOpportunity } from '../board';
import { LostDialog } from '../components/LostDialog';
import { OpportunityCard } from '../components/OpportunityCard';
import { OpportunityFormDialog } from '../components/OpportunityFormDialog';
import { StageColumn } from '../components/StageColumn';
import { useMoveOpportunity } from '../hooks/useMoveOpportunity';
import { boardFiltersSchema } from '../schemas/opportunity-schemas';

export function OpportunitiesPage() {
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => boardFiltersSchema.parse(Object.fromEntries(params)), [params]);

  const pipeline = useQuery({ ...defaultPipelineQuery(companyId), enabled: Boolean(companyId) });
  const board = useQuery({
    ...boardQuery(companyId, pipeline.data?.id ?? '', filters),
    enabled: Boolean(pipeline.data),
  });
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });
  const move = useMoveOpportunity();

  const [creating, setCreating] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pendingLost, setPendingLost] = useState<{
    opportunity: BoardOpportunity;
    stageId: string;
  } | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [wonOpportunity, setWonOpportunity] = useState<BoardOpportunity | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const stages = pipeline.data?.stages ?? [];
  const columns = useMemo(() => buildColumns(stages, board.data ?? []), [stages, board.data]);
  const memberName = (id: string) => members.data?.find((m) => m.id === id)?.full_name ?? '—';
  const canFilterByOwner = profile?.role === 'admin' || profile?.role === 'manager';
  const canEdit = profile ? canEditOpportunities(profile.role) : false;
  const active = board.data?.find((o) => o.id === activeId) ?? null;

  function requestMove(opportunity: BoardOpportunity, stageId: string) {
    if (!canEdit || opportunity.stage_id === stageId) return;
    const stage = stages.find((s) => s.id === stageId);
    if (!stage) return;
    if (stage.kind === 'lost') {
      setPendingLost({ opportunity, stageId });
      return;
    }
    setMoveError(null);
    move.mutate(
      { id: opportunity.id, stage },
      {
        onError: (e) =>
          setMoveError(e instanceof Error ? e.message : 'No se pudo mover la oportunidad.'),
        // Al ganar, se ofrece programar la recompra (entrega 1F manual)
        onSuccess: () => {
          if (stage.kind === 'won') setWonOpportunity(opportunity);
        },
      },
    );
  }

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const opportunity = board.data?.find((o) => o.id === event.active.id);
    if (opportunity && event.over) requestMove(opportunity, String(event.over.id));
  }

  const openTotal = columns.filter((c) => c.stage.kind === 'open').reduce((s, c) => s + c.total, 0);

  return (
    <div>
      <PageHeader
        title="Oportunidades"
        description={
          board.data
            ? `Abierto ${formatCOP(openTotal)} · Ponderado ${formatCOP(weightedPipeline(columns))}`
            : undefined
        }
        actions={
          canEdit && (
            <Button onClick={() => setCreating(true)} disabled={!pipeline.data}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nueva oportunidad
            </Button>
          )
        }
      />

      {canFilterByOwner && (
        <div className="mb-4">
          <Select
            aria-label="Responsable"
            className="md:w-64"
            value={filters.responsable ?? ''}
            onChange={(e) =>
              setParams(e.target.value ? { responsable: e.target.value } : {}, { replace: true })
            }
          >
            <option value="">Todos los responsables</option>
            {(members.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name}
              </option>
            ))}
          </Select>
        </div>
      )}

      {moveError && (
        <p
          role="alert"
          className="mb-4 rounded-control bg-state-lost/10 px-3 py-2 text-sm text-state-lost"
        >
          {moveError}
        </p>
      )}

      {pipeline.isPending || (pipeline.data && board.isPending) ? (
        <LoadingState />
      ) : pipeline.isError ? (
        <ErrorState error={pipeline.error} onRetry={() => pipeline.refetch()} />
      ) : board.isError ? (
        <ErrorState error={board.error} onRetry={() => board.refetch()} />
      ) : (
        <>
          <DndContext
            sensors={sensors}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onDragCancel={() => setActiveId(null)}
          >
            <div className="-mx-6 flex gap-3 overflow-x-auto px-6 pb-4 md:-mx-8 md:px-8">
              {columns.map((column) => (
                <StageColumn key={column.stage.id} column={column}>
                  {column.items.length === 0 ? (
                    <p className="px-2 py-6 text-center text-xs text-muted-foreground">
                      Arrastra aquí
                    </p>
                  ) : (
                    column.items.map((o) => (
                      <OpportunityCard
                        key={o.id}
                        opportunity={o}
                        stages={stages}
                        ownerName={memberName(o.owner_id)}
                        onMove={requestMove}
                        readOnly={!canEdit}
                      />
                    ))
                  )}
                </StageColumn>
              ))}
            </div>
            <DragOverlay>
              {active && (
                <OpportunityCard
                  opportunity={active}
                  stages={stages}
                  ownerName={memberName(active.owner_id)}
                  onMove={() => {}}
                  overlay
                />
              )}
            </DragOverlay>
          </DndContext>
          <p className="mt-2 text-xs text-muted-foreground">
            Ganadas y perdidas: últimos {CLOSED_WINDOW_DAYS} días.
            {(board.data?.length ?? 0) >= BOARD_LIMIT &&
              ` Se muestran las primeras ${BOARD_LIMIT}.`}
          </p>
        </>
      )}

      {pipeline.data && (
        <OpportunityFormDialog
          open={creating}
          onClose={() => setCreating(false)}
          pipelineId={pipeline.data.id}
          stages={stages}
        />
      )}

      <LostDialog
        opportunityName={pendingLost?.opportunity.name ?? null}
        onCancel={() => setPendingLost(null)}
        onConfirm={async (lost) => {
          if (!pendingLost) return;
          const stage = stages.find((s) => s.id === pendingLost.stageId);
          if (!stage) return;
          await move.mutateAsync({ id: pendingLost.opportunity.id, stage, lost });
          setPendingLost(null);
        }}
      />

      <ScheduleFollowupDialog
        open={Boolean(wonOpportunity)}
        onClose={() => setWonOpportunity(null)}
        title="¡Ganada! ¿Programar recompra?"
        description="Si el cliente volverá a necesitarlo, déjalo programado ahora. Ese día aparece en Hoy con el WhatsApp listo."
        cancelLabel="Ahora no"
        target={{
          accountId: wonOpportunity?.account_id,
          contactId: wonOpportunity?.contact_id,
          opportunityId: wonOpportunity?.id,
          offer: wonOpportunity?.name,
          ownerId: wonOpportunity?.owner_id,
        }}
      />
    </div>
  );
}
