import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import { moveOpportunity, opportunityKeys } from '../api/opportunities-api';
import type { BoardOpportunity, BoardStage } from '../board';
import type { LostValues } from '../schemas/opportunity-schemas';

interface MoveVariables {
  id: string;
  stage: BoardStage;
  lost?: LostValues;
}

/**
 * Mueve una tarjeta de etapa con actualización optimista: el tablero responde al soltar
 * y, si la base rechaza el cambio (RLS o motivo faltante), la tarjeta vuelve a su lugar.
 */
export function useMoveOpportunity() {
  const queryClient = useQueryClient();
  const { company } = useAuth();
  const companyKey = opportunityKeys.company(company?.id ?? '');

  return useMutation({
    mutationFn: ({ id, stage, lost }: MoveVariables) => moveOpportunity(id, stage.id, lost),
    onMutate: async ({ id, stage }) => {
      await queryClient.cancelQueries({ queryKey: companyKey });
      const snapshots = queryClient.getQueriesData<BoardOpportunity[]>({ queryKey: companyKey });
      queryClient.setQueriesData<BoardOpportunity[]>({ queryKey: companyKey }, (old) =>
        old?.map((o) =>
          o.id === id
            ? { ...o, stage_id: stage.id, status: stage.kind, stage_changed_at: new Date().toISOString() }
            : o,
        ),
      );
      return { snapshots };
    },
    onError: (_error, _vars, context) => {
      context?.snapshots.forEach(([key, data]) => queryClient.setQueryData(key, data));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: companyKey }),
  });
}
