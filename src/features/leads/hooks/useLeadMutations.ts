import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import type { LeadStatus } from '@/lib/db';
import {
  changeLeadStatus,
  convertLead,
  createLead,
  discardLead,
  leadKeys,
  updateLead,
} from '../api/leads-api';
import type { ConvertLeadValues, DiscardLeadValues, LeadFormValues } from '../schemas/lead-schemas';

/** Mutaciones de leads; todas invalidan las listas de la empresa activa. */
export function useLeadMutations() {
  const queryClient = useQueryClient();
  const { company } = useAuth();
  const companyId = company?.id ?? '';
  const invalidate = () => queryClient.invalidateQueries({ queryKey: leadKeys.lists(companyId) });

  return {
    create: useMutation({
      mutationFn: (values: LeadFormValues) => createLead(companyId, values),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ id, values }: { id: string; values: LeadFormValues }) => updateLead(id, values),
      onSuccess: invalidate,
    }),
    changeStatus: useMutation({
      mutationFn: ({ id, status }: { id: string; status: LeadStatus }) => changeLeadStatus(id, status),
      onSuccess: invalidate,
    }),
    discard: useMutation({
      mutationFn: ({ id, values }: { id: string; values: DiscardLeadValues }) => discardLead(id, values),
      onSuccess: invalidate,
    }),
    convert: useMutation({
      mutationFn: ({ id, values }: { id: string; values: ConvertLeadValues }) => convertLead(id, values),
      onSuccess: async () => {
        await invalidate();
        await queryClient.invalidateQueries({ queryKey: ['opportunities', companyId] });
      },
    }),
  };
}
