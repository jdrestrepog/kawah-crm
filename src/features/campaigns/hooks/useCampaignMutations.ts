import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import { whatsappKeys } from '@/features/messaging';
import type { CampaignStatus } from '../campaign-utils';
import {
  activateCampaign,
  archiveSegment,
  campaignKeys,
  createCampaign,
  createSegment,
  deleteDraftCampaign,
  recordCampaignOutcome,
  setCampaignStatus,
  type QueueOutcome,
} from '../api/campaigns-api';
import type {
  CampaignFormValues,
  SegmentEntity,
  SegmentFilters,
} from '../schemas/campaign-schemas';

/** Mutaciones de campañas; todas invalidan los datos de campañas de la empresa. */
export function useCampaignMutations() {
  const queryClient = useQueryClient();
  const { company } = useAuth();
  const companyId = company?.id ?? '';
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: campaignKeys.company(companyId) });

  return {
    createSegment: useMutation({
      mutationFn: (values: { name: string; entity: SegmentEntity; filters: SegmentFilters }) =>
        createSegment(companyId, values),
      onSuccess: invalidate,
    }),
    archiveSegment: useMutation({
      mutationFn: (id: string) => archiveSegment(id),
      onSuccess: invalidate,
    }),
    createCampaign: useMutation({
      mutationFn: (values: CampaignFormValues) => createCampaign(companyId, values),
      onSuccess: invalidate,
    }),
    activate: useMutation({
      mutationFn: (id: string) => activateCampaign(id),
      onSuccess: invalidate,
    }),
    setStatus: useMutation({
      mutationFn: ({ id, status }: { id: string; status: Exclude<CampaignStatus, 'draft'> }) =>
        setCampaignStatus(id, status),
      onSuccess: invalidate,
    }),
    deleteDraft: useMutation({
      mutationFn: (id: string) => deleteDraftCampaign(id),
      onSuccess: invalidate,
    }),
    recordOutcome: useMutation({
      mutationFn: ({
        recipientId,
        outcome,
        body,
      }: {
        recipientId: string;
        outcome: QueueOutcome;
        body?: string;
      }) => recordCampaignOutcome(recipientId, outcome, body),
      onSuccess: async () => {
        await invalidate();
        void queryClient.invalidateQueries({ queryKey: whatsappKeys.all });
        void queryClient.invalidateQueries({ queryKey: ['activities'] });
      },
    }),
  };
}
