import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import type { Tables } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import type { CampaignReportRow, CampaignStatus } from '../campaign-utils';
import {
  segmentFiltersSchema,
  type CampaignFormValues,
  type SegmentEntity,
  type SegmentFilters,
} from '../schemas/campaign-schemas';

export const campaignKeys = {
  all: ['campaigns'] as const,
  company: (companyId: string) => [...campaignKeys.all, companyId] as const,
  segments: (companyId: string) => [...campaignKeys.company(companyId), 'segments'] as const,
  preview: (companyId: string, entity: SegmentEntity, filters: SegmentFilters) =>
    [...campaignKeys.company(companyId), 'preview', entity, filters] as const,
  list: (companyId: string) => [...campaignKeys.company(companyId), 'list'] as const,
  detail: (companyId: string, id: string) =>
    [...campaignKeys.company(companyId), 'detail', id] as const,
  report: (companyId: string, id: string) =>
    [...campaignKeys.company(companyId), 'report', id] as const,
  queue: (companyId: string, campaignId: string) =>
    [...campaignKeys.company(companyId), 'queue', campaignId] as const,
  context: (companyId: string, recipientId: string) =>
    [...campaignKeys.company(companyId), 'context', recipientId] as const,
  myPending: (companyId: string, userId: string) =>
    [...campaignKeys.company(companyId), 'my_pending', userId] as const,
};

// --------------------------------------------------------------------------
// Segmentos
// --------------------------------------------------------------------------

export interface Segment {
  id: string;
  name: string;
  entity: SegmentEntity;
  filters: SegmentFilters;
  created_at: string;
}

function toSegment(
  row: Pick<Tables<'segments'>, 'id' | 'name' | 'entity' | 'filters' | 'created_at'>,
): Segment {
  const parsed = segmentFiltersSchema.safeParse(row.filters);
  return { ...row, filters: parsed.success ? parsed.data : {} };
}

export function segmentsQuery(companyId: string) {
  return queryOptions({
    queryKey: campaignKeys.segments(companyId),
    queryFn: async (): Promise<Segment[]> => {
      const { data, error } = await supabase
        .from('segments')
        .select('id, name, entity, filters, created_at')
        .is('archived_at', null)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data.map(toSegment);
    },
  });
}

export async function createSegment(
  companyId: string,
  values: { name: string; entity: SegmentEntity; filters: SegmentFilters },
): Promise<string> {
  const { data, error } = await supabase
    .from('segments')
    .insert({ company_id: companyId, ...values })
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}

export async function archiveSegment(id: string): Promise<void> {
  const { error } = await supabase
    .from('segments')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

const previewSchema = z.object({
  total: z.number(),
  eligible: z.number(),
  no_phone: z.number(),
  no_consent: z.number(),
  do_not_contact: z.number(),
});
export type SegmentPreview = z.infer<typeof previewSchema>;

export function segmentPreviewQuery(
  companyId: string,
  entity: SegmentEntity,
  filters: SegmentFilters,
) {
  return queryOptions({
    queryKey: campaignKeys.preview(companyId, entity, filters),
    queryFn: async (): Promise<SegmentPreview> => {
      const { data, error } = await supabase.rpc('segment_preview', {
        p_entity: entity,
        p_filters: filters,
      });
      if (error) throw error;
      return previewSchema.parse(data[0]);
    },
    staleTime: 30_000,
  });
}

// --------------------------------------------------------------------------
// Campañas
// --------------------------------------------------------------------------

const CAMPAIGN_COLUMNS =
  'id, name, goal, status, template_id, segment_id, assigned_to, starts_on, ends_on, target_count, recipients_total, excluded_no_phone, excluded_no_consent, excluded_do_not_contact, activated_at, finished_at, created_at' as const;

export type Campaign = Pick<
  Tables<'campaigns'>,
  | 'id'
  | 'name'
  | 'goal'
  | 'status'
  | 'template_id'
  | 'segment_id'
  | 'assigned_to'
  | 'starts_on'
  | 'ends_on'
  | 'target_count'
  | 'recipients_total'
  | 'excluded_no_phone'
  | 'excluded_no_consent'
  | 'excluded_do_not_contact'
  | 'activated_at'
  | 'finished_at'
  | 'created_at'
>;

export function campaignsQuery(companyId: string) {
  return queryOptions({
    queryKey: campaignKeys.list(companyId),
    queryFn: async (): Promise<Campaign[]> => {
      const { data, error } = await supabase
        .from('campaigns')
        .select(CAMPAIGN_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
}

export function campaignQuery(companyId: string, id: string) {
  return queryOptions({
    queryKey: campaignKeys.detail(companyId, id),
    queryFn: async (): Promise<Campaign | null> => {
      const { data, error } = await supabase
        .from('campaigns')
        .select(CAMPAIGN_COLUMNS)
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export async function createCampaign(
  companyId: string,
  values: CampaignFormValues,
): Promise<string> {
  const { data, error } = await supabase
    .from('campaigns')
    .insert({ company_id: companyId, channel: 'whatsapp', ...values })
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}

const activationSchema = z.object({
  recipients: z.number(),
  no_phone: z.number(),
  no_consent: z.number(),
  do_not_contact: z.number(),
});
export type ActivationResult = z.infer<typeof activationSchema>;

export async function activateCampaign(id: string): Promise<ActivationResult> {
  const { data, error } = await supabase.rpc('activate_campaign', { p_campaign_id: id });
  if (error) throw new Error(error.message);
  return activationSchema.parse(data);
}

export async function setCampaignStatus(
  id: string,
  status: Exclude<CampaignStatus, 'draft'>,
): Promise<void> {
  const { error } = await supabase.from('campaigns').update({ status }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteDraftCampaign(id: string): Promise<void> {
  const { error } = await supabase.from('campaigns').delete().eq('id', id).eq('status', 'draft');
  if (error) throw error;
}

export function campaignReportQuery(companyId: string, id: string) {
  return queryOptions({
    queryKey: campaignKeys.report(companyId, id),
    queryFn: async (): Promise<CampaignReportRow[]> => {
      const { data, error } = await supabase.rpc('campaign_report', { p_campaign_id: id });
      if (error) throw error;
      return data;
    },
  });
}

// --------------------------------------------------------------------------
// Cola uno a uno
// --------------------------------------------------------------------------

export type Recipient = Pick<
  Tables<'campaign_recipients'>,
  | 'id'
  | 'campaign_id'
  | 'lead_id'
  | 'contact_id'
  | 'account_id'
  | 'first_name'
  | 'last_name'
  | 'phone'
  | 'assigned_to'
  | 'status'
  | 'sent_at'
>;

const RECIPIENT_COLUMNS =
  'id, campaign_id, lead_id, contact_id, account_id, first_name, last_name, phone, assigned_to, status, sent_at' as const;

export interface CampaignQueue {
  pending: Recipient[];
  pendingCount: number;
  /** Enviados que todavía no han respondido, para marcar la respuesta. */
  awaitingReply: Recipient[];
}

export function campaignQueueQuery(companyId: string, campaignId: string) {
  return queryOptions({
    queryKey: campaignKeys.queue(companyId, campaignId),
    queryFn: async (): Promise<CampaignQueue> => {
      const [pending, awaiting] = await Promise.all([
        supabase
          .from('campaign_recipients')
          .select(RECIPIENT_COLUMNS, { count: 'exact' })
          .eq('campaign_id', campaignId)
          .eq('status', 'pending')
          .order('created_at')
          .limit(20),
        supabase
          .from('campaign_recipients')
          .select(RECIPIENT_COLUMNS)
          .eq('campaign_id', campaignId)
          .eq('status', 'sent')
          .order('sent_at', { ascending: false })
          .limit(20),
      ]);
      if (pending.error) throw pending.error;
      if (awaiting.error) throw awaiting.error;
      return {
        pending: pending.data,
        pendingCount: pending.count ?? pending.data.length,
        awaitingReply: awaiting.data,
      };
    },
  });
}

export interface RecipientContext {
  lastActivities: { id: string; type: string; body: string; occurred_at: string }[];
  openOpportunities: { id: string; name: string; amount: number }[];
}

export function recipientContextQuery(companyId: string, recipient: Recipient) {
  return queryOptions({
    queryKey: campaignKeys.context(companyId, recipient.id),
    queryFn: async (): Promise<RecipientContext> => {
      const byLead = recipient.lead_id !== null;
      const parentColumn = byLead ? 'lead_id' : 'account_id';
      const parentId = (byLead ? recipient.lead_id : recipient.account_id) ?? '';
      const [activities, opportunities] = await Promise.all([
        supabase
          .from('activities')
          .select('id, type, body, occurred_at')
          .eq(parentColumn, parentId)
          .order('occurred_at', { ascending: false })
          .limit(3),
        supabase
          .from('opportunities')
          .select('id, name, amount')
          .eq(parentColumn, parentId)
          .eq('status', 'open')
          .is('archived_at', null)
          .limit(5),
      ]);
      if (activities.error) throw activities.error;
      if (opportunities.error) throw opportunities.error;
      return { lastActivities: activities.data, openOpportunities: opportunities.data };
    },
  });
}

export type QueueOutcome = 'sent' | 'responded' | 'skipped' | 'do_not_contact';

export async function recordCampaignOutcome(
  recipientId: string,
  outcome: QueueOutcome,
  body?: string,
): Promise<void> {
  const { error } = await supabase.rpc('record_campaign_outcome', {
    p_recipient_id: recipientId,
    p_outcome: outcome,
    p_body: body,
  });
  if (error) throw new Error(error.message);
}

export interface PendingByCampaign {
  campaignId: string;
  name: string;
  pending: number;
}

/** Pendientes del usuario en campañas activas, para la página "Hoy". */
export function myPendingCampaignsQuery(companyId: string, userId: string) {
  return queryOptions({
    queryKey: campaignKeys.myPending(companyId, userId),
    queryFn: async (): Promise<PendingByCampaign[]> => {
      const { data: campaigns, error } = await supabase
        .from('campaigns')
        .select('id, name')
        .eq('status', 'active')
        .eq('assigned_to', userId);
      if (error) throw error;
      const counts = await Promise.all(
        campaigns.map(async (c) => {
          const { count, error: countError } = await supabase
            .from('campaign_recipients')
            .select('id', { count: 'exact', head: true })
            .eq('campaign_id', c.id)
            .eq('status', 'pending');
          if (countError) throw countError;
          return { campaignId: c.id, name: c.name, pending: count ?? 0 };
        }),
      );
      return counts.filter((c) => c.pending > 0);
    },
  });
}
