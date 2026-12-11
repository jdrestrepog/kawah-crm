import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import type { MessageChannel, MessagePurpose } from '@/lib/db';
import { supabase } from '@/lib/supabase';

export const messageTemplateSchema = z.object({
  id: z.string(),
  company_id: z.string(),
  channel: z.enum(['whatsapp', 'email']),
  purpose: z.enum(['transactional', 'marketing']),
  name: z.string(),
  subject: z.string().nullable(),
  body: z.string(),
  active: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type MessageTemplate = z.infer<typeof messageTemplateSchema>;

export const templateKeys = {
  all: (companyId: string) => ['message_templates', companyId] as const,
};

export function messageTemplatesQuery(companyId: string) {
  return queryOptions({
    queryKey: templateKeys.all(companyId),
    queryFn: async (): Promise<MessageTemplate[]> => {
      const fromFn = supabase.from as unknown as (table: string) => {
        select: (cols: string) => {
          order: (col: string, opts: { ascending: boolean }) => Promise<{
            data: unknown;
            error: { message: string } | null;
          }>;
        };
      };
      const { data, error } = await fromFn('message_templates')
        .select('id, company_id, channel, purpose, name, subject, body, active, created_at, updated_at')
        .order('name', { ascending: true });
      if (error) throw new Error(error.message);
      return z.array(messageTemplateSchema).parse(data ?? []);
    },
  });
}

export async function createMessageTemplate(params: {
  companyId: string;
  channel: MessageChannel;
  purpose: MessagePurpose;
  name: string;
  subject: string | null;
  body: string;
}): Promise<void> {
  const fromFn = supabase.from as unknown as (table: string) => {
    insert: (row: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
  };
  const { error } = await fromFn('message_templates').insert({
    company_id: params.companyId,
    channel: params.channel,
    purpose: params.purpose,
    name: params.name.trim(),
    subject: params.channel === 'email' ? params.subject?.trim() || null : null,
    body: params.body.trim(),
  });
  if (error) throw new Error(error.message);
}

export async function toggleMessageTemplate(id: string, active: boolean): Promise<void> {
  const fromFn = supabase.from as unknown as (table: string) => {
    update: (patch: Record<string, unknown>) => {
      eq: (col: string, val: string) => Promise<{ error: { message: string } | null }>;
    };
  };
  const { error } = await fromFn('message_templates').update({ active }).eq('id', id);
  if (error) throw new Error(error.message);
}
