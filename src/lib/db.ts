/**
 * Alias legibles sobre los tipos generados por Supabase.
 * No editar database.types.ts a mano: se regenera con `npm run db:types`.
 */
import type { Database } from './database.types';

type PublicSchema = Database['public'];

export type Tables<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Row'];
export type TablesInsert<T extends keyof PublicSchema['Tables']> =
  PublicSchema['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof PublicSchema['Tables']> =
  PublicSchema['Tables'][T]['Update'];
export type Enums<T extends keyof PublicSchema['Enums']> = PublicSchema['Enums'][T];

export type UserRole = Enums<'user_role'> | 'assistant';
export type TaskType = 'call' | 'whatsapp' | 'meeting' | 'demo' | 'other';
export type MessageChannel = 'whatsapp' | 'email';
export type MessagePurpose = 'transactional' | 'marketing';
export type CompanyStatus = Enums<'company_status'>;
export type SourceSystem = Enums<'source_system'>;
export type LeadStatus = Enums<'lead_status'>;
export type OpportunityStatus = Enums<'opportunity_status'>;
export type StageKind = Enums<'stage_kind'>;
export type ActivityType = Enums<'activity_type'>;
export type TaskStatus = Enums<'task_status'>;
export type CaseType = Enums<'case_type'>;
export type CasePriority = Enums<'case_priority'>;
export type CaseStatus = Enums<'case_status'>;
