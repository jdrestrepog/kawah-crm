import { queryOptions } from '@tanstack/react-query';
import type { Enums } from '@/lib/db';
import { supabase } from '@/lib/supabase';

export type ConsentStatus = Enums<'consent_status'>;
export type ConsentSubjectType = Enums<'consent_subject_type'>;

/** Persona a la que va el mensaje: el lead o, en una cuenta, el contacto. */
export interface MessageSubject {
  type: ConsentSubjectType;
  id: string;
}

export const whatsappKeys = {
  all: ['whatsapp'] as const,
  consent: (companyId: string, subject: MessageSubject) =>
    [...whatsappKeys.all, companyId, 'consent', subject.type, subject.id] as const,
  recentMarketing: (companyId: string, subject: MessageSubject) =>
    [...whatsappKeys.all, companyId, 'recent_marketing', subject.type, subject.id] as const,
};

export function whatsappConsentQuery(companyId: string, subject: MessageSubject) {
  return queryOptions({
    queryKey: whatsappKeys.consent(companyId, subject),
    queryFn: async (): Promise<ConsentStatus> => {
      const { data, error } = await supabase
        .from('communication_consents')
        .select('status')
        .eq('subject_type', subject.type)
        .eq('subject_id', subject.id)
        .eq('channel', 'whatsapp')
        .maybeSingle();
      if (error) throw error;
      return data?.status ?? 'unknown';
    },
  });
}

/** Fecha del último mensaje publicitario de los últimos 7 días, o null. */
export function recentMarketingQuery(companyId: string, subject: MessageSubject) {
  return queryOptions({
    queryKey: whatsappKeys.recentMarketing(companyId, subject),
    queryFn: async (): Promise<string | null> => {
      const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('activities')
        .select('occurred_at')
        .eq(subject.type === 'lead' ? 'lead_id' : 'contact_id', subject.id)
        .eq('is_marketing', true)
        .gte('occurred_at', since)
        .order('occurred_at', { ascending: false })
        .limit(1);
      if (error) throw error;
      return data[0]?.occurred_at ?? null;
    },
  });
}

export interface WhatsAppSendInput {
  body: string;
  isMarketing: boolean;
  leadId?: string;
  accountId?: string;
  contactId?: string;
  opportunityId?: string;
  /** Recompra o recomendación programada: se envía y se da por hecha. */
  followupTaskId?: string;
}

/**
 * Registra el WhatsApp enviado. El servidor vuelve a validar marca mínima,
 * autorización, "No contactar" y tope semanal cuando es publicitario.
 */
export async function registerWhatsAppSend(input: WhatsAppSendInput): Promise<string> {
  if (input.followupTaskId) {
    const { data, error } = await supabase.rpc('send_followup', {
      p_task_id: input.followupTaskId,
      p_body: input.body,
    });
    if (error) throw new Error(error.message);
    return data;
  }
  const { data, error } = await supabase.rpc('register_whatsapp_send', {
    p_body: input.body,
    p_is_marketing: input.isMarketing,
    p_lead_id: input.leadId,
    p_account_id: input.accountId,
    p_contact_id: input.contactId,
    p_opportunity_id: input.opportunityId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function markDoNotContact(subject: MessageSubject): Promise<void> {
  const { error } = await supabase.rpc('mark_do_not_contact', {
    p_subject_type: subject.type,
    p_subject_id: subject.id,
    p_channel: 'whatsapp',
  });
  if (error) throw new Error(error.message);
}

export const CONSENT_SOURCES = [
  { value: 'verbal', label: 'De palabra (llamada o visita)' },
  { value: 'whatsapp', label: 'Por WhatsApp' },
  { value: 'written', label: 'Por escrito o formulario en papel' },
] as const;
export type ConsentSource = (typeof CONSENT_SOURCES)[number]['value'];

/**
 * Registra que la persona autorizó WhatsApp publicitario (RF-33). El
 * historial queda en communication_consent_history con fecha y autor.
 */
export async function grantWhatsAppConsent(
  companyId: string,
  userId: string,
  subject: MessageSubject,
  source: ConsentSource,
): Promise<void> {
  const { error } = await supabase.from('communication_consents').upsert(
    {
      company_id: companyId,
      subject_type: subject.type,
      subject_id: subject.id,
      channel: 'whatsapp',
      status: 'granted',
      source,
      granted_at: new Date().toISOString(),
      recorded_by: userId,
    },
    { onConflict: 'company_id,subject_type,subject_id,channel' },
  );
  if (error) throw new Error(error.message);
}
